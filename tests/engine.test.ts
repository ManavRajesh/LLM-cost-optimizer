import { describe, expect, it } from "vitest";
import {
  COMMITTED_DISCOUNT,
  LEVER_NAMES,
  analyzeWorkload,
  applyLevers,
  candidateModels,
  classifyEfficiency,
  currentCost,
  currentCostMicros,
} from "@/lib/engine";
import type { WorkloadLine } from "@/lib/types";

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: "openai",
    model: "gpt-6.3-astra",
    requestsPerMonth: 100_000,
    avgInputTokens: 4_000,
    avgOutputTokens: 1_000,
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0.5,
    batchableShare: 0.4,
    ...overrides,
  };
}

describe("cost engine", () => {
  it("computes standard and long-context baseline costs in micro-dollars", () => {
    const standardLine = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 1_000,
      avgInputTokens: 10_000,
      avgOutputTokens: 2_000,
    });
    // 1000 * (10,000 * $8 + 2,000 * $40) / 1M = $160.00
    expect(currentCost(standardLine)).toBe(160);
    expect(currentCostMicros(standardLine)).toBe(160_000_000);

    const openAiLongLine = makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: 100,
      avgInputTokens: 300_000, // >272K triggers $16 in / $60 out
      avgOutputTokens: 1_000,
    });
    // 100 * (300,000 * 16 + 1,000 * 60) = 486,000,000 micros = $486.00
    expect(currentCost(openAiLongLine)).toBe(486);

    const haikuLongLine = makeLine({
      provider: "anthropic",
      model: "claude-haiku-5-5",
      requestsPerMonth: 1_000,
      avgInputTokens: 120_000, // >100K triggers 5x: $0.50 in / $2.50 out
      avgOutputTokens: 2_000,
    });
    // 1000 * (120,000 * 0.50 + 2,000 * 2.50) = 65,000,000 micros = $65.00
    expect(currentCost(haikuLongLine)).toBe(65);
  });

  it("filters candidateModels by quality tier and context window and sorts cheapest first", () => {
    const frontierLine = makeLine({
      taskType: "chat",
      qualityRequirement: "must stay frontier",
      avgInputTokens: 4_000,
    });
    const frontierCandidates = candidateModels(frontierLine);
    expect(frontierCandidates.length).toBeGreaterThan(0);
    expect(frontierCandidates.every((c) => c.tierPlacement.tier === 1)).toBe(
      true,
    );
    for (let i = 1; i < frontierCandidates.length; i++) {
      expect(frontierCandidates[i].monthlyCostMicros).toBeGreaterThanOrEqual(
        frontierCandidates[i - 1].monthlyCostMicros,
      );
    }

    const longInputLine = makeLine({
      taskType: "rag_qa",
      qualityRequirement: "cheapest that works",
      avgInputTokens: 300_000,
    });
    const longCandidates = candidateModels(longInputLine);
    const candidateIds = longCandidates.map((c) => c.model.id);
    // 256K Mistral Small/Ministral and 131K Muse Glimmer cannot fit 300K input tokens.
    expect(candidateIds).not.toContain("mistral-small-4-0-26-03");
    expect(candidateIds).not.toContain("ministral-3-3b-25-12");
    expect(candidateIds).not.toContain("meta-models/Muse-Glimmer-30B");
  });

  it("enforces exact sequential lever sum equality and strict frontier routing rules", () => {
    const line = makeLine();
    const result = applyLevers(line);

    const stepSumMicros = result.trace.reduce(
      (sum, step) => sum + step.savingMicros,
      0,
    );
    expect(stepSumMicros).toBe(result.totalSavingsMicros);
    expect(result.baselineMicros - result.finalMicros).toBe(
      result.totalSavingsMicros,
    );
    for (const step of result.trace) {
      expect(step.beforeMicros - step.afterMicros).toBe(step.savingMicros);
      expect(step.savingMicros).toBeGreaterThanOrEqual(0);
    }

    const frontierStrict = applyLevers(
      makeLine({ qualityRequirement: "must stay frontier" }),
    );
    const strictRoutingStep = frontierStrict.trace.find(
      (s) => s.lever === "routing",
    );
    expect(strictRoutingStep?.savingMicros).toBe(0);
    expect(frontierStrict.routedSmallModelId).toBeNull();

    const frontierHybrid = applyLevers(
      makeLine({ qualityRequirement: "must stay frontier" }),
      { allowHybridRoutingOnFrontier: true },
    );
    const hybridRoutingStep = frontierHybrid.trace.find(
      (s) => s.lever === "routing",
    );
    expect(hybridRoutingStep?.savingMicros).toBeGreaterThan(0);
    expect(frontierHybrid.routedSmallModelId).not.toBeNull();
  });

  it("handles edge cases: min cache tokens, zero prefix share, single request, and cheapest model", () => {
    const zeroPrefix = applyLevers(makeLine({ repeatedPrefixShare: 0 }));
    expect(
      zeroPrefix.trace.find((s) => s.lever === "prompt_caching")?.savingMicros,
    ).toBe(0);

    const belowMinPrefix = applyLevers(
      makeLine({
        model: "gpt-6-luna",
        qualityRequirement: "cheapest that works",
        avgInputTokens: 1_000,
        repeatedPrefixShare: 0.5, // 500 tokens < 1,024 OpenAI min (and Ministral 3B has cache: null)
      }),
    );
    expect(
      belowMinPrefix.trace.find((s) => s.lever === "prompt_caching")
        ?.savingMicros,
    ).toBe(0);

    const singleRequest = applyLevers(
      makeLine({
        model: "claude-opus-5-5",
        qualityRequirement: "must stay frontier",
        requestsPerMonth: 1,
        avgInputTokens: 10_000,
        repeatedPrefixShare: 0.8,
      }),
    );
    // 1 request pays 100% cache write cost, so caching must not produce fake savings.
    expect(
      singleRequest.trace.find((s) => s.lever === "prompt_caching")
        ?.savingMicros,
    ).toBe(0);

    const alreadyCheapest = applyLevers(
      makeLine({
        provider: "mistral",
        model: "ministral-3-3b-25-12",
        taskType: "chat",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        batchableShare: 0,
      }),
      { includeCommittedCapacity: false },
    );
    expect(alreadyCheapest.totalSavingsMicros).toBe(0);
    expect(classifyEfficiency(alreadyCheapest.totalSavingsMicros)).toBe(
      "already-efficient",
    );

    const underTieredFrontier = applyLevers(
      makeLine({
        provider: "openai",
        model: "gpt-6-luna",
        taskType: "chat",
        qualityRequirement: "must stay frontier",
      }),
    );
    expect(
      underTieredFrontier.trace.find((s) => s.lever === "model_downgrade")
        ?.savingMicros,
    ).toBe(0);
    expect(
      underTieredFrontier.warnings.some((w) => w.includes("requires upgrading")),
    ).toBe(true);
  });

  it("respects providers with no batch discount and aggregates workload totals cleanly", () => {
    const deepseekLine = makeLine({
      provider: "deepseek",
      model: "deepseek-v4-pro",
      taskType: "code_generation",
      qualityRequirement: "must stay frontier",
      avgInputTokens: 10_000,
      repeatedPrefixShare: 0.5,
      batchableShare: 1,
    });
    // DeepSeek V4 Pro is the cheapest Tier 1 for code_generation and has no Batch API.
    const deepseekResult = applyLevers(deepseekLine);
    expect(deepseekResult.targetModelId).toBe("deepseek-v4-pro");
    expect(
      deepseekResult.trace.find((s) => s.lever === "batch_pricing")
        ?.savingMicros,
    ).toBe(0);

    const workload = analyzeWorkload([
      makeLine(),
      makeLine({
        provider: "anthropic",
        model: "claude-fable-5-2",
        taskType: "code_generation",
        qualityRequirement: "must stay frontier",
        requestsPerMonth: 5_000,
        avgInputTokens: 20_000,
        avgOutputTokens: 3_000,
      }),
    ]);

    const summedLeverMicros = LEVER_NAMES.reduce(
      (sum, lever) => sum + workload.leverTotalsMicros[lever],
      0,
    );
    expect(summedLeverMicros).toBe(workload.monthlyTotalSavingsMicros);
    expect(workload.annualTotalSavingsUsd).toBe(
      (workload.monthlyTotalSavingsMicros * 12) / 1_000_000,
    );
    expect(workload.lines).toHaveLength(2);
    for (const lineResult of workload.lines) {
      expect(lineResult.topOptions.length).toBeGreaterThan(0);
      expect(lineResult.topOptions.length).toBeLessThanOrEqual(3);
      expect(lineResult.summaryReason.length).toBeGreaterThan(10);
    }
    expect(workload.efficiency).toBe("large");
    expect(COMMITTED_DISCOUNT).toBe(0.2);
  });

  it("classifies all efficiency verdicts across threshold boundaries", () => {
    expect(classifyEfficiency(0)).toBe("already-efficient");
    expect(classifyEfficiency(10_000_000)).toBe("small"); // $10
    expect(classifyEfficiency(50_000_000)).toBe("moderate"); // $50
    expect(classifyEfficiency(1_000_000_000)).toBe("moderate"); // $1000
    expect(classifyEfficiency(1_000_000_001)).toBe("large"); // >$1000
  });
});
