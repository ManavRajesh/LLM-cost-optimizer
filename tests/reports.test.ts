import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/reports/route";
import { analyzeWorkload } from "@/lib/engine";
import {
  createServerReport,
  getPublicReport,
} from "@/lib/reports/service";
import { ReportSlugSchema, generateReportSlug } from "@/lib/reports/slug";
import type { WorkloadLine } from "@/lib/types";

const SAMPLE_LINE: WorkloadLine = {
  label: "Support bot",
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

function createMockSupabase(options: {
  insertErrors?: Array<{ code: string; message: string } | null>;
  fetchedRow?: Record<string, unknown> | null;
}) {
  const insertCalls: Array<Record<string, unknown>> = [];
  const selectCalls: Array<{ table: string; columns: string; slug: string }> =
    [];
  let insertIndex = 0;

  const client = {
    from: vi.fn((table: string) => ({
      insert: vi.fn(async (row: Record<string, unknown>) => {
        insertCalls.push(row);
        const err = options.insertErrors?.[insertIndex] ?? null;
        insertIndex++;
        return { error: err };
      }),
      select: vi.fn((columns: string) => ({
        eq: vi.fn((_col: string, slug: string) => ({
          maybeSingle: vi.fn(async () => {
            selectCalls.push({ table, columns, slug });
            return { data: options.fetchedRow ?? null, error: null };
          }),
        })),
      })),
    })),
  };

  return {
    client: client as unknown as SupabaseClient,
    insertCalls,
    selectCalls,
  };
}

describe("reports service, POST /api/reports, and getPublicReport", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("generates 10-char unguessable URL-safe slugs", () => {
    const slugs = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const slug = generateReportSlug();
      expect(slug).toHaveLength(10);
      expect(ReportSlugSchema.safeParse(slug).success).toBe(true);
      slugs.add(slug);
    }
    expect(slugs.size).toBe(20);
  });

  it("rejects invalid payloads on POST /api/reports with HTTP 400 and handles missing Supabase safely", async () => {
    const badJson = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        body: "{bad",
      }),
    );
    expect(badJson.status).toBe(400);

    const emptyLines = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: [] }),
      }),
    );
    expect(emptyLines.status).toBe(400);

    const mismatchedProvider = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: [{ ...SAMPLE_LINE, provider: "anthropic" }],
        }),
      }),
    );
    expect(mismatchedProvider.status).toBe(400);

    // Valid payload when Supabase env is placeholder -> 503 without leaking env secrets
    vi.stubEnv("SUPABASE_URL", "https://your-project-ref.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "your_supabase_service_role_key_here");
    const unconfigured = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines: [SAMPLE_LINE] }),
      }),
    );
    expect(unconfigured.status).toBe(503);
  });

  it("computes the engine strictly on the server (ignoring spoofed client totals) and retries slug collisions", async () => {
    const mock = createMockSupabase({
      insertErrors: [{ code: "23505", message: "duplicate slug" }, null],
    });
    let seq = 0;
    const slugQueue = ["takenSlug1", "freshSlug2"];

    const outcome = await createServerReport(
      { lines: [SAMPLE_LINE] },
      {
        supabase: mock.client,
        generateSlug: () => slugQueue[seq++] ?? "fallback12",
      },
    );

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.slug).toBe("freshSlug2");
    expect(outcome.reportUrl).toBe("/r/freshSlug2");
    expect(mock.insertCalls).toHaveLength(2);

    const expectedAnalysis = analyzeWorkload([SAMPLE_LINE]);
    const stored = mock.insertCalls[1];
    expect(stored?.total_monthly_current).toBe(
      expectedAnalysis.monthlyBaselineUsd,
    );
    expect(stored?.total_monthly_optimised).toBe(
      expectedAnalysis.monthlyOptimizedUsd,
    );
    expect(stored?.annual_savings).toBe(expectedAnalysis.annualTotalSavingsUsd);
  });

  it("getPublicReport returns models, volumes, and savings and NEVER leaks email, company, or lead fields", async () => {
    const serverAnalysis = analyzeWorkload([SAMPLE_LINE]);
    const mockRowWithPoisonedLeadPii = {
      id: "uuid-should-not-leak",
      slug: "AbCdEf1234",
      created_at: "2026-12-18T15:55:00.000Z",
      input: { lines: [SAMPLE_LINE] },
      result: serverAnalysis,
      total_monthly_current: serverAnalysis.monthlyBaselineUsd,
      total_monthly_optimised: serverAnalysis.monthlyOptimizedUsd,
      annual_savings: serverAnalysis.annualTotalSavingsUsd,
      // Poisoned PII/lead fields simulating an accidental join or extra columns:
      email: "founder@acme-ai.com",
      company: "Acme AI Corp",
      role: "CTO",
      spend_band: "$10k-$50k",
      leads: [
        {
          id: "lead-1",
          email: "founder@acme-ai.com",
          company: "Acme AI Corp",
          role: "CTO",
          spend_band: "$10k-$50k",
        },
      ],
    };

    const mock = createMockSupabase({
      fetchedRow: mockRowWithPoisonedLeadPii,
    });

    // Rejects invalid slugs before querying DB
    expect(
      await getPublicReport("bad slug!", { supabase: mock.client }),
    ).toBeNull();
    expect(mock.selectCalls).toHaveLength(0);

    const report = await getPublicReport("AbCdEf1234", {
      supabase: mock.client,
    });

    expect(report).not.toBeNull();
    if (report === null) return;

    // Never queries leads table and never selects *
    expect(mock.selectCalls[0]?.table).toBe("reports");
    expect(mock.selectCalls[0]?.columns).not.toContain("leads");
    expect(mock.selectCalls[0]?.columns).not.toContain("email");
    expect(mock.selectCalls[0]?.columns).not.toContain("company");

    // Returns models, volumes, and savings
    expect(report.slug).toBe("AbCdEf1234");
    expect(report.lines[0]?.model).toBe("gpt-6.3-astra");
    expect(report.lines[0]?.requestsPerMonth).toBe(50_000);
    expect(report.lines[0]?.avgInputTokens).toBe(2_000);
    expect(report.lines[0]?.avgOutputTokens).toBe(500);
    expect(report.annualTotalSavingsUsd).toBe(
      serverAnalysis.annualTotalSavingsUsd,
    );

    // Explicitly verify ZERO lead/PII fields or values exist anywhere in the returned payload
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("founder@acme-ai.com");
    expect(serialized).not.toContain("Acme AI Corp");
    expect(serialized).not.toContain("spend_band");
    expect(serialized).not.toContain("uuid-should-not-leak");
    expect("email" in report).toBe(false);
    expect("company" in report).toBe(false);
    expect("role" in report).toBe(false);
    expect("leads" in report).toBe(false);
  });
});
