import { z } from "zod";

export const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const;

export const ProviderSchema = z.enum(PROVIDERS);
export type Provider = z.infer<typeof ProviderSchema>;

export const MODEL_IDS = [
  "gpt-6.3-astra",
  "gpt-6.2-sol",
  "gpt-6-luna",
  "claude-fable-5-2",
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "gemini-4-carbon",
  "gemini-4-neon",
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "mistral-large-4-0",
  "mistral-small-4-0-26-03",
  "ministral-3-3b-25-12",
  "deepseek-v4-pro",
  "deepseek-flash",
  "meta-models/Muse-Spark-Open-816B-A42B",
  "meta-models/Muse-Glimmer-30B",
] as const;

export const ModelIdSchema = z.enum(MODEL_IDS);
export type ModelId = z.infer<typeof ModelIdSchema>;

export const ModelTierSchema = z.enum(["flagship", "mid-tier", "smallest"]);
export type ModelTier = z.infer<typeof ModelTierSchema>;

export const CacheModeSchema = z.enum(["automatic", "explicit"]);
export type CacheMode = z.infer<typeof CacheModeSchema>;

export const CachePricingSchema = z.object({
  /** Total cost ($ per 1M tokens) paid when tokens are written to cache (e.g. 1.25x input or 1x base input if $0 surcharge). */
  writePerM: z.number().nonnegative(),
  /** Cost ($ per 1M tokens) paid when cached prefix tokens are read. */
  readPerM: z.number().positive(),
  /** Minimum cacheable prefix length in tokens, or null if not published by provider. */
  minTokens: z.number().int().positive().nullable(),
  mode: CacheModeSchema,
  notes: z.string().min(1).optional(),
});
export type CachePricing = z.infer<typeof CachePricingSchema>;

export const LongContextTierSchema = z.object({
  thresholdInputTokens: z.number().int().positive(),
  inputPerM: z.number().positive(),
  outputPerM: z.number().positive(),
  cacheWritePerM: z.number().nonnegative().optional(),
  cacheReadPerM: z.number().positive().optional(),
});
export type LongContextTier = z.infer<typeof LongContextTierSchema>;

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD date");

export const ModelPricingSchema = z.object({
  id: ModelIdSchema,
  provider: ProviderSchema,
  displayName: z.string().min(1),
  tier: ModelTierSchema,
  inputPerM: z.number().positive(),
  outputPerM: z.number().positive(),
  /** Fractional discount on standard rates when using Batch API (e.g. 0.5 = 50% off). */
  batchDiscount: z.number().gt(0).lt(1).optional(),
  cache: CachePricingSchema.nullable(),
  contextWindow: z.number().int().positive(),
  longContextTier: LongContextTierSchema.optional(),
  /** Fractional discount during off-peak UTC hours (e.g. 0.5 = 50% off). */
  offPeakDiscount: z.number().gt(0).lt(1).optional(),
  pricingNotes: z.string().min(1).optional(),
  sourceUrl: z.url(),
  checkedAt: IsoDateSchema,
});
export type ModelPricing = z.infer<typeof ModelPricingSchema>;

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export const TaskTypeSchema = z.enum(TASK_TYPES);
export type TaskType = z.infer<typeof TaskTypeSchema>;

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat",
  classification_extraction: "Classification / Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / Multi-step",
};

export const QUALITY_TIERS = [1, 2, 3] as const;
export const QualityTierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);
export type QualityTier = z.infer<typeof QualityTierSchema>;

export const QUALITY_TIER_LABELS: Record<QualityTier, string> = {
  1: "Tier 1 (Frontier)",
  2: "Tier 2 (Strong)",
  3: "Tier 3 (Good-enough / Small)",
};

export const TIER_BASES = ["benchmark", "documentation", "judgment"] as const;
export const TierBasisSchema = z.enum(TIER_BASES);
export type TierBasis = z.infer<typeof TierBasisSchema>;

export const ModelTierPlacementSchema = z.object({
  tier: QualityTierSchema,
  basis: TierBasisSchema,
  sourceUrl: z.url(),
  rationale: z.string().min(1),
});
export type ModelTierPlacement = z.infer<typeof ModelTierPlacementSchema>;

export const QUALITY_REQUIREMENTS = [
  "must stay frontier",
  "good enough is fine",
  "cheapest that works",
] as const;

export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);
export type QualityRequirement = z.infer<typeof QualityRequirementSchema>;

export const WorkloadLineSchema = z.object({
  id: z.string().min(1).optional(),
  label: z.string().min(1).optional(),
  provider: ProviderSchema,
  model: ModelIdSchema,
  requestsPerMonth: z.number().int().min(1),
  avgInputTokens: z.number().int().min(1),
  avgOutputTokens: z.number().int().min(0),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
});
export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;
