import { MODEL_PRICING, PROVIDER_DISPLAY_NAMES } from "@/data/pricing";
import { MODEL_TIERS } from "@/data/tiers";
import {
  MODEL_IDS,
  QUALITY_TIER_LABELS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from "@/lib/types";

/**
 * Generates MODEL_TIERS.md directly from /data/tiers.ts so tier tables,
 * source links, and judgment notes stay in sync with code.
 */
export function generateModelTiersMarkdown(): string {
  const lines: string[] = [
    "# Model Quality Tiers",
    "",
    "<!-- Auto-generated from /data/tiers.ts via `npm run gen:tiers`. Do not edit manually. -->",
    "",
    "Tiers are scoped per task type: **Tier 1 (Frontier)**, **Tier 2 (Strong)**, and **Tier 3 (Good-enough / Small)**.",
    "",
    "Each placement records its `basis` (`benchmark` | `documentation` | `judgment`) and an official `sourceUrl` verified in this session.",
  ];

  const judgmentEntries: Array<{
    taskLabel: string;
    modelId: string;
    tierLabel: string;
    rationale: string;
    sourceUrl: string;
  }> = [];

  for (const task of TASK_TYPES) {
    const taskLabel = TASK_TYPE_LABELS[task];
    lines.push("");
    lines.push(`## ${taskLabel}`);
    lines.push("");
    lines.push("| Provider | Model | Tier | Basis | Rationale | Source |");
    lines.push("| :--- | :--- | :--- | :--- | :--- | :--- |");

    for (const modelId of MODEL_IDS) {
      const pricing = MODEL_PRICING[modelId];
      const placement = MODEL_TIERS[task][modelId];
      const providerLabel = PROVIDER_DISPLAY_NAMES[pricing.provider];
      const tierLabel = QUALITY_TIER_LABELS[placement.tier];

      lines.push(
        `| ${providerLabel} | \`${modelId}\` | ${tierLabel} | \`${placement.basis}\` | ${placement.rationale} | [source](${placement.sourceUrl}) |`,
      );

      if (placement.basis === "judgment") {
        judgmentEntries.push({
          taskLabel,
          modelId,
          tierLabel,
          rationale: placement.rationale,
          sourceUrl: placement.sourceUrl,
        });
      }
    }
  }

  lines.push("");
  lines.push("## Where I used judgment");
  lines.push("");
  lines.push(
    "- **Public leaderboard access pending (`TODO(verify)`):** External leaderboard domains (`lmarena.ai`, `livebench.ai`, `artificialanalysis.ai`, `swebench.com`, `gorilla.cs.berkeley.edu`) were not loaded because Chrome `execute_url` permission prompts timed out after 60s. Rather than inventing benchmark URLs or scores, placements verified from official provider model/selection pages use `basis: 'documentation'`, and cross-provider comparisons or tasks without standard leaderboards use `basis: 'judgment'`.",
  );
  lines.push(
    "- **Tasks without universal cross-provider benchmarks:** `Classification / Extraction`, `Summarisation`, and `RAG / Q&A` have no single canonical cross-provider leaderboard covering all 18 current models, so all placements for those three tasks are marked `judgment` based on documented context windows, pricing/tier positioning, and capability notes.",
  );
  lines.push(
    "- **Mid-tier uplift on structured tasks:** `gpt-6.2-sol`, `claude-sonnet-5-5`, and `gemini-4-hydrogen` (plus large flagships `mistral-large-4-0`, `deepseek-v4-pro`, and `Muse-Spark-Open-816B-A42B`) are placed in Tier 1 for `Classification / Extraction` because strong mid-tier and flagship models reach practical accuracy parity on bounded schema/classification tasks, while `$0.10–$0.35` models (except 3B `ministral-3-3b-25-12`) are placed in Tier 2.",
  );
  lines.push(
    "- **Non-US / open-weight tier positioning (`Mistral`, `DeepSeek`, `Together AI`):** `mistral-large-4-0`, `deepseek-v4-pro` (for chat/summarisation/RAG/agentic), and `meta-models/Muse-Spark-Open-816B-A42B` are placed Tier 2 pending verified LMArena, SWE-bench, and BFCL parity checks (`deepseek-v4-pro` is placed Tier 1 for `Code Generation` as DeepSeek's flagship coding/reasoning model, marked `TODO(verify)`).",
  );
  lines.push("");
  lines.push("### Judgment Placements Summary");
  lines.push("");
  lines.push(
    `Total \`judgment\` placements: ${judgmentEntries.length} across ${TASK_TYPES.length} task types:`,
  );
  lines.push("");
  for (const entry of judgmentEntries) {
    lines.push(
      `- **${entry.taskLabel}** — \`${entry.modelId}\` (${entry.tierLabel}): ${entry.rationale} ([source](${entry.sourceUrl}))`,
    );
  }

  lines.push("");
  return lines.join("\n");
}
