import type { Metadata } from "next";
import Link from "next/link";
import {
  MODEL_LIST,
  PROVIDER_CACHING_SUMMARIES,
  PROVIDER_DISPLAY_NAMES,
} from "@/data/pricing";
import { PROVIDERS } from "@/lib/types";

export const metadata: Metadata = {
  title: "Pricing Sources — LLM Cost Optimizer",
  description:
    "Official provider pricing pages, list rates per 1M tokens, and prompt caching rules.",
};

export default function PricingSourcesPage() {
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
            Official Pricing Sources
          </h1>
          <p className="text-sm text-stone-700 dark:text-stone-300">
            Every model rate in /data/pricing.ts is sourced from official
            provider pricing pages with verification dates.
          </p>
        </div>

        <div className="space-y-6">
          {PROVIDERS.map((provider) => {
            const models = MODEL_LIST.filter((m) => m.provider === provider);
            return (
              <section
                key={provider}
                aria-labelledby={`provider-${provider}`}
                className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900"
              >
                <h2
                  id={`provider-${provider}`}
                  className="text-lg font-semibold text-stone-900 dark:text-stone-100"
                >
                  {PROVIDER_DISPLAY_NAMES[provider]}
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {models.map((model) => (
                    <li
                      key={model.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-100 pb-2 last:border-b-0 dark:border-stone-800"
                    >
                      <span>
                        <code className="font-mono text-xs font-semibold">
                          {model.id}
                        </code>{" "}
                        — input ${model.inputPerM} / output ${model.outputPerM}{" "}
                        per 1M tokens (checked {model.checkedAt})
                      </span>
                      <a
                        href={model.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-indigo-700 underline underline-offset-4 dark:text-indigo-400"
                      >
                        Official source
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  <strong>Caching &amp; notes:</strong>{" "}
                  {PROVIDER_CACHING_SUMMARIES[provider]}
                </p>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
