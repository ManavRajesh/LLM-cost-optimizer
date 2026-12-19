import Link from "next/link";
import {
  COMMITTED_DISCOUNT,
  DEFAULT_CACHE_HIT_RATE,
  EASY_SHARE_BY_TASK,
  FALLBACK_MIN_CACHE_TOKENS,
} from "@/lib/engine";
import { TASK_TYPE_LABELS, TASK_TYPES } from "@/lib/types";

/**
 * Collapsed-by-default methodology disclosure explaining lever sequencing,
 * engine assumptions, and links to verified pricing sources and model tiers.
 */
export function MethodologyPanel() {
  return (
    <section aria-labelledby="methodology-heading">
      <h2 id="methodology-heading" className="sr-only">
        Methodology and assumptions
      </h2>
      <details className="group rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <summary className="cursor-pointer list-none text-base font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 dark:text-stone-100">
          <span className="flex items-center justify-between gap-2">
            <span>How we calculated this</span>
            <span
              aria-hidden="true"
              className="text-xs font-medium text-stone-600 group-open:hidden dark:text-stone-400"
            >
              Show details +
            </span>
            <span
              aria-hidden="true"
              className="hidden text-xs font-medium text-stone-600 group-open:inline dark:text-stone-400"
            >
              Hide details −
            </span>
          </span>
        </summary>

        <div className="mt-4 space-y-4 border-t border-stone-200 pt-4 text-sm leading-relaxed text-stone-700 dark:border-stone-800 dark:text-stone-300">
          <div>
            <h3 className="font-semibold text-stone-900 dark:text-stone-100">
              Sequential lever order (no double-counting)
            </h3>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5">
              <li>
                <strong>Model downgrade:</strong> switches to the cheapest
                eligible model meeting your task&apos;s quality tier and input
                context window.
              </li>
              <li>
                <strong>Easy-request routing:</strong> splits only the easy
                fraction of requests to a Tier 3 small model (disabled by
                default when &ldquo;must stay frontier&rdquo; is selected).
              </li>
              <li>
                <strong>Prompt caching:</strong> evaluated separately per
                traffic bucket using each final model&apos;s cache read/write
                rates, minimum token threshold, and a{" "}
                {Math.round(DEFAULT_CACHE_HIT_RATE * 100)}% steady-state hit
                rate (conservatively falling back to{" "}
                {FALLBACK_MIN_CACHE_TOKENS.toLocaleString("en-US")} min tokens
                where unverified).
              </li>
              <li>
                <strong>Batch pricing:</strong> applied per bucket to your
                batchable share using each provider&apos;s Batch API rules.
              </li>
              <li>
                <strong>Committed capacity:</strong> applies an assumed flat{" "}
                {Math.round(COMMITTED_DISCOUNT * 100)}% enterprise commitment
                discount last to the remaining spend.
              </li>
            </ol>
          </div>

          <div>
            <h3 className="font-semibold text-stone-900 dark:text-stone-100">
              Assumed &ldquo;easy&rdquo; routing split by task type
            </h3>
            <ul className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {TASK_TYPES.map((task) => (
                <li key={task}>
                  <span className="font-medium text-stone-900 dark:text-stone-100">
                    {TASK_TYPE_LABELS[task]}:
                  </span>{" "}
                  {Math.round(EASY_SHARE_BY_TASK[task] * 100)}% routed to Tier 3
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-sm font-medium">
            <Link
              href="/pricing-sources"
              className="text-indigo-700 underline underline-offset-4 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              View PRICING_SOURCES
            </Link>
            <Link
              href="/model-tiers"
              className="text-indigo-700 underline underline-offset-4 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              View MODEL_TIERS
            </Link>
          </div>
        </div>
      </details>
    </section>
  );
}
