import {
  LEVER_NAMES,
  formatMicrosAsUsd,
  usdToMicros,
  type LeverName,
  type LeverTotals,
} from "@/lib/engine";

interface LeverContributionChartProps {
  leverTotals: LeverTotals;
  monthlyTotalSavingsUsd: number;
}

const LEVER_LABELS: Record<LeverName, string> = {
  model_downgrade: "Model downgrade",
  routing: "Easy-request routing",
  prompt_caching: "Prompt caching",
  batch_pricing: "Batch pricing",
  committed_capacity: "Committed capacity (20%)",
};

function formatUsd(usd: number): string {
  return formatMicrosAsUsd(usdToMicros(usd));
}

/**
 * Plain SVG horizontal bar chart of sequential lever contributions paired with
 * an accessible summary table for screen readers and exact numeric verification.
 */
export function LeverContributionChart({
  leverTotals,
  monthlyTotalSavingsUsd,
}: LeverContributionChartProps) {
  const rows = LEVER_NAMES.map((lever) => {
    const amountUsd = leverTotals[lever];
    const pct =
      monthlyTotalSavingsUsd > 0
        ? (amountUsd / monthlyTotalSavingsUsd) * 100
        : 0;
    return {
      lever,
      label: LEVER_LABELS[lever],
      amountUsd,
      pct,
    };
  });

  const maxAmount = Math.max(...rows.map((r) => r.amountUsd), 1);
  const svgHeight = rows.length * 44 + 16;

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="lever-chart-heading"
          className="text-xl font-semibold text-stone-900 dark:text-stone-50"
        >
          Lever Contribution Breakdown
        </h2>
        <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
          Total monthly savings:{" "}
          <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
            {formatUsd(monthlyTotalSavingsUsd)}
          </span>
        </p>
      </div>

      {/* Visual SVG bar chart */}
      <div className="mb-5 w-full">
        <svg
          role="img"
          aria-labelledby="lever-chart-svg-title"
          aria-describedby="lever-chart-table"
          width={640}
          height={svgHeight}
          viewBox={`0 0 640 ${svgHeight}`}
          className="h-auto w-full"
        >
          <title id="lever-chart-svg-title">
            Monthly savings by optimization lever totaling{" "}
            {formatUsd(monthlyTotalSavingsUsd)}
          </title>
          {rows.map((row, idx) => {
            const y = idx * 44 + 10;
            const barWidth =
              row.amountUsd > 0
                ? Math.max(4, Math.round((row.amountUsd / maxAmount) * 290))
                : 0;

            return (
              <g key={row.lever} transform={`translate(0, ${y})`}>
                <text
                  x="0"
                  y="18"
                  className="fill-stone-800 text-[13px] font-medium dark:fill-stone-200"
                >
                  {row.label}
                </text>
                <rect
                  x="210"
                  y="4"
                  width="290"
                  height="20"
                  rx="4"
                  className="fill-stone-100 dark:fill-stone-800"
                />
                {barWidth > 0 && (
                  <rect
                    x="210"
                    y="4"
                    width={barWidth}
                    height="20"
                    rx="4"
                    className="fill-emerald-700 dark:fill-emerald-500"
                  />
                )}
                <text
                  x="512"
                  y="18"
                  className="fill-stone-900 font-mono text-[12px] font-semibold dark:fill-stone-100"
                >
                  {formatUsd(row.amountUsd)} ({row.pct.toFixed(0)}%)
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Accessible data table alternative */}
      <table
        id="lever-chart-table"
        className="w-full border-collapse text-left text-sm"
      >
        <caption className="sr-only">
          Exact monthly savings contribution per optimization lever
        </caption>
        <thead>
          <tr className="border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase dark:border-stone-800 dark:text-stone-400">
            <th scope="col" className="py-2 pr-4">
              Lever
            </th>
            <th scope="col" className="py-2 pr-4">
              Monthly savings
            </th>
            <th scope="col" className="py-2">
              Share of savings
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
          {rows.map((row) => (
            <tr key={row.lever}>
              <th
                scope="row"
                className="py-2 pr-4 font-medium text-stone-900 dark:text-stone-100"
              >
                {row.label}
              </th>
              <td className="py-2 pr-4 font-mono text-stone-900 dark:text-stone-100">
                {formatUsd(row.amountUsd)}
              </td>
              <td className="py-2 text-stone-700 dark:text-stone-300">
                {row.pct.toFixed(1)}%
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-stone-300 font-semibold dark:border-stone-700">
            <th
              scope="row"
              className="py-2 pr-4 text-stone-900 dark:text-stone-100"
            >
              Total
            </th>
            <td className="py-2 pr-4 font-mono text-stone-900 dark:text-stone-100">
              {formatUsd(monthlyTotalSavingsUsd)}
            </td>
            <td className="py-2 text-stone-700 dark:text-stone-300">
              {monthlyTotalSavingsUsd > 0 ? "100.0%" : "0.0%"}
            </td>
          </tr>
        </tfoot>
      </table>
    </section>
  );
}
