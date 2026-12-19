import { MODEL_LIST, MODEL_PRICING } from "@/data/pricing";
import { MODEL_TIERS } from "@/data/tiers";
import {
  QUALITY_TIER_LABELS,
  TASK_TYPE_LABELS,
  type ModelPricing,
  type QualityTier,
  type WorkloadLine,
} from "@/lib/types";
import {
  COMMITTED_DISCOUNT,
  DEFAULT_CACHE_HIT_RATE,
  EASY_SHARE_BY_TASK,
  EFFICIENCY_THRESHOLDS_USD,
  FALLBACK_MIN_CACHE_TOKENS,
  MICRO_DOLLARS_PER_USD,
  MONTHS_PER_YEAR,
  QUALITY_REQUIREMENT_MAX_TIER,
} from "./constants";
import { formatMicrosAsUsd, microsToUsd } from "./money";
import {
  LEVER_NAMES,
  type EfficiencyVerdict,
  type EngineOptions,
  type LeverApplicationResult,
  type LeverName,
  type LeverStep,
  type LeverTotals,
  type LineAnalysis,
  type ModelCandidate,
  type ModelOption,
  type WorkloadAnalysis,
} from "./types";

interface EffectiveRates {
  inputPerM: number;
  outputPerM: number;
  cacheWritePerM: number;
  cacheReadPerM: number;
  isLongContext: boolean;
}

interface TrafficBucket {
  model: ModelPricing;
  requests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixShare: number;
  batchableShare: number;
}

interface CacheBreakdown {
  standardMicros: number;
  afterCacheMicros: number;
  inputUncachedMicros: number;
  inputCacheWriteMicros: number;
  inputCacheReadMicros: number;
  outputMicros: number;
  cacheApplied: boolean;
  skipReason: string | null;
  usedFallbackMinTokens: boolean;
  prefixTokens: number;
  minTokensThreshold: number | null;
}

function resolveEffectiveRates(
  model: ModelPricing,
  avgInputTokens: number,
): EffectiveRates {
  const longTier = model.longContextTier;
  const isLongContext =
    longTier !== undefined && avgInputTokens > longTier.thresholdInputTokens;

  if (isLongContext) {
    return {
      inputPerM: longTier.inputPerM,
      outputPerM: longTier.outputPerM,
      cacheWritePerM:
        longTier.cacheWritePerM ?? model.cache?.writePerM ?? longTier.inputPerM,
      cacheReadPerM:
        longTier.cacheReadPerM ?? model.cache?.readPerM ?? longTier.inputPerM,
      isLongContext: true,
    };
  }

  return {
    inputPerM: model.inputPerM,
    outputPerM: model.outputPerM,
    cacheWritePerM: model.cache?.writePerM ?? model.inputPerM,
    cacheReadPerM: model.cache?.readPerM ?? model.inputPerM,
    isLongContext: false,
  };
}

function computeStandardCostMicros(
  model: ModelPricing,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const rates = resolveEffectiveRates(model, avgInputTokens);
  // 1 USD / 1M tokens === 1 micro-dollar / token.
  return Math.round(
    requestsPerMonth *
      (avgInputTokens * rates.inputPerM + avgOutputTokens * rates.outputPerM),
  );
}

function evaluateBucketCache(bucket: TrafficBucket): CacheBreakdown {
  const { model, requests, avgInputTokens, avgOutputTokens, repeatedPrefixShare } =
    bucket;
  const rates = resolveEffectiveRates(model, avgInputTokens);
  const inputMicros = Math.round(requests * avgInputTokens * rates.inputPerM);
  const outputMicros = Math.round(requests * avgOutputTokens * rates.outputPerM);
  const standardMicros = inputMicros + outputMicros;

  if (requests <= 0) {
    return {
      standardMicros: 0,
      afterCacheMicros: 0,
      inputUncachedMicros: 0,
      inputCacheWriteMicros: 0,
      inputCacheReadMicros: 0,
      outputMicros: 0,
      cacheApplied: false,
      skipReason: "no requests in bucket",
      usedFallbackMinTokens: false,
      prefixTokens: 0,
      minTokensThreshold: null,
    };
  }

  if (model.cache === null) {
    return {
      standardMicros,
      afterCacheMicros: standardMicros,
      inputUncachedMicros: inputMicros,
      inputCacheWriteMicros: 0,
      inputCacheReadMicros: 0,
      outputMicros,
      cacheApplied: false,
      skipReason: `${model.displayName} does not support prompt caching`,
      usedFallbackMinTokens: false,
      prefixTokens: Math.round(avgInputTokens * repeatedPrefixShare),
      minTokensThreshold: null,
    };
  }

  if (repeatedPrefixShare <= 0) {
    return {
      standardMicros,
      afterCacheMicros: standardMicros,
      inputUncachedMicros: inputMicros,
      inputCacheWriteMicros: 0,
      inputCacheReadMicros: 0,
      outputMicros,
      cacheApplied: false,
      skipReason: "repeatedPrefixShare is 0",
      usedFallbackMinTokens: false,
      prefixTokens: 0,
      minTokensThreshold: model.cache.minTokens,
    };
  }

  const prefixTokens = avgInputTokens * repeatedPrefixShare;
  const usedFallbackMinTokens = model.cache.minTokens === null;
  const minTokensThreshold = model.cache.minTokens ?? FALLBACK_MIN_CACHE_TOKENS;

  if (prefixTokens < minTokensThreshold) {
    return {
      standardMicros,
      afterCacheMicros: standardMicros,
      inputUncachedMicros: inputMicros,
      inputCacheWriteMicros: 0,
      inputCacheReadMicros: 0,
      outputMicros,
      cacheApplied: false,
      skipReason: `repeated prefix (~${Math.round(prefixTokens).toLocaleString("en-US")} tokens) is below the ${minTokensThreshold.toLocaleString("en-US")}-token minimum`,
      usedFallbackMinTokens,
      prefixTokens: Math.round(prefixTokens),
      minTokensThreshold,
    };
  }

  const writeFraction = Math.min(
    1,
    Math.max(1 - DEFAULT_CACHE_HIT_RATE, 1 / requests),
  );
  const readFraction = 1 - writeFraction;
  const effectivePrefixRate =
    writeFraction * rates.cacheWritePerM + readFraction * rates.cacheReadPerM;

  if (effectivePrefixRate >= rates.inputPerM) {
    return {
      standardMicros,
      afterCacheMicros: standardMicros,
      inputUncachedMicros: inputMicros,
      inputCacheWriteMicros: 0,
      inputCacheReadMicros: 0,
      outputMicros,
      cacheApplied: false,
      skipReason:
        "first-request cache write cost equals or exceeds uncached input cost",
      usedFallbackMinTokens,
      prefixTokens: Math.round(prefixTokens),
      minTokensThreshold,
    };
  }

  const uncachedTokens = avgInputTokens - prefixTokens;
  const inputUncachedMicros = Math.round(
    requests * uncachedTokens * rates.inputPerM,
  );
  const inputCacheWriteMicros = Math.round(
    requests * prefixTokens * writeFraction * rates.cacheWritePerM,
  );
  const inputCacheReadMicros = Math.round(
    requests * prefixTokens * readFraction * rates.cacheReadPerM,
  );
  const afterCacheMicros = Math.min(
    standardMicros,
    inputUncachedMicros +
      inputCacheWriteMicros +
      inputCacheReadMicros +
      outputMicros,
  );

  return {
    standardMicros,
    afterCacheMicros,
    inputUncachedMicros,
    inputCacheWriteMicros,
    inputCacheReadMicros,
    outputMicros,
    cacheApplied: true,
    skipReason: null,
    usedFallbackMinTokens,
    prefixTokens: Math.round(prefixTokens),
    minTokensThreshold,
  };
}

function evaluateBucketBatchMicros(
  bucket: TrafficBucket,
  cacheBreakdown: CacheBreakdown,
): number {
  const { model, batchableShare } = bucket;
  if (batchableShare <= 0 || model.batchDiscount === undefined) {
    return cacheBreakdown.afterCacheMicros;
  }

  const discountMultiplier = 1 - model.batchDiscount;
  // Anthropic batch+write exact multiplier is marked TODO(verify); stay conservative by not discounting cache writes.
  const discountedWriteMicros =
    model.provider === "anthropic"
      ? cacheBreakdown.inputCacheWriteMicros
      : cacheBreakdown.inputCacheWriteMicros * discountMultiplier;

  const fullBatchCostMicros =
    (cacheBreakdown.inputUncachedMicros +
      cacheBreakdown.inputCacheReadMicros +
      cacheBreakdown.outputMicros) *
      discountMultiplier +
    discountedWriteMicros;

  const blendedMicros = Math.round(
    (1 - batchableShare) * cacheBreakdown.afterCacheMicros +
      batchableShare * fullBatchCostMicros,
  );

  return Math.min(cacheBreakdown.afterCacheMicros, blendedMicros);
}

function buildTradeOff(
  candidate: ModelPricing,
  tier: QualityTier,
  currentModel: ModelPricing,
  avgInputTokens: number,
): string {
  const notes: string[] = [QUALITY_TIER_LABELS[tier]];
  if (candidate.id === currentModel.id) {
    notes.push("current model");
  }
  if (candidate.cache === null) {
    notes.push("no prompt caching");
  } else if (candidate.cache.mode === "explicit") {
    notes.push("opt-in caching");
  } else {
    notes.push("auto caching");
  }
  if (candidate.batchDiscount === undefined) {
    notes.push("no batch discount");
  } else {
    notes.push(`${Math.round(candidate.batchDiscount * 100)}% batch discount`);
  }
  if (
    candidate.longContextTier !== undefined &&
    avgInputTokens > candidate.longContextTier.thresholdInputTokens
  ) {
    notes.push(
      `long-context tier >${(candidate.longContextTier.thresholdInputTokens / 1000).toFixed(0)}K`,
    );
  }
  return notes.join("; ");
}

function createStep(
  lever: LeverName,
  beforeMicros: number,
  afterMicros: number,
  reason: string,
): LeverStep {
  const savingMicros = beforeMicros - afterMicros;
  return {
    lever,
    before: microsToUsd(beforeMicros),
    after: microsToUsd(afterMicros),
    saving: microsToUsd(savingMicros),
    beforeMicros,
    afterMicros,
    savingMicros,
    reason,
  };
}

/**
 * Classifies monthly USD savings into an efficiency verdict.
 */
export function classifyEfficiency(
  monthlySavingsMicros: number,
): EfficiencyVerdict {
  if (monthlySavingsMicros <= 0) {
    return "already-efficient";
  }
  const monthlySavingsUsd = microsToUsd(monthlySavingsMicros);
  if (monthlySavingsUsd > EFFICIENCY_THRESHOLDS_USD.largeMinExclusive) {
    return "large";
  }
  if (monthlySavingsUsd >= EFFICIENCY_THRESHOLDS_USD.moderateMinInclusive) {
    return "moderate";
  }
  return "small";
}

/**
 * Computes baseline monthly spend in integer micro-dollars ($1e-6) for a workload line
 * using its current model at standard list pricing (including long-context tiers).
 */
export function currentCostMicros(line: WorkloadLine): number {
  const model = MODEL_PRICING[line.model];
  return computeStandardCostMicros(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
}

/**
 * Computes baseline monthly spend in USD for a workload line on its current model.
 */
export function currentCost(line: WorkloadLine): number {
  return microsToUsd(currentCostMicros(line));
}

/**
 * Lists all models eligible for the workload line's task type, quality requirement,
 * and context window, sorted from lowest to highest baseline monthly cost.
 */
export function candidateModels(line: WorkloadLine): ModelCandidate[] {
  const maxTier = QUALITY_REQUIREMENT_MAX_TIER[line.qualityRequirement];
  const currentModel = MODEL_PRICING[line.model];
  const baselineMicros = currentCostMicros(line);

  return MODEL_LIST.filter((model) => {
    const placement = MODEL_TIERS[line.taskType][model.id];
    return (
      placement.tier <= maxTier && line.avgInputTokens <= model.contextWindow
    );
  })
    .map((model): ModelCandidate => {
      const tierPlacement = MODEL_TIERS[line.taskType][model.id];
      const monthlyCostMicros = computeStandardCostMicros(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      const savingsVsCurrentMicros = baselineMicros - monthlyCostMicros;

      return {
        model,
        tierPlacement,
        monthlyCostMicros,
        monthlyCostUsd: microsToUsd(monthlyCostMicros),
        savingsVsCurrentMicros,
        savingsVsCurrentUsd: microsToUsd(savingsVsCurrentMicros),
        tradeOff: buildTradeOff(
          model,
          tierPlacement.tier,
          currentModel,
          line.avgInputTokens,
        ),
      };
    })
    .sort((a, b) => {
      if (a.monthlyCostMicros !== b.monthlyCostMicros) {
        return a.monthlyCostMicros - b.monthlyCostMicros;
      }
      if (a.tierPlacement.tier !== b.tierPlacement.tier) {
        return a.tierPlacement.tier - b.tierPlacement.tier;
      }
      return a.model.id.localeCompare(b.model.id);
    });
}

function findCheapestSmallModel(line: WorkloadLine): ModelCandidate | null {
  const currentModel = MODEL_PRICING[line.model];
  const baselineMicros = currentCostMicros(line);

  const tier3Candidates = MODEL_LIST.filter((model) => {
    const placement = MODEL_TIERS[line.taskType][model.id];
    return placement.tier === 3 && line.avgInputTokens <= model.contextWindow;
  })
    .map((model): ModelCandidate => {
      const tierPlacement = MODEL_TIERS[line.taskType][model.id];
      const monthlyCostMicros = computeStandardCostMicros(
        model,
        line.requestsPerMonth,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      return {
        model,
        tierPlacement,
        monthlyCostMicros,
        monthlyCostUsd: microsToUsd(monthlyCostMicros),
        savingsVsCurrentMicros: baselineMicros - monthlyCostMicros,
        savingsVsCurrentUsd: microsToUsd(baselineMicros - monthlyCostMicros),
        tradeOff: buildTradeOff(
          model,
          tierPlacement.tier,
          currentModel,
          line.avgInputTokens,
        ),
      };
    })
    .sort((a, b) => {
      if (a.monthlyCostMicros !== b.monthlyCostMicros) {
        return a.monthlyCostMicros - b.monthlyCostMicros;
      }
      return a.model.id.localeCompare(b.model.id);
    });

  return tier3Candidates[0] ?? null;
}

function buildLineSummaryReason(
  line: WorkloadLine,
  targetModel: ModelPricing,
  routedSmallModel: ModelPricing | null,
  trace: LeverStep[],
  baselineMicros: number,
  totalSavingsMicros: number,
): string {
  const currentModel = MODEL_PRICING[line.model];
  if (totalSavingsMicros <= 0) {
    return `${currentModel.displayName} already yields the lowest eligible spend for this ${TASK_TYPE_LABELS[line.taskType]} workload with $0.00/mo in additional savings.`;
  }

  const parts: string[] = [];
  const downgradeStep = trace.find((s) => s.lever === "model_downgrade");
  const routingStep = trace.find((s) => s.lever === "routing");
  const cachingStep = trace.find((s) => s.lever === "prompt_caching");
  const batchStep = trace.find((s) => s.lever === "batch_pricing");
  const committedStep = trace.find((s) => s.lever === "committed_capacity");

  if (downgradeStep !== undefined && downgradeStep.savingMicros > 0) {
    parts.push(
      `switching from ${currentModel.displayName} to ${targetModel.displayName}`,
    );
  }
  if (
    routingStep !== undefined &&
    routingStep.savingMicros > 0 &&
    routedSmallModel !== null
  ) {
    const pct = Math.round(EASY_SHARE_BY_TASK[line.taskType] * 100);
    parts.push(`routing ${pct}% easy requests to ${routedSmallModel.displayName}`);
  }
  if (cachingStep !== undefined && cachingStep.savingMicros > 0) {
    parts.push("enabling prompt caching");
  }
  if (batchStep !== undefined && batchStep.savingMicros > 0) {
    parts.push("using Batch API pricing");
  }
  if (committedStep !== undefined && committedStep.savingMicros > 0) {
    parts.push("applying a 20% committed-capacity discount");
  }

  const actionText =
    parts.length === 0
      ? "Applying available optimizations"
      : parts.length === 1
        ? parts[0].charAt(0).toUpperCase() + parts[0].slice(1)
        : `${parts[0].charAt(0).toUpperCase() + parts[0].slice(1)}, ${parts.slice(1, -1).join(", ")}${parts.length > 2 ? ", and " : " and "}${parts[parts.length - 1]}`;

  const pctSaved =
    baselineMicros > 0
      ? ((totalSavingsMicros / baselineMicros) * 100).toFixed(1)
      : "0.0";

  return `${actionText} reduces monthly spend by ${formatMicrosAsUsd(totalSavingsMicros)} (${pctSaved}%).`;
}

/**
 * Applies the five cost optimization levers in strict sequential order on a
 * workload line so marginal savings telescope identically to total savings.
 */
export function applyLevers(
  line: WorkloadLine,
  options: EngineOptions = {},
): LeverApplicationResult {
  const includeCommitted = options.includeCommittedCapacity ?? true;
  const allowHybridRoutingOnFrontier =
    options.allowHybridRoutingOnFrontier ?? false;

  const currentModel = MODEL_PRICING[line.model];
  const currentTier = MODEL_TIERS[line.taskType][currentModel.id].tier;
  const maxTier = QUALITY_REQUIREMENT_MAX_TIER[line.qualityRequirement];
  const baselineMicros = currentCostMicros(line);
  const warnings: string[] = [];

  if (line.avgInputTokens > currentModel.contextWindow) {
    warnings.push(
      `${currentModel.displayName} context window (${currentModel.contextWindow.toLocaleString("en-US")}) is smaller than avgInputTokens (${line.avgInputTokens.toLocaleString("en-US")}).`,
    );
  }
  if (
    line.qualityRequirement === "must stay frontier" &&
    currentTier > 1
  ) {
    warnings.push(
      `Current model ${currentModel.displayName} is Tier ${currentTier}; meeting Tier 1 frontier quality requires upgrading rather than reducing spend.`,
    );
  }

  // Step 1: Model downgrade (strictly cheaper eligible model meeting quality requirement).
  const eligibleCandidates = candidateModels(line);
  const cheapestEligible = eligibleCandidates[0];
  let targetModel = currentModel;
  let afterDowngradeMicros = baselineMicros;
  let downgradeReason: string;

  if (
    cheapestEligible !== undefined &&
    cheapestEligible.monthlyCostMicros < baselineMicros
  ) {
    targetModel = cheapestEligible.model;
    afterDowngradeMicros = cheapestEligible.monthlyCostMicros;
    downgradeReason = `Switched from ${currentModel.displayName} to ${targetModel.displayName} (${QUALITY_TIER_LABELS[cheapestEligible.tierPlacement.tier]} for ${TASK_TYPE_LABELS[line.taskType]}).`;
  } else {
    downgradeReason =
      currentTier > maxTier
        ? `No cheaper Tier ${maxTier} model fits this workload; kept ${currentModel.displayName} to avoid raising spend.`
        : `${currentModel.displayName} is already the lowest-cost eligible model for this task and tier.`;
  }

  const downgradeStep = createStep(
    "model_downgrade",
    baselineMicros,
    afterDowngradeMicros,
    downgradeReason,
  );

  // Step 2: Routing (easy share routed to cheapest Tier 3 model when permitted).
  const targetTier = MODEL_TIERS[line.taskType][targetModel.id].tier;
  const routingAllowed =
    line.qualityRequirement !== "must stay frontier" ||
    allowHybridRoutingOnFrontier;
  const easyShareCandidate = EASY_SHARE_BY_TASK[line.taskType];
  const smallCandidate = findCheapestSmallModel(line);

  let routedSmallModel: ModelPricing | null = null;
  let easyShareApplied = 0;
  let afterRoutingMicros = afterDowngradeMicros;
  let routingReason: string;

  let hardRequests = line.requestsPerMonth;
  let easyRequests = 0;

  if (!routingAllowed) {
    routingReason =
      "Skipped routing to Tier 3 to preserve strict 'must stay frontier' quality across all requests.";
  } else if (targetTier === 3) {
    routingReason = `Skipped routing because ${targetModel.displayName} is already a Tier 3 small model.`;
  } else if (
    smallCandidate === null ||
    smallCandidate.model.id === targetModel.id
  ) {
    routingReason = "No eligible Tier 3 small model fits the input context window.";
  } else {
    const proposedEasyRequests = Math.round(
      line.requestsPerMonth * easyShareCandidate,
    );
    const proposedHardRequests = line.requestsPerMonth - proposedEasyRequests;

    if (proposedEasyRequests <= 0) {
      routingReason =
        "Request volume is too small to split off an easy routing bucket.";
    } else {
      const hardCostMicros = computeStandardCostMicros(
        targetModel,
        proposedHardRequests,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      const easyCostMicros = computeStandardCostMicros(
        smallCandidate.model,
        proposedEasyRequests,
        line.avgInputTokens,
        line.avgOutputTokens,
      );
      const blendedMicros = hardCostMicros + easyCostMicros;

      if (blendedMicros < afterDowngradeMicros) {
        routedSmallModel = smallCandidate.model;
        easyShareApplied = easyShareCandidate;
        hardRequests = proposedHardRequests;
        easyRequests = proposedEasyRequests;
        afterRoutingMicros = blendedMicros;
        routingReason = `Routed ${Math.round(easyShareCandidate * 100)}% easy ${TASK_TYPE_LABELS[line.taskType]} requests (${easyRequests.toLocaleString("en-US")}/mo) to ${routedSmallModel.displayName}.`;
      } else {
        routingReason = `Routing to ${smallCandidate.model.displayName} does not reduce cost below ${targetModel.displayName}.`;
      }
    }
  }

  const routingStep = createStep(
    "routing",
    afterDowngradeMicros,
    afterRoutingMicros,
    routingReason,
  );

  // Step 3: Prompt caching evaluated per bucket on each bucket's final model.
  const hardBucket: TrafficBucket = {
    model: targetModel,
    requests: hardRequests,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  };
  const hardCache = evaluateBucketCache(hardBucket);

  const easyBucket: TrafficBucket | null =
    routedSmallModel !== null && easyRequests > 0
      ? {
          model: routedSmallModel,
          requests: easyRequests,
          avgInputTokens: line.avgInputTokens,
          avgOutputTokens: line.avgOutputTokens,
          repeatedPrefixShare: line.repeatedPrefixShare,
          batchableShare: line.batchableShare,
        }
      : null;
  const easyCache = easyBucket !== null ? evaluateBucketCache(easyBucket) : null;

  if (
    hardCache.usedFallbackMinTokens ||
    (easyCache !== null && easyCache.usedFallbackMinTokens)
  ) {
    warnings.push(
      `Used conservative ${FALLBACK_MIN_CACHE_TOKENS}-token cache minimum fallback where provider docs do not publish a numeric threshold (TODO(verify)).`,
    );
  }

  const afterCachingMicros =
    hardCache.afterCacheMicros + (easyCache?.afterCacheMicros ?? 0);

  let cachingReason: string;
  if (afterCachingMicros < afterRoutingMicros) {
    const activeModels = [
      hardCache.cacheApplied ? targetModel.displayName : null,
      easyCache?.cacheApplied && routedSmallModel !== null
        ? routedSmallModel.displayName
        : null,
    ].filter((name): name is string => name !== null);
    cachingReason = `Applied prompt caching on ${Math.round(line.repeatedPrefixShare * 100)}% repeated prefix for ${activeModels.join(" and ")} (including write cost on cold/refreshed requests).`;
  } else {
    cachingReason = `Prompt caching inactive: ${hardCache.skipReason ?? "no net savings"}.`;
  }

  const cachingStep = createStep(
    "prompt_caching",
    afterRoutingMicros,
    afterCachingMicros,
    cachingReason,
  );

  // Step 4: Batch pricing evaluated per bucket on remaining post-cache spend.
  const hardBatchMicros = evaluateBucketBatchMicros(hardBucket, hardCache);
  const easyBatchMicros =
    easyBucket !== null && easyCache !== null
      ? evaluateBucketBatchMicros(easyBucket, easyCache)
      : 0;
  const afterBatchMicros = hardBatchMicros + easyBatchMicros;

  let batchReason: string;
  if (line.batchableShare <= 0) {
    batchReason = "Batch pricing skipped because batchableShare is 0.";
  } else if (afterBatchMicros < afterCachingMicros) {
    const pctBatch = Math.round(line.batchableShare * 100);
    batchReason = `Applied Batch API discounts to ${pctBatch}% batchable traffic on eligible models.`;
  } else {
    batchReason =
      "No Batch API discount is offered for the selected final model(s).";
  }

  const batchStep = createStep(
    "batch_pricing",
    afterCachingMicros,
    afterBatchMicros,
    batchReason,
  );

  // Step 5: Flat 20% committed capacity discount applied last to remaining spend.
  const afterCommittedMicros = includeCommitted
    ? Math.round(afterBatchMicros * (1 - COMMITTED_DISCOUNT))
    : afterBatchMicros;
  const committedReason = includeCommitted
    ? `Applied assumed ${Math.round(COMMITTED_DISCOUNT * 100)}% committed-capacity discount to remaining spend.`
    : "Committed-capacity discount disabled via engine options.";

  const committedStep = createStep(
    "committed_capacity",
    afterBatchMicros,
    afterCommittedMicros,
    committedReason,
  );

  const trace: LeverStep[] = [
    downgradeStep,
    routingStep,
    cachingStep,
    batchStep,
    committedStep,
  ];
  const totalSavingsMicros = baselineMicros - afterCommittedMicros;

  return {
    baselineMicros,
    baselineUsd: microsToUsd(baselineMicros),
    finalMicros: afterCommittedMicros,
    finalUsd: microsToUsd(afterCommittedMicros),
    totalSavingsMicros,
    totalSavingsUsd: microsToUsd(totalSavingsMicros),
    targetModelId: targetModel.id,
    routedSmallModelId: routedSmallModel?.id ?? null,
    easyShareApplied,
    trace,
    summaryReason: buildLineSummaryReason(
      line,
      targetModel,
      routedSmallModel,
      trace,
      baselineMicros,
      totalSavingsMicros,
    ),
    warnings,
  };
}

function emptyLeverTotals(): LeverTotals {
  return {
    model_downgrade: 0,
    routing: 0,
    prompt_caching: 0,
    batch_pricing: 0,
    committed_capacity: 0,
  };
}

function buildWorkloadSummaryReason(
  lineCount: number,
  monthlyBaselineMicros: number,
  monthlyTotalSavingsMicros: number,
  leverTotalsMicros: LeverTotals,
): string {
  if (monthlyTotalSavingsMicros <= 0) {
    return `Across ${lineCount} workload line${lineCount === 1 ? "" : "s"}, spend is already optimized at ${formatMicrosAsUsd(monthlyBaselineMicros)}/mo with $0.00/mo in additional savings.`;
  }

  const leverLabels: Record<LeverName, string> = {
    model_downgrade: "model downgrades",
    routing: "easy-request routing",
    prompt_caching: "prompt caching",
    batch_pricing: "batch pricing",
    committed_capacity: "committed capacity",
  };

  let topLever: LeverName = "model_downgrade";
  let topMicros = -1;
  for (const lever of LEVER_NAMES) {
    if (leverTotalsMicros[lever] > topMicros) {
      topMicros = leverTotalsMicros[lever];
      topLever = lever;
    }
  }

  const pct =
    monthlyBaselineMicros > 0
      ? ((monthlyTotalSavingsMicros / monthlyBaselineMicros) * 100).toFixed(1)
      : "0.0";

  return `Optimizing ${lineCount} workload line${lineCount === 1 ? "" : "s"} saves ${formatMicrosAsUsd(monthlyTotalSavingsMicros)}/mo (${pct}%, ${formatMicrosAsUsd(monthlyTotalSavingsMicros * MONTHS_PER_YEAR)}/yr), led by ${leverLabels[topLever]}.`;
}

/**
 * Analyzes an entire workload (one or more lines) and aggregates per-line
 * diagnostics, top 3 model options per line, exact lever contribution totals,
 * monthly/annual totals, efficiency verdict, and deterministic summary reasons.
 */
export function analyzeWorkload(
  lines: readonly WorkloadLine[],
  options: EngineOptions = {},
): WorkloadAnalysis {
  const leverTotalsMicros = emptyLeverTotals();
  let monthlyBaselineMicros = 0;
  let monthlyOptimizedMicros = 0;

  const lineAnalyses: LineAnalysis[] = lines.map((line) => {
    const applied = applyLevers(line, options);
    monthlyBaselineMicros += applied.baselineMicros;
    monthlyOptimizedMicros += applied.finalMicros;

    for (const step of applied.trace) {
      leverTotalsMicros[step.lever] += step.savingMicros;
    }

    const topOptions: ModelOption[] = candidateModels(line)
      .slice(0, 3)
      .map((candidate) => ({
        modelId: candidate.model.id,
        displayName: candidate.model.displayName,
        provider: candidate.model.provider,
        tier: candidate.tierPlacement.tier,
        tierLabel: QUALITY_TIER_LABELS[candidate.tierPlacement.tier],
        pricePerMonthUsd: candidate.monthlyCostUsd,
        pricePerMonthMicros: candidate.monthlyCostMicros,
        savingsVsCurrentUsd: candidate.savingsVsCurrentUsd,
        tradeOff: candidate.tradeOff,
      }));

    const annualSavingsMicros = applied.totalSavingsMicros * MONTHS_PER_YEAR;

    return {
      line,
      currentMonthlyUsd: applied.baselineUsd,
      currentMonthlyMicros: applied.baselineMicros,
      optimizedMonthlyUsd: applied.finalUsd,
      optimizedMonthlyMicros: applied.finalMicros,
      monthlySavingsUsd: applied.totalSavingsUsd,
      monthlySavingsMicros: applied.totalSavingsMicros,
      annualSavingsUsd: microsToUsd(annualSavingsMicros),
      annualSavingsMicros,
      efficiency: classifyEfficiency(applied.totalSavingsMicros),
      targetModelId: applied.targetModelId,
      routedSmallModelId: applied.routedSmallModelId,
      trace: applied.trace,
      topOptions,
      summaryReason: applied.summaryReason,
      warnings: applied.warnings,
    };
  });

  const monthlyTotalSavingsMicros =
    monthlyBaselineMicros - monthlyOptimizedMicros;

  const leverTotals: LeverTotals = {
    model_downgrade: microsToUsd(leverTotalsMicros.model_downgrade),
    routing: microsToUsd(leverTotalsMicros.routing),
    prompt_caching: microsToUsd(leverTotalsMicros.prompt_caching),
    batch_pricing: microsToUsd(leverTotalsMicros.batch_pricing),
    committed_capacity: microsToUsd(leverTotalsMicros.committed_capacity),
  };

  return {
    lines: lineAnalyses,
    leverTotals,
    leverTotalsMicros,
    monthlyBaselineUsd: microsToUsd(monthlyBaselineMicros),
    monthlyBaselineMicros,
    monthlyOptimizedUsd: microsToUsd(monthlyOptimizedMicros),
    monthlyOptimizedMicros,
    monthlyTotalSavingsUsd: microsToUsd(monthlyTotalSavingsMicros),
    monthlyTotalSavingsMicros,
    annualBaselineUsd: microsToUsd(monthlyBaselineMicros * MONTHS_PER_YEAR),
    annualOptimizedUsd: microsToUsd(monthlyOptimizedMicros * MONTHS_PER_YEAR),
    annualTotalSavingsUsd: microsToUsd(
      monthlyTotalSavingsMicros * MONTHS_PER_YEAR,
    ),
    efficiency: classifyEfficiency(monthlyTotalSavingsMicros),
    summaryReason: buildWorkloadSummaryReason(
      lines.length,
      monthlyBaselineMicros,
      monthlyTotalSavingsMicros,
      leverTotalsMicros,
    ),
  };
}

export { MICRO_DOLLARS_PER_USD };
