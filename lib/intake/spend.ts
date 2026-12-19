import type { SupabaseClient } from "@supabase/supabase-js";
import { MODEL_PRICING } from "@/data/pricing";
import { MICRO_DOLLARS_PER_USD } from "@/lib/engine";
import {
  createSupabaseServerClient,
  getSupabaseServerConfig,
} from "@/lib/supabase/server";
import type { ModelId } from "@/lib/types";

/**
 * Default daily LLM spend cap ($2.00/day) so even unexpected edge cases stay
 * well beneath the $5.00/day hard ceiling.
 */
export const DEFAULT_DAILY_SPEND_CAP_USD = 2.0;

/**
 * Worst-case daily LLM cost math per /api/intake request (on `gpt-6-luna`: $0.10/1M in, $0.50/1M out):
 * - Attempt 1: INTAKE_SYSTEM_PROMPT (~800 tok) + max 1,500-char user input (<= 1,000 tok) = <= 2,000 input tok;
 *              max_tokens cap = 1,500 output tok.
 * - Attempt 2 (at most 1 validation retry): base (<= 2,000 tok) + truncated output (<= 1,500 tok)
 *              + validation error prompt (<= 300 tok) = <= 4,000 input tok; max_tokens cap = 1,500 output tok.
 * - Worst-case tokens per invocation: 6,000 input + 3,000 output.
 * - Worst-case cost on gpt-6-luna: (6,000 * $0.10 + 3,000 * $0.50) / 1,000,000 = $0.0006 + $0.0015 = $0.0021.
 * - We pre-reserve $0.0025 per invocation (~19% safety buffer) atomically before calling the LLM,
 *   then reconcile against actual token usage afterward.
 * - At $2.00/day cap and $0.0025 worst-case reservation, at most 800 invocations/day can execute,
 *   guaranteeing total actual + in-flight spend never exceeds $2.00/day (and stays < $5.00/day).
 */
export const WORST_CASE_INTAKE_RESERVE_USD = 0.0025;

export interface SpendRecordMetadata {
  model: ModelId;
  inputTokens: number;
  outputTokens: number;
  attempt: 1 | 2;
}

export interface SpendCapDeps {
  supabase?: SupabaseClient | null;
  env?: NodeJS.ProcessEnv;
  today?: () => string;
}

export interface SpendReservationResult {
  allowed: boolean;
  reservedUsd: number;
  totalUsd: number;
  day: string;
}

// In-memory micro-dollar ledger used ONLY in non-production / unit tests when Supabase is unconfigured.
const memorySpendMicrosByDay = new Map<string, number>();

/**
 * Resets the in-memory daily spend ledger (for isolated unit tests).
 */
export function resetInMemorySpendStore(): void {
  memorySpendMicrosByDay.clear();
}

/**
 * Reads LLM_DAILY_SPEND_CAP_USD with a safe $2.00 default.
 */
export function getDailySpendCapUsd(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.LLM_DAILY_SPEND_CAP_USD?.trim();
  if (!raw) {
    return DEFAULT_DAILY_SPEND_CAP_USD;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_DAILY_SPEND_CAP_USD;
  }
  return parsed;
}

function getUtcDayString(deps: SpendCapDeps): string {
  if (deps.today !== undefined) {
    return deps.today();
  }
  return new Date().toISOString().slice(0, 10);
}

function getSupabaseForSpend(deps: SpendCapDeps): SupabaseClient | null {
  if (deps.supabase !== undefined) {
    return deps.supabase;
  }
  const env = deps.env ?? process.env;
  if (getSupabaseServerConfig(env) === null) {
    return null;
  }
  return createSupabaseServerClient(env);
}

/**
 * Estimates the USD cost of an intake LLM call using verified rates in /data/pricing.ts.
 */
export function estimateIntakeCallCostUsd(
  model: ModelId,
  inputTokens: number,
  outputTokens: number,
): number {
  const pricing = MODEL_PRICING[model];
  const micros = Math.round(
    Math.max(0, inputTokens) * pricing.inputPerM +
      Math.max(0, outputTokens) * pricing.outputPerM,
  );
  return micros / MICRO_DOLLARS_PER_USD;
}

/**
 * Atomically reserves `reserveUsd` against today's spend cap before calling the LLM.
 * Uses Postgres `reserve_daily_spend` RPC when Supabase is configured; fails closed
 * in production if Supabase is missing.
 */
export async function reserveDailySpend(
  reserveUsd = WORST_CASE_INTAKE_RESERVE_USD,
  deps: SpendCapDeps = {},
): Promise<SpendReservationResult> {
  const env = deps.env ?? process.env;
  const day = getUtcDayString(deps);
  const capUsd = getDailySpendCapUsd(env);
  const client = getSupabaseForSpend(deps);

  if (client === null) {
    // Fail closed in production if DB persistence for the spend cap is unavailable.
    if (env.NODE_ENV === "production") {
      return { allowed: false, reservedUsd: 0, totalUsd: capUsd, day };
    }

    // Node single-threaded micro-dollar check-and-add is atomic between awaits.
    const capMicros = Math.round(capUsd * MICRO_DOLLARS_PER_USD);
    const reserveMicros = Math.round(reserveUsd * MICRO_DOLLARS_PER_USD);
    const currentMicros = memorySpendMicrosByDay.get(day) ?? 0;

    if (currentMicros + reserveMicros > capMicros) {
      return {
        allowed: false,
        reservedUsd: 0,
        totalUsd: currentMicros / MICRO_DOLLARS_PER_USD,
        day,
      };
    }

    const nextMicros = currentMicros + reserveMicros;
    memorySpendMicrosByDay.set(day, nextMicros);
    return {
      allowed: true,
      reservedUsd: reserveMicros / MICRO_DOLLARS_PER_USD,
      totalUsd: nextMicros / MICRO_DOLLARS_PER_USD,
      day,
    };
  }

  const { data, error } = await client.rpc("reserve_daily_spend", {
    p_day: day,
    p_reserve_usd: reserveUsd,
    p_cap_usd: capUsd,
  });

  if (error !== null || !Array.isArray(data) || data.length === 0) {
    console.error("Daily spend reservation RPC failed:", error?.message);
    return { allowed: false, reservedUsd: 0, totalUsd: capUsd, day };
  }

  const row = data[0] as { allowed?: boolean; total_usd?: number | string };
  const allowed = Boolean(row.allowed);
  const totalUsd = Number(row.total_usd ?? 0);

  return {
    allowed,
    reservedUsd: allowed ? reserveUsd : 0,
    totalUsd: Number.isFinite(totalUsd) ? totalUsd : 0,
    day,
  };
}

/**
 * Reconciles a prior worst-case reservation with the actual USD spent after
 * the LLM call completes (or 0 if the call failed before incurring charges).
 */
export async function reconcileDailySpend(
  reservedUsd: number,
  actualUsd: number,
  deps: SpendCapDeps = {},
): Promise<number> {
  const day = getUtcDayString(deps);
  const client = getSupabaseForSpend(deps);

  if (client === null) {
    const currentMicros = memorySpendMicrosByDay.get(day) ?? 0;
    const reservedMicros = Math.round(reservedUsd * MICRO_DOLLARS_PER_USD);
    const actualMicros = Math.round(actualUsd * MICRO_DOLLARS_PER_USD);
    const nextMicros = Math.max(
      0,
      currentMicros - reservedMicros + actualMicros,
    );
    memorySpendMicrosByDay.set(day, nextMicros);
    return nextMicros / MICRO_DOLLARS_PER_USD;
  }

  const { data, error } = await client.rpc("reconcile_daily_spend", {
    p_day: day,
    p_reserved_usd: reservedUsd,
    p_actual_usd: actualUsd,
  });

  if (error !== null) {
    console.error("Daily spend reconciliation RPC failed:", error.message);
    return 0;
  }

  const total = Number(data ?? 0);
  return Number.isFinite(total) ? total : 0;
}

/**
 * Logs per-call token usage and estimated USD cost on the server.
 */
export async function recordSpend(
  usd: number,
  metadata?: SpendRecordMetadata,
): Promise<void> {
  if (!Number.isFinite(usd) || usd < 0) {
    return;
  }

  console.info(
    JSON.stringify({
      event: "intake_llm_spend",
      estimatedCostUsd: usd,
      ...metadata,
      recordedAt: new Date().toISOString(),
    }),
  );
}
