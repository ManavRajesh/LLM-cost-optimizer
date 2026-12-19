// @vitest-environment jsdom
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as reportsRoutePost } from "@/app/api/reports/route";
import { WorkloadOptimizerForm } from "@/components/WorkloadOptimizerForm";
import { PublicReportView } from "@/components/report/PublicReportView";
import {
  ShareReportRow,
  buildReportShareLinks,
} from "@/components/report/ShareReportRow";
import { analyzeWorkload } from "@/lib/engine";
import { REFERRAL_STORAGE_KEY } from "@/lib/reports/referral";
import { createServerReport } from "@/lib/reports/service";
import type { WorkloadLine } from "@/lib/types";

const SAMPLE_LINE: WorkloadLine = {
  provider: "openai",
  model: "gpt-6.3-astra",
  requestsPerMonth: 50_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good enough is fine",
  repeatedPrefixShare: 0.5,
  batchableShare: 0.25,
};

describe("viral share loop", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState({}, "", "/");
  });

  it("builds prefilled X and LinkedIn URLs and handles copy-link feedback", async () => {
    const links = buildReportShareLinks(
      "AbCdEf1234",
      12_345.67,
      "https://cost.meterline.ai/",
    );
    expect(links.reportUrl).toBe("https://cost.meterline.ai/r/AbCdEf1234");
    expect(links.xText).toBe(
      "I could cut my LLM bill by $12,345.67/yr, check yours:",
    );
    expect(links.xUrl).toContain("https://twitter.com/intent/tweet?");
    expect(links.linkedInUrl).toContain(
      "https://www.linkedin.com/sharing/share-offsite/?url=",
    );

    const zeroSavingsLinks = buildReportShareLinks(
      "AbCdEf1234",
      0,
      "https://cost.meterline.ai",
    );
    expect(zeroSavingsLinks.xText).toContain("already running lean");

    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", {
      clipboard: { writeText },
    });

    render(
      <ShareReportRow
        slug="AbCdEf1234"
        annualTotalSavingsUsd={12_345.67}
        siteUrl="https://cost.meterline.ai"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Copy link/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/r/AbCdEf1234`,
      );
      expect(screen.getByRole("button", { name: "Copied!" })).toBeTruthy();
    });

    const xLink = screen.getByRole("link", { name: /Share on X/i });
    expect(xLink.getAttribute("href")).toBe(links.xUrl);
    const liLink = screen.getByRole("link", {
      name: /Share on LinkedIn/i,
    });
    expect(liLink.getAttribute("href")).toBe(links.linkedInUrl);
  });

  it("renders 'Calculate yours in 60 seconds' linking to /?ref=<slug> on /r/[slug]", () => {
    const analysis = analyzeWorkload([SAMPLE_LINE]);
    const lineAnalysis = analysis.lines[0]!;

    render(
      <PublicReportView
        report={{
          slug: "ShareSlug9",
          createdAt: "2026-12-18T16:00:00.000Z",
          lines: [
            {
              ...lineAnalysis.line,
              currentMonthlyUsd: lineAnalysis.currentMonthlyUsd,
              optimizedMonthlyUsd: lineAnalysis.optimizedMonthlyUsd,
              monthlySavingsUsd: lineAnalysis.monthlySavingsUsd,
              annualSavingsUsd: lineAnalysis.annualSavingsUsd,
              efficiency: lineAnalysis.efficiency,
              targetModelId: lineAnalysis.targetModelId,
              routedSmallModelId: lineAnalysis.routedSmallModelId,
              trace: lineAnalysis.trace.map((s) => ({
                lever: s.lever,
                before: s.before,
                after: s.after,
                saving: s.saving,
                reason: s.reason,
              })),
              topOptions: lineAnalysis.topOptions.map((o) => ({
                modelId: o.modelId,
                displayName: o.displayName,
                provider: o.provider,
                tier: o.tier,
                tierLabel: o.tierLabel,
                pricePerMonthUsd: o.pricePerMonthUsd,
                savingsVsCurrentUsd: o.savingsVsCurrentUsd,
                tradeOff: o.tradeOff,
              })),
              summaryReason: lineAnalysis.summaryReason,
              warnings: lineAnalysis.warnings,
            },
          ],
          leverTotals: analysis.leverTotals,
          monthlyBaselineUsd: analysis.monthlyBaselineUsd,
          monthlyOptimizedUsd: analysis.monthlyOptimizedUsd,
          monthlyTotalSavingsUsd: analysis.monthlyTotalSavingsUsd,
          annualBaselineUsd: analysis.annualBaselineUsd,
          annualOptimizedUsd: analysis.annualOptimizedUsd,
          annualTotalSavingsUsd: analysis.annualTotalSavingsUsd,
          efficiency: analysis.efficiency,
          summaryReason: analysis.summaryReason,
        }}
      />,
    );

    const ctaLinks = screen.getAllByRole("link", {
      name: /Calculate yours in 60 seconds/i,
    });
    expect(ctaLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of ctaLinks) {
      expect(link.getAttribute("href")).toBe("/?ref=ShareSlug9");
    }
  });

  it("captures ?ref=<slug> on / and stores ref_slug on the next created report", async () => {
    window.history.replaceState({}, "", "/?ref=ParentSlug1");

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          slug: "ChildSlug2",
          reportUrl: "/r/ChildSlug2",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<WorkloadOptimizerForm />);
    expect(window.sessionStorage.getItem(REFERRAL_STORAGE_KEY)).toBe(
      "ParentSlug1",
    );

    fireEvent.click(screen.getByRole("button", { name: /Calculate savings/i }));
    const createBtn = await screen.findByRole("button", {
      name: /Create shareable report/i,
    });
    fireEvent.click(createBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    const firstCall = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const sentBody = JSON.parse(firstCall[1].body as string) as {
      refSlug?: string;
    };
    expect(sentBody.refSlug).toBe("ParentSlug1");

    expect(
      await screen.findByRole("link", {
        name: /Open full report \(\/r\/ChildSlug2\)/i,
      }),
    ).toBeTruthy();
  });

  it("persists ref_slug in Supabase on createServerReport and rejects invalid refSlug on POST /api/reports", async () => {
    const badRefRes = await reportsRoutePost(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: [SAMPLE_LINE], refSlug: "bad slug!" }),
      }),
    );
    expect(badRefRes.status).toBe(400);

    const insertedRows: Array<Record<string, unknown>> = [];
    const mockSupabase = {
      from: vi.fn(() => ({
        insert: vi.fn(async (row: Record<string, unknown>) => {
          insertedRows.push(row);
          return { error: null };
        }),
      })),
    } as unknown as SupabaseClient;

    const outcome = await createServerReport(
      { lines: [SAMPLE_LINE], refSlug: "ParentSlug1" },
      { supabase: mockSupabase, generateSlug: () => "ChildSlug2" },
    );
    expect(outcome.ok).toBe(true);
    expect(insertedRows[0]?.ref_slug).toBe("ParentSlug1");
  });
});
