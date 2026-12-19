import { formatMicrosAsUsd, usdToMicros } from "@/lib/engine";

interface ReportHeroProps {
  slug: string;
  createdAt: string;
  monthlyBaselineUsd: number;
  monthlyOptimizedUsd: number;
  monthlyTotalSavingsUsd: number;
  annualTotalSavingsUsd: number;
  summaryReason: string;
}

function formatUsd(usd: number): string {
  return formatMicrosAsUsd(usdToMicros(usd));
}

/**
 * Screenshot-ready hero KPI summary for /r/[slug].
 */
export function ReportHero({
  slug,
  createdAt,
  monthlyBaselineUsd,
  monthlyOptimizedUsd,
  monthlyTotalSavingsUsd,
  annualTotalSavingsUsd,
  summaryReason,
}: ReportHeroProps) {
  const pctSaved =
    monthlyBaselineUsd > 0
      ? Math.round((monthlyTotalSavingsUsd / monthlyBaselineUsd) * 100)
      : 0;
  const formattedDate = createdAt.slice(0, 10);

  return (
    <header className="space-y-6 border-b border-stone-200 pb-8 dark:border-stone-800">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 dark:text-stone-400">
        <span className="font-semibold tracking-wider text-stone-900 uppercase dark:text-stone-200">
          Meterline · LLM Cost Audit
        </span>
        <span>
          Report <code className="font-mono">{slug}</code> · Generated{" "}
          <time dateTime={createdAt}>{formattedDate}</time>
        </span>
      </div>

      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl dark:text-stone-50">
          Your LLM Cost Optimization Report
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-stone-700 dark:text-stone-300">
          {summaryReason}
        </p>
      </div>

      <section aria-labelledby="hero-totals-heading">
        <h2 id="hero-totals-heading" className="sr-only">
          Monthly and annual spend totals
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
            <p className="text-xs font-semibold tracking-wide text-stone-600 uppercase dark:text-stone-400">
              Current monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              {formatUsd(monthlyBaselineUsd)}
            </p>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              Baseline list pricing
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
            <p className="text-xs font-semibold tracking-wide text-stone-600 uppercase dark:text-stone-400">
              Optimised monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              {formatUsd(monthlyOptimizedUsd)}
            </p>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              After eligible levers
            </p>
          </div>

          <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 p-5 shadow-xs dark:border-emerald-800 dark:bg-emerald-950/40">
            <p className="text-xs font-semibold tracking-wide text-emerald-900 uppercase dark:text-emerald-300">
              Annual savings
            </p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-emerald-900 dark:text-emerald-200">
              {formatUsd(annualTotalSavingsUsd)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              {formatUsd(monthlyTotalSavingsUsd)}/mo ({pctSaved}% reduction)
            </p>
          </div>
        </div>
      </section>
    </header>
  );
}
