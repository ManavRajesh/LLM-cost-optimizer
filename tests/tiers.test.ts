import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MODEL_TIERS } from "@/data/tiers";
import { generateModelTiersMarkdown } from "@/lib/tiers-docs";
import {
  MODEL_IDS,
  ModelTierPlacementSchema,
  TASK_TYPES,
} from "@/lib/types";

describe("model quality tiers", () => {
  it("covers every TaskType x ModelId combination with a valid tier, basis, and sourceUrl", () => {
    expect(Object.keys(MODEL_TIERS).sort()).toEqual([...TASK_TYPES].sort());

    for (const task of TASK_TYPES) {
      const taskMap = MODEL_TIERS[task];
      expect(Object.keys(taskMap).sort()).toEqual([...MODEL_IDS].sort());

      for (const modelId of MODEL_IDS) {
        const placement = taskMap[modelId];
        const parsed = ModelTierPlacementSchema.safeParse(placement);
        expect(
          parsed.success,
          `Invalid tier placement for ${task} x ${modelId}`,
        ).toBe(true);
        expect(placement.sourceUrl.startsWith("https://")).toBe(true);
        expect(placement.rationale.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps MODEL_TIERS.md in sync with /data/tiers.ts", () => {
    const docPath = path.resolve(import.meta.dirname, "..", "MODEL_TIERS.md");
    const onDisk = fs.readFileSync(docPath, "utf8");
    expect(onDisk).toBe(generateModelTiersMarkdown());
  });
});
