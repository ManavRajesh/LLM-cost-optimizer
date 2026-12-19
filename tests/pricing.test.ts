import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MODEL_LIST, MODEL_PRICING } from "@/data/pricing";
import { generatePricingSourcesMarkdown } from "@/lib/pricing-docs";
import { MODEL_IDS, ModelPricingSchema } from "@/lib/types";

describe("pricing catalog", () => {
  it("contains every declared ModelId keyed by its id", () => {
    expect(Object.keys(MODEL_PRICING).sort()).toEqual([...MODEL_IDS].sort());
    for (const [key, model] of Object.entries(MODEL_PRICING)) {
      expect(model.id).toBe(key);
    }
  });

  it("validates every model against ModelPricingSchema with positive prices, sourceUrl, and checkedAt", () => {
    for (const model of MODEL_LIST) {
      const parsed = ModelPricingSchema.safeParse(model);
      expect(parsed.success, `Schema failed for ${model.id}`).toBe(true);

      expect(model.sourceUrl.startsWith("https://")).toBe(true);
      expect(model.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(model.inputPerM).toBeGreaterThan(0);
      expect(model.outputPerM).toBeGreaterThan(0);
      expect(model.contextWindow).toBeGreaterThan(0);

      if (model.cache !== null) {
        expect(model.cache.writePerM).toBeGreaterThan(0);
        expect(model.cache.readPerM).toBeGreaterThan(0);
        expect(model.cache.readPerM).toBeLessThan(model.inputPerM);
        if (model.cache.minTokens !== null) {
          expect(model.cache.minTokens).toBeGreaterThan(0);
        }
      }

      if (model.longContextTier !== undefined) {
        expect(model.longContextTier.inputPerM).toBeGreaterThan(0);
        expect(model.longContextTier.outputPerM).toBeGreaterThan(0);
      }
    }
  });

  it("keeps PRICING_SOURCES.md in sync with /data/pricing.ts", () => {
    const docPath = path.resolve(import.meta.dirname, "..", "PRICING_SOURCES.md");
    const onDisk = fs.readFileSync(docPath, "utf8");
    expect(onDisk).toBe(generatePricingSourcesMarkdown());
  });
});
