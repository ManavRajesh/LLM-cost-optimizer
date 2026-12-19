import {
  MODEL_LIST,
  PROVIDER_CACHING_SUMMARIES,
  PROVIDER_DISPLAY_NAMES,
} from "@/data/pricing";
import { PROVIDERS, type ModelPricing, type Provider } from "@/lib/types";

function formatUsd(amount: number): string {
  const trimmed = amount.toFixed(4).replace(/0+$/, "");
  const [whole, frac = ""] = trimmed.split(".");
  return `$${whole}.${frac.padEnd(2, "0")}`;
}

function formatModelLine(model: ModelPricing): string {
  return `- ${model.id}: input ${formatUsd(model.inputPerM)} / output ${formatUsd(model.outputPerM)} per 1M tokens — ${model.sourceUrl} — checked ${model.checkedAt}`;
}

/**
 * Generates PRICING_SOURCES.md directly from the typed pricing catalog so
 * source documentation cannot drift from /data/pricing.ts.
 */
export function generatePricingSourcesMarkdown(): string {
  const byProvider = new Map<Provider, ModelPricing[]>();
  for (const provider of PROVIDERS) {
    byProvider.set(provider, []);
  }
  for (const model of MODEL_LIST) {
    byProvider.get(model.provider)?.push(model);
  }

  const sections: string[] = [
    "# Pricing Sources",
    "",
    "<!-- Auto-generated from /data/pricing.ts via `npm run gen:pricing`. Do not edit manually. -->",
  ];

  for (const provider of PROVIDERS) {
    const models = byProvider.get(provider) ?? [];
    if (models.length === 0) {
      continue;
    }

    sections.push("");
    sections.push(`## ${PROVIDER_DISPLAY_NAMES[provider]}`);
    for (const model of models) {
      sections.push(formatModelLine(model));
    }
    sections.push(`- Caching: ${PROVIDER_CACHING_SUMMARIES[provider]}`);
  }

  sections.push("");
  return sections.join("\n");
}
