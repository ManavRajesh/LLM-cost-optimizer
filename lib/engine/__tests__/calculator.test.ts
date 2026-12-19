import { describe, expect, it } from "vitest";
import {
  COMMITTED_DISCOUNT,
  LEVER_NAMES,
  analyzeWorkload,
  applyLevers,
  candidateModels,
  currentCost,
  currentCostMicros,
} from "@/lib/engine";
import type { WorkloadLine } from "@/lib/types";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: "openai",
    model: "gpt-6.3-astra",
    requestsPerMonth: 1_000,
    avgInputTokens: 10_000,
    avgOutputTokens: 2_000,
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0,
    batchableShare: 0,
    ...overrides,
  };
}

describe("cost engine hand-computed specifications", () => {
  it("1. computes current monthly cost for a known line", () => {
    const line = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "code_generation",
      qualityRequirement: "must stay frontier",
    });

    // gpt-6.3-astra (<=272K): input $8.00/1M, output $40.00/1M
    // Input:  50,000 * 2,000 = 100,000,000 tokens -> 100 * $8.00  = $800.00  (800,000,000 micros)
    // Output: 50,000 *   500 =  25,000,000 tokens ->  25 * $40.00 = $1,000.00 (1,000,000,000 micros)
    // Total = $1,800.00 (1,800,000,000 micros)
    expect(currentCostMicros(line)).toBe(1_800_000_000);
    expect(currentCost(line)).toBe(1_800);
  });

  it("2. downgrade picks the cheapest model meeting the tier for the task and requirement", () => {
    const line = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 1_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 2_000,
      taskType: "code_generation",
      qualityRequirement: "good enough is fine", // Tier <= 2
    });

    // Tier <= 2 for code_generation:
    // mistral-large-4-0 (Tier 2): $0.70 in / $2.10 out
    //   1,000 * (10,000 * 0.70 + 2,000 * 2.10) = 1,000 * 11,200 = 11,200,000 micros ($11.20)
    // Next cheapest is Muse-Spark-Open (Tier 2): $1.25 / $4.25 -> $21.00
    // DeepSeek-V4-Pro (Tier 1): $1.32 / $3.96 -> $21.12
    const candidates = candidateModels(line);
    expect(candidates[0]?.model.id).toBe("mistral-large-4-0");
    expect(candidates[0]?.monthlyCostMicros).toBe(11_200_000);

    const applied = applyLevers(line);
    expect(applied.targetModelId).toBe("mistral-large-4-0");
    // Baseline on gpt-6.3-astra: 1,000 * (10,000 * 8 + 2,000 * 40) = 160,000,000 micros ($160.00)
    // Downgrade saving: 160,000,000 - 11,200,000 = 148,800,000 micros ($148.80)
    expect(applied.trace[0]?.lever).toBe("model_downgrade");
    expect(applied.trace[0]?.beforeMicros).toBe(160_000_000);
    expect(applied.trace[0]?.afterMicros).toBe(11_200_000);
    expect(applied.trace[0]?.savingMicros).toBe(148_800_000);
  });

  it("3. 'must stay frontier' never recommends a lower-tier model", () => {
    const frontierChat = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      taskType: "chat",
      qualityRequirement: "must stay frontier",
    });

    const candidates = candidateModels(frontierChat);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((c) => c.tierPlacement.tier === 1)).toBe(true);
    // Cheapest Tier 1 for chat is gemini-4-neon ($3.00 / $15.00)
    expect(candidates[0]?.model.id).toBe("gemini-4-neon");

    const applied = applyLevers(frontierChat);
    expect(applied.targetModelId).toBe("gemini-4-neon");
    expect(applied.routedSmallModelId).toBeNull();
    expect(applied.trace.find((s) => s.lever === "routing")?.savingMicros).toBe(
      0,
    );

    const analysis = analyzeWorkload([frontierChat]);
    expect(analysis.lines[0]?.topOptions.every((o) => o.tier === 1)).toBe(true);
  });

  it("4. caching uses each provider's cache read/write prices and respects minimum-token thresholds", () => {
    // Google Gemini 4 Neon: minTokens = 4,096, write = $3.00 (1x), read = $0.15
    const belowGoogleMin = applyLevers(
      makeLine({
        provider: "google",
        model: "gemini-4-neon",
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        requestsPerMonth: 1_000,
        avgInputTokens: 8_000,
        avgOutputTokens: 1_000,
        repeatedPrefixShare: 0.5, // 4,000 < 4,096 minTokens
      }),
    );
    expect(
      belowGoogleMin.trace.find((s) => s.lever === "prompt_caching")
        ?.savingMicros,
    ).toBe(0);

    const aboveGoogleMin = applyLevers(
      makeLine({
        provider: "google",
        model: "gemini-4-neon",
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        requestsPerMonth: 1_000,
        avgInputTokens: 10_000,
        avgOutputTokens: 1_000,
        repeatedPrefixShare: 0.5, // 5,000 >= 4,096 minTokens
      }),
    );
    // Before cache: 1,000 * (10,000 * 3.00 + 1,000 * 15.00) = 45,000,000 micros ($45.00)
    // writeFraction = max(0.10, 1/1000) = 0.10; readFraction = 0.90
    // uncached: 1,000 * 5,000 * 3.00        = 15,000,000
    // write:    1,000 * 5,000 * 0.10 * 3.00 =  1,500,000
    // read:     1,000 * 5,000 * 0.90 * 0.15 =    675,000
    // output:   1,000 * 1,000 * 15.00       = 15,000,000
    // After cache = 32,175,000 micros ($32.175); saving = 12,825,000 micros ($12.825)
    const googleCacheStep = aboveGoogleMin.trace.find(
      (s) => s.lever === "prompt_caching",
    );
    expect(googleCacheStep?.beforeMicros).toBe(45_000_000);
    expect(googleCacheStep?.afterMicros).toBe(32_175_000);
    expect(googleCacheStep?.savingMicros).toBe(12_825_000);

    // Anthropic Claude Haiku 5.5: minTokens = 512, write = $0.125 (1.25x), read = $0.01
    // With avgOutputTokens = 0 on classification_extraction ('cheapest that works'),
    // Haiku ties at $0.10/1M input with Luna/Ministral and wins tie-breaker (Tier 2, id 'c...' < 'g...').
    const aboveAnthropicMin = applyLevers(
      makeLine({
        provider: "anthropic",
        model: "claude-haiku-5-5",
        taskType: "classification_extraction",
        qualityRequirement: "cheapest that works",
        requestsPerMonth: 1_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 0,
        repeatedPrefixShare: 0.6, // 600 >= 512 minTokens
      }),
    );
    // Before cache: 1,000 * 1,000 * 0.10 = 100,000 micros ($0.10)
    // uncached: 1,000 * 400 * 0.10        = 40,000
    // write:    1,000 * 600 * 0.10 * 0.125 =  7,500
    // read:     1,000 * 600 * 0.90 * 0.01  =  5,400
    // After cache = 52,900 micros; saving = 47,100 micros ($0.0471)
    const haikuCacheStep = aboveAnthropicMin.trace.find(
      (s) => s.lever === "prompt_caching",
    );
    expect(aboveAnthropicMin.targetModelId).toBe("claude-haiku-5-5");
    expect(haikuCacheStep?.beforeMicros).toBe(100_000);
    expect(haikuCacheStep?.afterMicros).toBe(52_900);
    expect(haikuCacheStep?.savingMicros).toBe(47_100);
  });

  it("5. batch applies only to the batchable share", () => {
    const line = makeLine({
      provider: "google",
      model: "gemini-4-neon",
      taskType: "chat",
      qualityRequirement: "must stay frontier",
      requestsPerMonth: 1_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      repeatedPrefixShare: 0,
      batchableShare: 0.4,
    });

    // Standard cost: 1,000 * (1,000 * 3.00 + 1,000 * 15.00) = 18,000,000 micros ($18.00)
    // Batch discount = 50% applied to 40% batchable share:
    //   0.60 * 18,000,000 + 0.40 * (18,000,000 * 0.50) = 10,800,000 + 3,600,000 = 14,400,000 micros ($14.40)
    // Batch saving = 3,600,000 micros ($3.60)
    const applied = applyLevers(line);
    const batchStep = applied.trace.find((s) => s.lever === "batch_pricing");
    expect(batchStep?.beforeMicros).toBe(18_000_000);
    expect(batchStep?.afterMicros).toBe(14_400_000);
    expect(batchStep?.savingMicros).toBe(3_600_000);
  });

  it("6. avoids double counting: caching uses final post-downgrade/routing model rates and levers sum to total", () => {
    const line = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 10_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 2_000,
      taskType: "code_generation",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.5,
    });

    // Baseline (gpt-6.3-astra, $8/$40):
    //   C0 = 10,000 * (10,000 * 8 + 2,000 * 40) = 1,600,000,000 micros ($1,600.00)
    // 1. Downgrade -> mistral-large-4-0 ($0.70/$2.10):
    //   C1 = 10,000 * (10,000 * 0.70 + 2,000 * 2.10) = 112,000,000 micros ($112.00)
    //   downgrade saving = 1,488,000,000 micros
    // 2. Routing (25% easy -> ministral-3-3b-25-12 at $0.10/$0.10; 75% on mistral-large-4-0):
    //   hard (7,500 req): 7,500 * 11,200 = 84,000,000 micros
    //   easy (2,500 req): 2,500 * (10,000 * 0.10 + 2,000 * 0.10) = 3,000,000 micros
    //   C2 = 87,000,000 micros ($87.00); routing saving = 25,000,000 micros
    // 3. Caching (ONLY hard bucket mistral-large-4-0 at $0.70 write / $0.07 read; ministral has cache: null):
    //   hard uncached: 7,500 * 5,000 * 0.70        = 26,250,000
    //   hard write:    7,500 * 5,000 * 0.10 * 0.70 =  2,625,000
    //   hard read:     7,500 * 5,000 * 0.90 * 0.07 =  2,362,500
    //   hard output:   7,500 * 2,000 * 2.10        = 31,500,000
    //   hard after cache = 62,737,500 + easy 3,000,000 => C3 = 65,737,500 micros
    //   caching saving = 87,000,000 - 65,737,500 = 21,262,500 micros
    // 4. Batch (50% discount on 50% batchable share => 0.75x on both buckets):
    //   C4 = 65,737,500 * 0.75 = 49,303,125 micros; batch saving = 16,434,375 micros
    // 5. Committed (20% off C4):
    //   C5 = 49,303,125 * 0.80 = 39,442,500 micros; committed saving = 9,860,625 micros
    // Total savings = 1,600,000,000 - 39,442,500 = 1,560,557,500 micros
    const applied = applyLevers(line);
    expect(applied.baselineMicros).toBe(1_600_000_000);
    expect(applied.trace.map((s) => s.savingMicros)).toEqual([
      1_488_000_000,
      25_000_000,
      21_262_500,
      16_434_375,
      9_860_625,
    ]);
    expect(applied.finalMicros).toBe(39_442_500);
    expect(applied.totalSavingsMicros).toBe(1_560_557_500);

    // Caching savings on mistral-large-4-0 ($21.2625) are bounded by the downgraded/routed spend,
    // never calculated on gpt-6.3-astra's $8.00 input rate.
    const floorCostMicros = applied.finalMicros;
    expect(applied.totalSavingsMicros).toBeLessThanOrEqual(
      applied.baselineMicros - floorCostMicros,
    );
    const sumSavingMicros = applied.trace.reduce(
      (sum, step) => sum + step.savingMicros,
      0,
    );
    expect(sumSavingMicros).toBe(applied.totalSavingsMicros);
  });

  it("7. already-efficient line returns zero savings and the 'already-efficient' verdict", () => {
    const line = makeLine({
      provider: "mistral",
      model: "ministral-3-3b-25-12",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: 0,
      batchableShare: 0,
    });

    // Baseline: 10,000 * (1,000 * 0.10 + 500 * 0.10) = 1,500,000 micros ($1.50)
    // On cheapest Tier 3 model with no caching, no batch, and pay-as-you-go (no committed discount):
    const analysis = analyzeWorkload([line], {
      includeCommittedCapacity: false,
    });
    expect(analysis.monthlyBaselineMicros).toBe(1_500_000);
    expect(analysis.monthlyOptimizedMicros).toBe(1_500_000);
    expect(analysis.monthlyTotalSavingsMicros).toBe(0);
    expect(analysis.efficiency).toBe("already-efficient");
    expect(analysis.lines[0]?.efficiency).toBe("already-efficient");
    expect(
      analysis.lines[0]?.trace.every((step) => step.savingMicros === 0),
    ).toBe(true);
  });

  it("8. committed discount is applied last and equals exactly 20% of post-batch spend", () => {
    const line = makeLine({
      provider: "google",
      model: "gemini-4-neon",
      taskType: "chat",
      qualityRequirement: "must stay frontier",
      requestsPerMonth: 1_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      repeatedPrefixShare: 0,
      batchableShare: 0.4,
    });

    // From Test 5: C4 (after batch) = 14,400,000 micros ($14.40)
    // C5 = 14,400,000 * (1 - 0.20) = 11,520,000 micros ($11.52)
    // Committed saving = 14,400,000 - 11,520,000 = 2,880,000 micros ($2.88)
    const applied = applyLevers(line);
    const lastStep = applied.trace[applied.trace.length - 1];
    expect(COMMITTED_DISCOUNT).toBe(0.2);
    expect(lastStep?.lever).toBe("committed_capacity");
    expect(lastStep?.beforeMicros).toBe(14_400_000);
    expect(lastStep?.afterMicros).toBe(11_520_000);
    expect(lastStep?.savingMicros).toBe(2_880_000);
    expect(lastStep?.savingMicros).toBe(lastStep!.beforeMicros * 0.2);
  });

  it("9. multi-line workload totals equal the exact sum of the individual lines", () => {
    const lineA = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 2_000,
      avgOutputTokens: 500,
      taskType: "code_generation",
      qualityRequirement: "must stay frontier",
    });
    const lineB = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 10_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 2_000,
      taskType: "code_generation",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.5,
      batchableShare: 0.5,
    });

    // Line A:
    //   C0 = 1,800,000,000 micros ($1,800.00)
    //   1. Downgrade -> deepseek-v4-pro ($1.32/$3.96):
    //      50,000 * (2,000 * 1.32 + 500 * 3.96) = 50,000 * 4,620 = 231,000,000 micros ($231.00)
    //   2. Routing: 0 (must stay frontier) -> C2 = 231,000,000
    //   3. Caching: 0 (repeatedPrefixShare = 0) -> C3 = 231,000,000
    //   4. Batch: 0 (batchableShare = 0) -> C4 = 231,000,000
    //   5. Committed (20%): C5 = 231,000,000 * 0.80 = 184,800,000 micros ($184.80)
    //   Line A savings = 1,800,000,000 - 184,800,000 = 1,615,200,000 micros
    // Line B (from Test 6):
    //   C0 = 1,600,000,000 micros, C5 = 39,442,500 micros, savings = 1,560,557,500 micros
    // Combined:
    //   Baseline = 3,400,000,000 micros ($3,400.00/mo, $40,800.00/yr)
    //   Optimized =   224,242,500 micros ($224.2425/mo, $2,690.91/yr)
    //   Savings   = 3,175,757,500 micros ($3,175.7575/mo, $38,109.09/yr)
    const workload = analyzeWorkload([lineA, lineB]);

    expect(workload.monthlyBaselineMicros).toBe(3_400_000_000);
    expect(workload.monthlyOptimizedMicros).toBe(224_242_500);
    expect(workload.monthlyTotalSavingsMicros).toBe(3_175_757_500);

    expect(workload.monthlyBaselineUsd).toBe(3_400);
    expect(workload.monthlyOptimizedUsd).toBe(224.2425);
    expect(workload.monthlyTotalSavingsUsd).toBe(3_175.7575);

    expect(workload.annualBaselineUsd).toBe(40_800);
    expect(workload.annualOptimizedUsd).toBe(2_690.91);
    expect(workload.annualTotalSavingsUsd).toBe(38_109.09);

    const lineSumBaseline = workload.lines.reduce(
      (sum, l) => sum + l.currentMonthlyMicros,
      0,
    );
    const lineSumOptimized = workload.lines.reduce(
      (sum, l) => sum + l.optimizedMonthlyMicros,
      0,
    );
    const lineSumSavings = workload.lines.reduce(
      (sum, l) => sum + l.monthlySavingsMicros,
      0,
    );
    expect(workload.monthlyBaselineMicros).toBe(lineSumBaseline);
    expect(workload.monthlyOptimizedMicros).toBe(lineSumOptimized);
    expect(workload.monthlyTotalSavingsMicros).toBe(lineSumSavings);

    for (const lever of LEVER_NAMES) {
      const perLeverSum = workload.lines.reduce(
        (sum, l) =>
          sum + (l.trace.find((s) => s.lever === lever)?.savingMicros ?? 0),
        0,
      );
      expect(workload.leverTotalsMicros[lever]).toBe(perLeverSum);
    }

    const totalFromLevers = LEVER_NAMES.reduce(
      (sum, lever) => sum + workload.leverTotalsMicros[lever],
      0,
    );
    expect(totalFromLevers).toBe(workload.monthlyTotalSavingsMicros);
  });
});
