// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ReportNotFoundPage from "@/app/r/[slug]/not-found";
import { PublicReportView } from "@/components/report/PublicReportView";
import { ReportLoadingSkeleton } from "@/components/report/ReportLoadingSkeleton";
import { analyzeWorkload } from "@/lib/engine";
import type { PublicReport } from "@/lib/reports/service";
import type { WorkloadLine } from "@/lib/types";

function buildReportFromLine(
  line: WorkloadLine,
  options?: { includeCommittedCapacity?: boolean },
): PublicReport {
  const analysis = analyzeWorkload([line], options);
  return {
    slug: "AbCdEf1234",
    createdAt: "2026-12-18T15:58:00.000Z",
    lines: analysis.lines.map((lineAnalysis) => ({
      ...(lineAnalysis.line.label !== undefined
        ? { label: lineAnalysis.line.label }
        : {}),
      provider: lineAnalysis.line.provider,
      model: lineAnalysis.line.model,
      requestsPerMonth: lineAnalysis.line.requestsPerMonth,
      avgInputTokens: lineAnalysis.line.avgInputTokens,
      avgOutputTokens: lineAnalysis.line.avgOutputTokens,
      taskType: lineAnalysis.line.taskType,
      qualityRequirement: lineAnalysis.line.qualityRequirement,
      repeatedPrefixShare: lineAnalysis.line.repeatedPrefixShare,
      batchableShare: lineAnalysis.line.batchableShare,
      currentMonthlyUsd: lineAnalysis.currentMonthlyUsd,
      optimizedMonthlyUsd: lineAnalysis.optimizedMonthlyUsd,
      monthlySavingsUsd: lineAnalysis.monthlySavingsUsd,
      annualSavingsUsd: lineAnalysis.annualSavingsUsd,
      efficiency: lineAnalysis.efficiency,
      targetModelId: lineAnalysis.targetModelId,
      routedSmallModelId: lineAnalysis.routedSmallModelId,
      trace: lineAnalysis.trace.map((step) => ({
        lever: step.lever,
        before: step.before,
        after: step.after,
        saving: step.saving,
        reason: step.reason,
      })),
      topOptions: lineAnalysis.topOptions.map((option) => ({
        modelId: option.modelId,
        displayName: option.displayName,
        provider: option.provider,
        tier: option.tier,
        tierLabel: option.tierLabel,
        pricePerMonthUsd: option.pricePerMonthUsd,
        savingsVsCurrentUsd: option.savingsVsCurrentUsd,
        tradeOff: option.tradeOff,
      })),
      summaryReason: lineAnalysis.summaryReason,
      warnings: lineAnalysis.warnings,
    })),
    leverTotals: analysis.leverTotals,
    monthlyBaselineUsd: analysis.monthlyBaselineUsd,
    monthlyOptimizedUsd: analysis.monthlyOptimizedUsd,
    monthlyTotalSavingsUsd: analysis.monthlyTotalSavingsUsd,
    annualBaselineUsd: analysis.annualBaselineUsd,
    annualOptimizedUsd: analysis.annualOptimizedUsd,
    annualTotalSavingsUsd: analysis.annualTotalSavingsUsd,
    efficiency: analysis.efficiency,
    summaryReason: analysis.summaryReason,
  };
}

describe("PublicReportView and /r/[slug] states", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders hero totals, breakdown cards, SVG chart + table, collapsed methodology, and sequential heading order", async () => {
    const largeReport = buildReportFromLine({
      label: "Support assistant",
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.4,
    });

    const { container } = render(<PublicReportView report={largeReport} />);

    // 1. Hero numbers
    expect(screen.getByText(/Current monthly spend/i)).toBeTruthy();
    expect(screen.getByText(/Optimised monthly spend/i)).toBeTruthy();
    expect(screen.getByText(/Annual savings/i)).toBeTruthy();

    // 2 & 3. Breakdown card + Top-3 comparison
    expect(screen.getByText("Support assistant")).toBeTruthy();
    expect(screen.getByText(/Top 3 eligible model options/i)).toBeTruthy();

    // 4. Lever contribution SVG chart + accessible table (lazy-loaded via next/dynamic)
    expect(
      await screen.findByRole("img", {
        name: /Monthly savings by optimization lever/i,
      }),
    ).toBeTruthy();
    expect(
      await screen.findByRole("table", {
        name: /Exact monthly savings contribution per optimization lever/i,
      }),
    ).toBeTruthy();

    // 5. Collapsed "How we calculated this" panel
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);
    expect(screen.getByRole("link", { name: /View PRICING_SOURCES/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /View MODEL_TIERS/i })).toBeTruthy();

    // 6. Large verdict CTA (> $1,000/mo)
    expect(
      screen.getByText(/Capture more of this with Meterline/i),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: /Book a call/i })).toBeTruthy();

    // Heading order: no skipped heading levels (h1 -> h2 -> h3 -> h4)
    const headings = Array.from(
      container.querySelectorAll("h1, h2, h3, h4, h5, h6"),
    ).map((el) => Number(el.tagName.slice(1)));
    expect(headings[0]).toBe(1);
    for (let i = 1; i < headings.length; i++) {
      expect(headings[i] - headings[i - 1]).toBeLessThanOrEqual(1);
    }
  });

  it("renders moderate verdict CTA for $50-$1,000/mo savings", () => {
    const moderateReport = buildReportFromLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 2_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.4,
      batchableShare: 0.2,
    });

    expect(moderateReport.efficiency).toBe("moderate");
    render(<PublicReportView report={moderateReport} />);

    expect(
      screen.getByText(/Automate these optimizations with Meterline/i),
    ).toBeTruthy();
  });

  it("renders honest already-efficient message and price-drop email signup for <$50 or 0 savings", () => {
    const efficientReport = buildReportFromLine(
      {
        provider: "mistral",
        model: "ministral-3-3b-25-12",
        requestsPerMonth: 10_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
      { includeCommittedCapacity: false },
    );

    expect(efficientReport.efficiency).toBe("already-efficient");
    render(<PublicReportView report={efficientReport} />);

    expect(
      screen.getByText(
        /You're already running efficiently, we'd rather say so than invent savings/i,
      ),
    ).toBeTruthy();

    const emailInput = screen.getByLabelText(/Email for price-drop alerts/i);
    const submitBtn = screen.getByRole("button", {
      name: /Tell me when prices drop for my stack/i,
    });

    // Invalid email shows accessible error
    fireEvent.change(emailInput, { target: { value: "not-an-email" } });
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert")).toBeTruthy();

    // Valid email confirms subscription
    fireEvent.change(emailInput, { target: { value: "eng@acme.ai" } });
    fireEvent.click(submitBtn);
    expect(screen.getByText(/we'll notify eng@acme.ai/i)).toBeTruthy();
  });

  it("renders accessible loading skeleton and not-found page", () => {
    const { unmount } = render(<ReportLoadingSkeleton />);
    expect(
      screen.getByRole("status", { name: /Loading optimization report/i }),
    ).toBeTruthy();
    unmount();

    render(<ReportNotFoundPage />);
    expect(
      screen.getByRole("heading", { name: /We couldn't find that report/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Calculate your LLM savings/i }),
    ).toBeTruthy();
  });
});
