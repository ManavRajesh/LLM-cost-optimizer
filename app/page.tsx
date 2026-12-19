import Link from "next/link";
import { WorkloadOptimizerForm } from "@/components/WorkloadOptimizerForm";

const MOCKED_SOCIAL_PROOF = [
  {
    segment: "Mocked · Series A Support SaaS",
    quote:
      "Swapping our classification jobs off flagship frontier models and enabling batch API cut nightly spend without touching our main chat pipeline.",
  },
  {
    segment: "Mocked · Seed DevTools Team",
    quote:
      "Putting a 3,000-token RAG system prompt behind automatic caching lowered input spend dramatically with zero prompt changes.",
  },
  {
    segment: "Mocked · Growth Engineering Org",
    quote:
      "Keeping coding prompts on Tier 1 while routing 25% of simple boilerplate requests showed exactly where committed capacity still helps.",
  },
] as const;

const HOME_FAQS = [
  {
    question: "Is my data stored?",
    answer:
      "Your draft lines save locally in browser localStorage so reloads keep your work. Plain-English intake (POST /api/intake) sends up to 1,500 chars to an OpenAI-compatible model and logs only daily UTC spend totals plus a SHA-256 IP hash for rate limiting. Full workload lines and calculated totals are only saved in Supabase Postgres when you click Create shareable report (or your email when you submit the optional report lead form). Note: the price-drop alert form on already-efficient reports currently confirms in browser state only.",
  },
  {
    question: "How accurate is this?",
    answer:
      "Baseline rates use official list prices in /data/pricing.ts (checked 2026-12-18 across 18 models and 6 providers) computed with deterministic integer micro-dollar math. Optimization levers run sequentially—downgrade, routing, prompt caching (90% steady-state hit assumption, 1,024-token fallback minimum), batch APIs, and an assumed 20% committed-capacity discount—so lever savings never double-count. Real invoices vary with cache hit rates, TTLs, and negotiated contracts.",
  },
  {
    question: "Where do the model prices and quality tiers come from?",
    answer:
      "Every rate, context window, long-context surcharge, batch discount, and cache fee cites an official OpenAI, Anthropic, Google, Mistral, DeepSeek, or Together AI pricing doc in /data/pricing.ts. Per-task quality tiers in /data/tiers.ts cite public leaderboards, model cards, or documented judgment. Inspect both at Pricing Sources and Model Quality Tiers below.",
  },
  {
    question: "Why do you apply the 20% committed-capacity discount last?",
    answer:
      "Applying the assumed 20% discount to remaining spend after downgrades, routing, caching, and batch pricing ensures each lever measures strictly marginal savings and adds up cleanly to total monthly and annual savings.",
  },
  {
    question: "Do I need an account, email, or the AI intake parser to use it?",
    answer:
      "No. You can calculate savings directly in the manual form without signing in or giving an email. Plain-English intake is an optional shortcut and automatically falls back to the manual form if AI intake is disabled or reaches its $2.00/day safety cap.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-7 sm:px-6 sm:py-9">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold tracking-wider text-indigo-700 uppercase dark:text-indigo-400">
              Meterline · LLM Cost Optimizer
            </p>
            <nav
              aria-label="Methodology links"
              className="flex items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <Link
                href="/pricing-sources"
                className="underline underline-offset-4 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:text-indigo-300"
              >
                Pricing Sources
              </Link>
              <Link
                href="/model-tiers"
                className="underline underline-offset-4 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:hover:text-indigo-300"
              >
                Model Tiers
              </Link>
            </nav>
          </div>

          <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50">
            Cut your LLM bill without breaking production quality.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-700 sm:text-base dark:text-slate-300">
            Compare downgrades, routing, prompt caching, batching, and 20%
            committed capacity across six providers using deterministic math and
            verified list prices.
          </p>
          <div className="pt-1">
            <a
              href="#calculator"
              className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Start free audit
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-12 px-4 py-6 sm:px-6 sm:py-8">
        <div id="calculator">
          <WorkloadOptimizerForm />
        </div>

        <section
          aria-labelledby="social-proof-heading"
          className="space-y-4 rounded-xl border border-dashed border-slate-300 bg-white/80 p-5 sm:p-6 dark:border-slate-700 dark:bg-slate-900/70"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="social-proof-heading"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Illustrative optimization patterns
            </h2>
            <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-amber-950 uppercase dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
              MOCKED
            </span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Placeholder examples demonstrating typical lever combinations—not
            verified customer testimonials.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {MOCKED_SOCIAL_PROOF.map((item) => (
              <figure
                key={item.segment}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <blockquote className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {item.segment}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="faq-heading"
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2
            id="faq-heading"
            className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
          >
            Frequently asked questions
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {HOME_FAQS.map((faq) => (
              <details key={faq.question} className="group py-3 first:pt-1 last:pb-1">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-1 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-slate-100">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-xs font-medium text-slate-600 group-open:hidden dark:text-slate-400"
                  >
                    +
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden shrink-0 text-xs font-medium text-slate-600 group-open:inline dark:text-slate-400"
                  >
                    −
                  </span>
                </summary>
                <p className="mt-2 pr-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
