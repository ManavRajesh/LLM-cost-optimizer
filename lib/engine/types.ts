import type {
  ModelId,
  ModelPricing,
  ModelTierPlacement,
  Provider,
  QualityTier,
  WorkloadLine,
} from "@/lib/types";

export const LEVER_NAMES = [
  "model_downgrade",
  "routing",
  "prompt_caching",
  "batch_pricing",
  "committed_capacity",
] as const;

export type LeverName = (typeof LEVER_NAMES)[number];

export type EfficiencyVerdict =
  | "large"
  | "moderate"
  | "small"
  | "already-efficient";

export interface EngineOptions {
  /** Whether to apply the flat 20% committed-capacity discount as the final lever (default: true). */
  includeCommittedCapacity?: boolean;
  /** Whether to allow easy-request routing to Tier 3 even when qualityRequirement is 'must stay frontier' (default: false). */
  allowHybridRoutingOnFrontier?: boolean;
}

export interface LeverStep {
  lever: LeverName;
  /** Cost before this lever in USD. */
  before: number;
  /** Cost after this lever in USD. */
  after: number;
  /** Marginal savings from this lever in USD (before - after). */
  saving: number;
  /** Exact integer micro-dollar cost before this lever. */
  beforeMicros: number;
  /** Exact integer micro-dollar cost after this lever. */
  afterMicros: number;
  /** Exact integer micro-dollar savings from this lever (beforeMicros - afterMicros). */
  savingMicros: number;
  /** Deterministic human-readable explanation for this step. */
  reason: string;
}

export interface ModelCandidate {
  model: ModelPricing;
  tierPlacement: ModelTierPlacement;
  monthlyCostMicros: number;
  monthlyCostUsd: number;
  savingsVsCurrentMicros: number;
  savingsVsCurrentUsd: number;
  tradeOff: string;
}

export interface ModelOption {
  modelId: ModelId;
  displayName: string;
  provider: Provider;
  tier: QualityTier;
  tierLabel: string;
  pricePerMonthUsd: number;
  pricePerMonthMicros: number;
  savingsVsCurrentUsd: number;
  tradeOff: string;
}

export interface LeverApplicationResult {
  baselineMicros: number;
  baselineUsd: number;
  finalMicros: number;
  finalUsd: number;
  totalSavingsMicros: number;
  totalSavingsUsd: number;
  targetModelId: ModelId;
  routedSmallModelId: ModelId | null;
  easyShareApplied: number;
  trace: LeverStep[];
  summaryReason: string;
  warnings: string[];
}

export interface LineAnalysis {
  line: WorkloadLine;
  currentMonthlyUsd: number;
  currentMonthlyMicros: number;
  optimizedMonthlyUsd: number;
  optimizedMonthlyMicros: number;
  monthlySavingsUsd: number;
  monthlySavingsMicros: number;
  annualSavingsUsd: number;
  annualSavingsMicros: number;
  efficiency: EfficiencyVerdict;
  targetModelId: ModelId;
  routedSmallModelId: ModelId | null;
  trace: LeverStep[];
  topOptions: ModelOption[];
  summaryReason: string;
  warnings: string[];
}

export type LeverTotals = Record<LeverName, number>;

export interface WorkloadAnalysis {
  lines: LineAnalysis[];
  leverTotals: LeverTotals;
  leverTotalsMicros: LeverTotals;
  monthlyBaselineUsd: number;
  monthlyBaselineMicros: number;
  monthlyOptimizedUsd: number;
  monthlyOptimizedMicros: number;
  monthlyTotalSavingsUsd: number;
  monthlyTotalSavingsMicros: number;
  annualBaselineUsd: number;
  annualOptimizedUsd: number;
  annualTotalSavingsUsd: number;
  efficiency: EfficiencyVerdict;
  summaryReason: string;
}
