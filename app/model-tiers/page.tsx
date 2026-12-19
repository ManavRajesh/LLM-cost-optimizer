import type { Metadata } from "next";
import Link from "next/link";
import { MODEL_PRICING, PROVIDER_DISPLAY_NAMES } from "@/data/pricing";
import { MODEL_TIERS } from "@/data/tiers";
import {
  MODEL_IDS,
  QUALITY_TIER_LABELS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
} from "@/lib/types";

export const metadata: Metadata = {
  title: "Model Quality Tiers — LLM Cost Optimizer",
  description:
    "Task-specific model quality tiers (Tier 1 Frontier, Tier 2 Strong, Tier 3 Small) with sources and judgment notes.",
};

export default function ModelTiersPage() {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div className="space-y-2 border-b border-stone-200 pb-6 dark:border-stone-800">
          <Link
            href="/"
            className="text-sm font-medium text-indigo-700 underline underline-offset-4 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-400"
          >
            ← Back to calculator
          </Link>
          <h1 className="text-3xl font-bold tracking-tight">
            Model Quality Tiers by Task Type
          </h1>
          <p className="text-sm text-stone-700 dark:text-stone-300">
            Task-scoped tier placements from /data/tiers.ts showing whether each
            placement rests on provider documentation or engineering judgment.
          </p>
        </div>

        <div className="space-y-6">
          {TASK_TYPES.map((task) => (
            <section
              key={task}
              aria-labelledby={`task-${task}`}
              className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
            >
              <h2
                id={`task-${task}`}
                className="text-lg font-semibold text-stone-900 dark:text-stone-100"
              >
                {TASK_TYPE_LABELS[task]}
              </h2>
              <div className="mt-3 divide-y divide-stone-100 text-sm dark:divide-stone-800">
                {MODEL_IDS.map((modelId) => {
                  const placement = MODEL_TIERS[task][modelId];
                  const pricing = MODEL_PRICING[modelId];
                  return (
                    <div
                      key={modelId}
                      className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                    >
                      <div>
                        <span className="font-semibold">
                          {pricing.displayName}
                        </span>{" "}
                        <span className="text-xs text-stone-600 dark:text-stone-400">
                          ({PROVIDER_DISPLAY_NAMES[pricing.provider]})
                        </span>
                        <p className="text-xs text-stone-600 dark:text-stone-400">
                          {placement.rationale}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3 text-xs">
                        <span className="rounded bg-stone-100 px-2 py-0.5 font-medium dark:bg-stone-800">
                          {QUALITY_TIER_LABELS[placement.tier]}
                        </span>
                        <span className="text-stone-600 dark:text-stone-400">
                          {placement.basis}
                        </span>
                        <a
                          href={placement.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-700 underline underline-offset-4 dark:text-indigo-400"
                        >
                          Source
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
