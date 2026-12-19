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
import { POST as intakePost } from "@/app/api/intake/route";
import { POST as leadsPost } from "@/app/api/leads/route";
import { POST as reportsPost } from "@/app/api/reports/route";
import { INTAKE_CAPACITY_MESSAGE } from "@/components/PlainEnglishIntake";
import { WorkloadOptimizerForm } from "@/components/WorkloadOptimizerForm";
import type { LlmClient } from "@/lib/intake/client";
import { runIntake } from "@/lib/intake/service";
import {
  WORST_CASE_INTAKE_RESERVE_USD,
  reconcileDailySpend,
  resetInMemorySpendStore,
  reserveDailySpend,
} from "@/lib/intake/spend";
import { extractClientIp } from "@/lib/security/ip";
import { resetInMemoryRateLimits } from "@/lib/security/rate-limit";

/**
 * Simulates Postgres row-locked READ COMMITTED execution for reserve_daily_spend
 * and reconcile_daily_spend across concurrent async calls.
 */
function createSerializedSpendRpcSupabase() {
  let spendMicros = 0;
  let queue: Promise<void> = Promise.resolve();

  const runSerialized = <T,>(fn: () => T): Promise<T> => {
    const next = queue.then(() => fn());
    queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  const client = {
    rpc: vi.fn(
      (
        fnName: string,
        args: {
          p_reserve_usd?: number;
          p_cap_usd?: number;
          p_reserved_usd?: number;
          p_actual_usd?: number;
        },
      ) =>
        runSerialized(() => {
          if (fnName === "reserve_daily_spend") {
            const reserveMicros = Math.round((args.p_reserve_usd ?? 0) * 1e6);
            const capMicros = Math.round((args.p_cap_usd ?? 0) * 1e6);
            if (spendMicros + reserveMicros <= capMicros) {
              spendMicros += reserveMicros;
              return {
                data: [{ allowed: true, total_usd: spendMicros / 1e6 }],
                error: null,
              };
            }
            return {
              data: [{ allowed: false, total_usd: spendMicros / 1e6 }],
              error: null,
            };
          }

          if (fnName === "reconcile_daily_spend") {
            const reservedMicros = Math.round((args.p_reserved_usd ?? 0) * 1e6);
            const actualMicros = Math.round((args.p_actual_usd ?? 0) * 1e6);
            spendMicros = Math.max(
              0,
              spendMicros - reservedMicros + actualMicros,
            );
            return { data: spendMicros / 1e6, error: null };
          }

          return { data: null, error: { message: `Unknown RPC ${fnName}` } };
        }),
    ),
  };

  return {
    client: client as unknown as SupabaseClient,
    getSpendUsd: () => spendMicros / 1e6,
  };
}

describe("abuse protection: daily spend cap, concurrency, IP rate limits, and UI fallback", () => {
  beforeEach(() => {
    resetInMemoryRateLimits();
    resetInMemorySpendStore();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    resetInMemoryRateLimits();
    resetInMemorySpendStore();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("blocks intake at LLM_DAILY_SPEND_CAP_USD with { ok: false, reason: 'capacity' } and reconciles actual spend", async () => {
    const rpcMock = createSerializedSpendRpcSupabase();
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      AI_DISABLED: "false",
      LLM_API_KEY: "test-key",
      LLM_DAILY_SPEND_CAP_USD: "0.004", // fits only 1 reservation of $0.0025 before hitting cap if un-reconciled, or reconciles down
    };

    const llmMock = vi.fn<LlmClient>(async () => ({
      ok: true,
      content: JSON.stringify({
        lines: [],
        assumptions: [],
        needsClarification: ["Add details."],
      }),
      inputTokens: 1_000,
      outputTokens: 200,
    }));

    // Call 1 reserves $0.0025, reconciles to actual $0.0002 -> daily spend = $0.0002
    const first = await runIntake("10k chats/mo", {
      llmClient: llmMock,
      recordSpendFn: vi.fn(async () => {}),
      supabase: rpcMock.client,
      env,
    });
    expect(first.ok).toBe(true);
    expect(rpcMock.getSpendUsd()).toBe(0.0002);

    // Exhaust cap via reservation directly up to $0.0027 -> next $0.0025 would hit $0.0052 > $0.004
    const fillCap = await reserveDailySpend(0.0025, {
      supabase: rpcMock.client,
      env,
    });
    expect(fillCap.allowed).toBe(true);

    const blocked = await runIntake("10k chats/mo", {
      llmClient: llmMock,
      recordSpendFn: vi.fn(async () => {}),
      supabase: rpcMock.client,
      env,
    });
    expect(blocked).toEqual({
      ok: false,
      code: "capacity",
      reason: "capacity",
    });
    // LLM must NOT be called when cap refuses reservation.
    expect(llmMock).toHaveBeenCalledTimes(1);

    // Verify reconciliation releases unused reservation on failure
    await reconcileDailySpend(WORST_CASE_INTAKE_RESERVE_USD, 0, {
      supabase: rpcMock.client,
      env,
    });
    expect(rpcMock.getSpendUsd()).toBe(0.0002);
  });

  it("prevents concurrent reservations from exceeding the daily spend cap", async () => {
    const rpcMock = createSerializedSpendRpcSupabase();
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      LLM_DAILY_SPEND_CAP_USD: "0.0075", // Allows exactly 3 x $0.0025 reservations
    };

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        reserveDailySpend(WORST_CASE_INTAKE_RESERVE_USD, {
          supabase: rpcMock.client,
          env,
        }),
      ),
    );

    const allowedCount = results.filter((r) => r.allowed).length;
    const blockedCount = results.filter((r) => !r.allowed).length;

    expect(allowedCount).toBe(3);
    expect(blockedCount).toBe(17);
    expect(rpcMock.getSpendUsd()).toBeLessThanOrEqual(0.0075);

    // Also verify the in-memory non-prod ledger enforces exact concurrency safety
    const memResults = await Promise.all(
      Array.from({ length: 20 }, () =>
        reserveDailySpend(WORST_CASE_INTAKE_RESERVE_USD, {
          supabase: null,
          env,
        }),
      ),
    );
    expect(memResults.filter((r) => r.allowed)).toHaveLength(3);
  });

  it("blocks the 6th request per hour on /api/intake and /api/leads, and the 21st on /api/reports", async () => {
    vi.stubEnv("AI_DISABLED", "true"); // Keeps /api/intake fast with zero external fetch

    const makeHeaders = (ip: string) => ({
      "Content-Type": "application/json",
      "x-vercel-forwarded-for": ip,
    });

    // /api/intake: 5/hour
    for (let i = 1; i <= 5; i++) {
      const res = await intakePost(
        new Request("http://localhost/api/intake", {
          method: "POST",
          headers: makeHeaders("198.51.100.10"),
          body: JSON.stringify({ description: "10k chat requests/mo" }),
        }),
      );
      expect(res.status).toBe(200);
    }

    const sixthIntake = await intakePost(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: makeHeaders("198.51.100.10"),
        body: JSON.stringify({ description: "10k chat requests/mo" }),
      }),
    );
    expect(sixthIntake.status).toBe(429);
    expect(Number(sixthIntake.headers.get("Retry-After"))).toBeGreaterThan(0);

    // Different IP is unaffected
    const otherIpIntake = await intakePost(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: makeHeaders("198.51.100.99"),
        body: JSON.stringify({ description: "10k chat requests/mo" }),
      }),
    );
    expect(otherIpIntake.status).toBe(200);

    // /api/leads: 5/hour
    for (let i = 1; i <= 5; i++) {
      const res = await leadsPost(
        new Request("http://localhost/api/leads", {
          method: "POST",
          headers: makeHeaders("203.0.113.20"),
          body: JSON.stringify({
            reportSlug: "AbCdEf1234",
            email: "bad-email", // validation happens after rate-limit check
          }),
        }),
      );
      expect(res.status).toBe(400);
    }
    const sixthLead = await leadsPost(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: makeHeaders("203.0.113.20"),
        body: JSON.stringify({
          reportSlug: "AbCdEf1234",
          email: "cto@acme.ai",
        }),
      }),
    );
    expect(sixthLead.status).toBe(429);

    // /api/reports: 20/hour
    for (let i = 1; i <= 20; i++) {
      const res = await reportsPost(
        new Request("http://localhost/api/reports", {
          method: "POST",
          headers: makeHeaders("203.0.113.30"),
          body: JSON.stringify({ lines: [] }),
        }),
      );
      expect(res.status).toBe(400);
    }
    const twentyFirstReport = await reportsPost(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: makeHeaders("203.0.113.30"),
        body: JSON.stringify({ lines: [] }),
      }),
    );
    expect(twentyFirstReport.status).toBe(429);
  });

  it("extracts client IP safely without trusting spoofed leftmost x-forwarded-for values", () => {
    const spoofedHeaders = new Headers({
      "x-forwarded-for": "1.2.3.4, 10.0.0.1, 203.0.113.77",
    });
    expect(extractClientIp(spoofedHeaders)).toBe("203.0.113.77");

    const vercelHeaders = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-vercel-forwarded-for": "198.51.100.42",
    });
    expect(extractClientIp(vercelHeaders)).toBe("198.51.100.42");

    expect(extractClientIp(new Headers())).toBe("unknown");
  });

  it("shows 'AI intake is resting for today, use the manual form.' on capacity cap and keeps manual form working", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ ok: false, code: "capacity", reason: "capacity" }),
      ),
    );

    render(<WorkloadOptimizerForm />);

    fireEvent.change(
      screen.getByLabelText(/Describe your workload in plain English/i),
      { target: { value: "100k chats/mo on GPT-6.3 Astra" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Pre-fill from description/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(INTAKE_CAPACITY_MESSAGE)).toBeTruthy();
    });

    // Manual form continues working cleanly.
    fireEvent.click(screen.getByRole("button", { name: /Calculate savings/i }));
    await waitFor(() => {
      expect(screen.getByText(/Engine Preview \(Raw JSON\)/i)).toBeTruthy();
    });
  });
});
