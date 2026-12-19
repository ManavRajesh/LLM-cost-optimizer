import { describe, expect, it } from "vitest";
import { analyzeWorkload } from "@/lib/engine";
import {
  MAX_WORKLOAD_LINES,
  WORKLOAD_STORAGE_VERSION,
  createDefaultLine,
  createExampleWorkload,
  getModelsForProvider,
  parseStoredWorkload,
  serializeStoredWorkload,
  validateWorkloadDraft,
} from "@/lib/workload-form";

describe("workload form helpers and persistence", () => {
  it("returns provider-specific models from /data/pricing.ts", () => {
    const openaiModels = getModelsForProvider("openai");
    expect(openaiModels.map((m) => m.id)).toEqual([
      "gpt-6.3-astra",
      "gpt-6.2-sol",
      "gpt-6-luna",
    ]);

    const deepseekModels = getModelsForProvider("deepseek");
    expect(deepseekModels.map((m) => m.id)).toEqual([
      "deepseek-v4-pro",
      "deepseek-flash",
    ]);
  });

  it("validates defaults and example workload cleanly and runs through engine", () => {
    const defaultValidation = validateWorkloadDraft([createDefaultLine("d1")]);
    expect(defaultValidation.success).toBe(true);
    expect(defaultValidation.data).toHaveLength(1);

    const example = createExampleWorkload();
    const exampleValidation = validateWorkloadDraft(example);
    expect(exampleValidation.success).toBe(true);
    expect(exampleValidation.data).toHaveLength(3);

    const analysis = analyzeWorkload(exampleValidation.data);
    expect(analysis.monthlyTotalSavingsMicros).toBeGreaterThan(0);
  });

  it("surfaces field-level Zod errors and enforces MAX_WORKLOAD_LINES", () => {
    const badLine = {
      ...createDefaultLine("bad-1"),
      provider: "anthropic" as const,
      model: "gpt-6.3-astra" as const, // mismatched provider
      requestsPerMonth: "0",
      avgInputTokens: "9999999",
      avgOutputTokens: "-5",
    };

    const res = validateWorkloadDraft([badLine]);
    expect(res.success).toBe(false);
    expect(res.formError).not.toBeNull();
    expect(res.lineErrors["bad-1"]?.model).toBeDefined();
    expect(res.lineErrors["bad-1"]?.requestsPerMonth).toBeDefined();
    expect(res.lineErrors["bad-1"]?.avgInputTokens).toBeDefined();
    expect(res.lineErrors["bad-1"]?.avgOutputTokens).toBeDefined();

    const tooMany = Array.from({ length: MAX_WORKLOAD_LINES + 1 }, (_, i) =>
      createDefaultLine(`line-${i}`),
    );
    const limitRes = validateWorkloadDraft(tooMany);
    expect(limitRes.success).toBe(false);
    expect(limitRes.formError).toContain(`${MAX_WORKLOAD_LINES}`);
  });

  it("round-trips valid localStorage payloads and resets gracefully on corrupt data", () => {
    const example = createExampleWorkload();
    const raw = serializeStoredWorkload(example);
    const parsed = parseStoredWorkload(raw);
    expect(parsed).toEqual(example);

    expect(parseStoredWorkload(null)).toBeNull();
    expect(parseStoredWorkload("{not valid json")).toBeNull();
    expect(
      parseStoredWorkload(
        JSON.stringify({ version: WORKLOAD_STORAGE_VERSION + 1, lines: example }),
      ),
    ).toBeNull();
    expect(
      parseStoredWorkload(
        JSON.stringify({ version: WORKLOAD_STORAGE_VERSION, lines: [] }),
      ),
    ).toBeNull();
    expect(
      parseStoredWorkload(
        JSON.stringify({
          version: WORKLOAD_STORAGE_VERSION,
          lines: [
            {
              ...createDefaultLine("corrupt"),
              provider: "openai",
              model: "claude-opus-5-5",
            },
          ],
        }),
      ),
    ).toBeNull();
  });
});
