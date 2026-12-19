import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createSupabaseServerClient,
  getSupabaseServerConfig,
} from "@/lib/supabase/server";
import { buildRateLimitKey, extractClientIp } from "./ip";

export interface RateLimitRule {
  route: "intake" | "leads" | "reports";
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMIT_RULES = {
  intake: { route: "intake", limit: 5, windowSeconds: 3600 },
  leads: { route: "leads", limit: 5, windowSeconds: 3600 },
  reports: { route: "reports", limit: 20, windowSeconds: 3600 },
} as const satisfies Record<string, RateLimitRule>;

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitDeps {
  supabase?: SupabaseClient | null;
  env?: NodeJS.ProcessEnv;
  nowMs?: () => number;
}

interface InMemoryBucket {
  windowStartMs: number;
  count: number;
}

const memoryBuckets = new Map<string, InMemoryBucket>();

/**
 * Clears the in-memory rate-limit fallback store (for isolated unit tests).
 */
export function resetInMemoryRateLimits(): void {
  memoryBuckets.clear();
}

function checkInMemoryRateLimit(
  key: string,
  rule: RateLimitRule,
  nowMs: number,
): RateLimitDecision {
  const windowMs = rule.windowSeconds * 1000;
  const existing = memoryBuckets.get(key);

  if (existing === undefined || existing.windowStartMs + windowMs <= nowMs) {
    memoryBuckets.set(key, { windowStartMs: nowMs, count: 1 });
    return {
      allowed: true,
      remaining: Math.max(0, rule.limit - 1),
      retryAfterSeconds: 0,
    };
  }

  const nextCount = existing.count + 1;
  existing.count = nextCount;
  const allowed = nextCount <= rule.limit;
  const elapsedSec = Math.max(
    0,
    Math.floor((nowMs - existing.windowStartMs) / 1000),
  );

  return {
    allowed,
    remaining: Math.max(0, rule.limit - nextCount),
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, rule.windowSeconds - elapsedSec),
  };
}

function getSupabaseForRateLimit(deps: RateLimitDeps): SupabaseClient | null {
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
 * Enforces per-IP sliding/fixed-window rate limiting using an atomic Postgres
 * RPC (`check_and_increment_rate_limit`) in production, with an in-memory
 * fallback for local/test runs without Supabase.
 */
export async function checkRateLimit(
  request: Request,
  rule: RateLimitRule,
  deps: RateLimitDeps = {},
): Promise<RateLimitDecision> {
  const clientIp = extractClientIp(request.headers);
  const key = buildRateLimitKey(rule.route, clientIp);
  const client = getSupabaseForRateLimit(deps);

  if (client === null) {
    return checkInMemoryRateLimit(key, rule, (deps.nowMs ?? Date.now)());
  }

  const { data, error } = await client.rpc("check_and_increment_rate_limit", {
    p_key: key,
    p_limit: rule.limit,
    p_window_seconds: rule.windowSeconds,
  });

  if (error !== null || !Array.isArray(data) || data.length === 0) {
    // Fail open on transient rate-limit DB outage rather than taking down core calculator routes.
    console.error("Rate limit RPC error; allowing request:", error?.message);
    return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 };
  }

  const row = data[0] as {
    allowed?: boolean;
    current_count?: number;
    retry_after_seconds?: number;
  };
  const allowed = Boolean(row.allowed);
  const count = typeof row.current_count === "number" ? row.current_count : 0;
  const retryAfterSeconds =
    typeof row.retry_after_seconds === "number" ? row.retry_after_seconds : 60;

  return {
    allowed,
    remaining: Math.max(0, rule.limit - count),
    retryAfterSeconds,
  };
}
