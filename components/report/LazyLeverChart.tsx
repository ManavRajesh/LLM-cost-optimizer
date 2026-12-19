"use client";

import dynamic from "next/dynamic";
import type { LeverTotals } from "@/lib/engine/types";

interface LazyLeverChartProps {
  leverTotals: LeverTotals;
  monthlyTotalSavingsUsd: number;
}

const DynamicLeverChart = dynamic(
  () =>
    import("./LeverContributionChart").then(
      (mod) => mod.LeverContributionChart,
    ),
  {
    ssr: true,
    loading: () => (
      <div
        role="status"
        aria-label="Loading lever chart"
        className="h-80 animate-pulse rounded-xl border border-stone-200 bg-white motion-reduce:animate-none dark:border-stone-800 dark:bg-stone-900"
      />
    ),
  },
);

/**
 * Lazy-loaded wrapper for LeverContributionChart so chart code splits cleanly.
 */
export function LazyLeverChart({
  leverTotals,
  monthlyTotalSavingsUsd,
}: LazyLeverChartProps) {
  return (
    <DynamicLeverChart
      leverTotals={leverTotals}
      monthlyTotalSavingsUsd={monthlyTotalSavingsUsd}
    />
  );
}
