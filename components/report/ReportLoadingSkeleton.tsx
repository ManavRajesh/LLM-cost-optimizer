/**
 * Accessible loading skeleton for /r/[slug] used by loading.tsx and Suspense fallback.
 */
export function ReportLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading optimization report"
      className="min-h-screen bg-stone-50 px-4 py-10 sm:px-6 dark:bg-stone-950"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="space-y-3">
          <div className="h-4 w-40 animate-pulse rounded bg-stone-200 motion-reduce:animate-none dark:bg-stone-800" />
          <div className="h-9 w-72 animate-pulse rounded bg-stone-200 motion-reduce:animate-none dark:bg-stone-800" />
          <div className="h-5 w-full max-w-2xl animate-pulse rounded bg-stone-200 motion-reduce:animate-none dark:bg-stone-800" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-stone-200 bg-white motion-reduce:animate-none dark:border-stone-800 dark:bg-stone-900"
            />
          ))}
        </div>

        <div className="h-64 animate-pulse rounded-xl border border-stone-200 bg-white motion-reduce:animate-none dark:border-stone-800 dark:bg-stone-900" />
        <div className="h-56 animate-pulse rounded-xl border border-stone-200 bg-white motion-reduce:animate-none dark:border-stone-800 dark:bg-stone-900" />
      </div>
      <span className="sr-only">Loading report...</span>
    </div>
  );
}
