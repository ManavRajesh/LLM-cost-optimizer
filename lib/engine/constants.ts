import type { QualityRequirement, QualityTier, TaskType } from "@/lib/types";

/** 1 USD = 1,000,000 integer micro-dollars ($1e-6). Matches $/1M token pricing natively. */
export const MICRO_DOLLARS_PER_USD = 1_000_000;

/** Months per year for annualized projections. */
export const MONTHS_PER_YEAR = 12;

/**
 * Assumed flat committed-capacity discount applied last to remaining spend
 * (models an enterprise annual spend commitment vs. pay-as-you-go list rates).
 */
export const COMMITTED_DISCOUNT = 0.2;

/**
 * Assumed steady-state cache hit ratio for workloads with repeated prefixes;
 * the remaining (1 - DEFAULT_CACHE_HIT_RATE) pays cache write cost for TTL refreshes / cold starts.
 */
export const DEFAULT_CACHE_HIT_RATE = 0.9;

/**
 * Conservative minimum cacheable token threshold used when a provider has not
 * published an explicit numeric minimum (TODO(verify) in /data/pricing.ts).
 */
export const FALLBACK_MIN_CACHE_TOKENS = 1024;

/**
 * Fraction of requests per task type assumed safe to route to a Tier 3 small
 * model without degrading user-visible quality.
 */
export const EASY_SHARE_BY_TASK: Record<TaskType, number> = {
  classification_extraction: 0.7,
  summarisation: 0.6,
  chat: 0.5,
  rag_qa: 0.5,
  code_generation: 0.25,
  agentic_multistep: 0.2,
};

/** Maximum allowed quality tier per user quality requirement. */
export const QUALITY_REQUIREMENT_MAX_TIER: Record<
  QualityRequirement,
  QualityTier
> = {
  "must stay frontier": 1,
  "good enough is fine": 2,
  "cheapest that works": 3,
};

/** Monthly USD savings thresholds for efficiency verdict classification. */
export const EFFICIENCY_THRESHOLDS_USD = {
  largeMinExclusive: 1000,
  moderateMinInclusive: 50,
} as const;
