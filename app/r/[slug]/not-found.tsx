import Link from "next/link";

export default function ReportNotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-4 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      <main className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-8 text-center shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <p className="text-xs font-semibold tracking-wider text-stone-600 uppercase dark:text-stone-400">
          404 · Report not found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
          We couldn&apos;t find that report
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          The report link may be misspelled or expired. You can run a fresh
          workload calculation in under a minute.
        </p>
        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Calculate your LLM savings
          </Link>
        </div>
      </main>
    </div>
  );
}
