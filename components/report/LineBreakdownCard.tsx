import { MODEL_PRICING, PROVIDER_DISPLAY_NAMES } from "@/data/pricing";
import { formatMicrosAsUsd, usdToMicros } from "@/lib/engine";
import type { PublicReport } from "@/lib/reports/service";
import { TASK_TYPE_LABELS } from "@/lib/types";

type PublicLine = PublicReport["lines"][number];

interface LineBreakdownCardProps {
  line: PublicLine;
  index: number;
}

function formatUsd(usd: number): string {
  return formatMicrosAsUsd(usdToMicros(usd));
}

function buildRecommendedChange(line: PublicLine): string {
  const targetName = MODEL_PRICING[line.targetModelId].displayName;
  const parts: string[] = [];

  if (line.targetModelId !== line.model) {
    parts.push(`Switch to ${targetName}`);
  } else {
    parts.push(`Keep ${targetName}`);
  }

  if (line.routedSmallModelId !== null) {
    parts.push(
      `route easy slice to ${MODEL_PRICING[line.routedSmallModelId].displayName}`,
    );
  }

  const activeLevers = line.trace
    .filter(
      (step) =>
        step.saving > 0 &&
        step.lever !== "model_downgrade" &&
        step.lever !== "routing",
    )
    .map((step) => {
      switch (step.lever) {
        case "prompt_caching":
          return "prompt caching";
        case "batch_pricing":
          return "batch API";
        case "committed_capacity":
          return "20% commit";
        default:
          return step.lever;
      }
    });

  if (activeLevers.length > 0) {
    parts.push(activeLevers.join(" + "));
  }

  return parts.join(" · ");
}

/**
 * Per-workload breakdown card showing current spend -> recommended change -> savings,
 * deterministic one-sentence trace reason, and responsive top-3 comparison.
 */
export function LineBreakdownCard({ line, index }: LineBreakdownCardProps) {
  const currentModel = MODEL_PRICING[line.model];
  const title =
    line.label !== undefined && line.label.trim().length > 0
      ? line.label
      : `Workload #${index + 1} (${TASK_TYPE_LABELS[line.taskType]})`;

  return (
    <article className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-4 dark:border-stone-800">
        <div>
          <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
            {TASK_TYPE_LABELS[line.taskType]} ·{" "}
            {line.requestsPerMonth.toLocaleString("en-US")} req/mo ·{" "}
            {line.avgInputTokens.toLocaleString("en-US")} in /{" "}
            {line.avgOutputTokens.toLocaleString("en-US")} out ·{" "}
            {line.qualityRequirement}
          </p>
        </div>

        <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-800 dark:bg-stone-800 dark:text-stone-200">
          {PROVIDER_DISPLAY_NAMES[line.provider]}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-stone-50 p-3.5 dark:bg-stone-950/70">
          <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
            Current model &amp; cost
          </p>
          <p className="mt-1 text-sm font-semibold text-stone-900 dark:text-stone-100">
            {currentModel.displayName}
          </p>
          <p className="font-mono text-sm font-bold text-stone-900 dark:text-stone-100">
            {formatUsd(line.currentMonthlyUsd)}/mo
          </p>
        </div>

        <div className="rounded-lg bg-stone-50 p-3.5 dark:bg-stone-950/70">
          <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
            Recommended change
          </p>
          <p className="mt-1 text-sm font-medium text-stone-900 dark:text-stone-100">
            {buildRecommendedChange(line)}
          </p>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
          <p className="text-xs font-medium text-emerald-900 dark:text-emerald-300">
            Estimated savings
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-emerald-900 dark:text-emerald-200">
            {formatUsd(line.monthlySavingsUsd)}/mo
          </p>
          <p className="text-xs text-emerald-800 dark:text-emerald-300">
            {formatUsd(line.annualSavingsUsd)}/yr
          </p>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
        {line.summaryReason}
      </p>

      {line.warnings.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-800 dark:text-amber-300">
          {line.warnings.map((warning, idx) => (
            <li key={`warn-${idx}`}>{warning}</li>
          ))}
        </ul>
      )}

      {line.topOptions.length > 0 && (
        <div className="mt-5 border-t border-stone-200 pt-4 dark:border-stone-800">
          <h4 className="mb-3 text-sm font-semibold text-stone-900 dark:text-stone-100">
            Top {line.topOptions.length} eligible model options
          </h4>

          {/* Mobile stacked cards (no horizontal scroll) */}
          <div className="space-y-2.5 md:hidden">
            {line.topOptions.map((option) => (
              <div
                key={option.modelId}
                className="rounded-lg border border-stone-200 bg-stone-50/70 p-3 dark:border-stone-800 dark:bg-stone-950/60"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {option.displayName}
                  </p>
                  <p className="font-mono text-sm font-bold text-stone-900 dark:text-stone-100">
                    {formatUsd(option.pricePerMonthUsd)}/mo
                  </p>
                </div>
                <p className="mt-1 text-xs font-medium text-stone-700 dark:text-stone-300">
                  {option.tierLabel} · {PROVIDER_DISPLAY_NAMES[option.provider]}
                </p>
                <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                  {option.tradeOff}
                </p>
              </div>
            ))}
          </div>

          {/* Desktop semantic table */}
          <table className="hidden w-full border-collapse text-left text-sm md:table">
            <caption className="sr-only">
              Top eligible model options for {title}
            </caption>
            <thead>
              <tr className="border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase dark:border-stone-800 dark:text-stone-400">
                <th scope="col" className="py-2 pr-4">
                  Model
                </th>
                <th scope="col" className="py-2 pr-4">
                  Price / mo
                </th>
                <th scope="col" className="py-2 pr-4">
                  Quality tier
                </th>
                <th scope="col" className="py-2">
                  Trade-off
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
              {line.topOptions.map((option) => (
                <tr key={option.modelId}>
                  <th
                    scope="row"
                    className="py-2.5 pr-4 font-medium text-stone-900 dark:text-stone-100"
                  >
                    {option.displayName}{" "}
                    <span className="text-xs font-normal text-stone-600 dark:text-stone-400">
                      ({PROVIDER_DISPLAY_NAMES[option.provider]})
                    </span>
                  </th>
                  <td className="py-2.5 pr-4 font-mono text-stone-900 dark:text-stone-100">
                    {formatUsd(option.pricePerMonthUsd)}
                  </td>
                  <td className="py-2.5 pr-4 text-stone-700 dark:text-stone-300">
                    {option.tierLabel}
                  </td>
                  <td className="py-2.5 text-xs text-stone-600 dark:text-stone-400">
                    {option.tradeOff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
}
