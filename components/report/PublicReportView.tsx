import Link from "next/link";
import type { PublicReport } from "@/lib/reports/service";
import { LazyLeverChart } from "./LazyLeverChart";
import { LineBreakdownCard } from "./LineBreakdownCard";
import { MethodologyPanel } from "./MethodologyPanel";
import { ReportHero } from "./ReportHero";
import { ReportLeadForm } from "./ReportLeadForm";
import { ShareReportRow } from "./ShareReportRow";
import { VerdictCtaBlock } from "./VerdictCtaBlock";

interface PublicReportViewProps {
  report: PublicReport;
}

/**
 * Full shareable public report layout for /r/[slug].
 */
export function PublicReportView({ report }: PublicReportViewProps) {
  const refHref = `/?ref=${encodeURIComponent(report.slug)}`;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <nav
        aria-label="Report navigation"
        className="border-b border-stone-200 bg-white/90 backdrop-blur-xs dark:border-stone-800 dark:bg-stone-900/90"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href={refHref}
            className="text-sm font-semibold text-stone-900 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-stone-100 dark:hover:text-indigo-400"
          >
            ← LLM Cost Optimizer
          </Link>
          <Link
            href={refHref}
            className="rounded-md bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Calculate yours in 60 seconds
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <ReportHero
          slug={report.slug}
          createdAt={report.createdAt}
          monthlyBaselineUsd={report.monthlyBaselineUsd}
          monthlyOptimizedUsd={report.monthlyOptimizedUsd}
          monthlyTotalSavingsUsd={report.monthlyTotalSavingsUsd}
          annualTotalSavingsUsd={report.annualTotalSavingsUsd}
          summaryReason={report.summaryReason}
        />

        <ShareReportRow
          slug={report.slug}
          annualTotalSavingsUsd={report.annualTotalSavingsUsd}
        />

        <LazyLeverChart
          leverTotals={report.leverTotals}
          monthlyTotalSavingsUsd={report.monthlyTotalSavingsUsd}
        />

        <section
          aria-labelledby="workload-breakdown-heading"
          className="space-y-4"
        >
          <h2
            id="workload-breakdown-heading"
            className="text-xl font-semibold text-stone-900 dark:text-stone-50"
          >
            Workload Breakdown
          </h2>
          <div className="space-y-5">
            {report.lines.map((line, index) => (
              <LineBreakdownCard
                key={`${line.model}-${index}`}
                line={line}
                index={index}
              />
            ))}
          </div>
        </section>

        <MethodologyPanel />

        <VerdictCtaBlock
          efficiency={report.efficiency}
          monthlySavingsUsd={report.monthlyTotalSavingsUsd}
          annualSavingsUsd={report.annualTotalSavingsUsd}
          slug={report.slug}
        />

        <ReportLeadForm reportSlug={report.slug} />

        <aside
          aria-label="Calculate your own savings"
          className="flex flex-col items-start justify-between gap-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-stone-800 dark:bg-stone-900"
        >
          <div>
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              Curious what your own LLM stack could save?
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              Paste a plain-English note or enter monthly token volumes—no
              signup required.
            </p>
          </div>
          <Link
            href={refHref}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Calculate yours in 60 seconds
          </Link>
        </aside>
      </main>
    </div>
  );
}
