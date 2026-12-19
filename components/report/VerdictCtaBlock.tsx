"use client";

import { useId, useState } from "react";
import type { EfficiencyVerdict } from "@/lib/engine/types";
import { formatMicrosAsUsd, usdToMicros } from "@/lib/engine/money";

interface VerdictCtaBlockProps {
  efficiency: EfficiencyVerdict;
  monthlySavingsUsd: number;
  annualSavingsUsd: number;
  slug: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Verdict-driven CTA block reacting to the deterministic engine's `efficiency` tier.
 */
export function VerdictCtaBlock({
  efficiency,
  monthlySavingsUsd,
  annualSavingsUsd,
  slug,
}: VerdictCtaBlockProps) {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);

  const emailId = useId();
  const errorId = useId();

  function handleAlertSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setEmailError("Enter a valid work email address.");
      setSubscribed(false);
      return;
    }
    setEmailError(null);
    setSubscribed(true);
  }

  if (efficiency === "large") {
    return (
      <section
        aria-labelledby="verdict-cta-heading"
        className="rounded-xl border border-indigo-300 bg-indigo-950 p-6 text-white shadow-sm sm:p-8 dark:border-indigo-700"
      >
        <p className="text-xs font-semibold tracking-wider text-indigo-300 uppercase">
          High-impact savings opportunity
        </p>
        <h2
          id="verdict-cta-heading"
          className="mt-1 text-2xl font-bold tracking-tight text-white"
        >
          Capture more of this with Meterline
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-indigo-100">
          Your stack shows{" "}
          <span className="font-mono font-semibold text-white">
            {formatMicrosAsUsd(usdToMicros(monthlySavingsUsd))}/mo
          </span>{" "}
          (
          <span className="font-mono font-semibold text-white">
            {formatMicrosAsUsd(usdToMicros(annualSavingsUsd))}/yr
          </span>
          ) in potential savings. Meterline pairs a drop-in routing gateway with
          20% off committed multi-provider LLM capacity so you realize these
          gains without rewriting prompt pipelines.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <a
            href={`mailto:founders@meterline.example?subject=${encodeURIComponent(`Meterline Cost Audit (${slug})`)}`}
            className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-indigo-950 shadow-xs hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Book a call
          </a>
        </div>
      </section>
    );
  }

  if (efficiency === "moderate") {
    return (
      <section
        aria-labelledby="verdict-cta-heading"
        className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-700 dark:bg-stone-900"
      >
        <h2
          id="verdict-cta-heading"
          className="text-lg font-semibold text-stone-900 dark:text-stone-100"
        >
          Automate these optimizations with Meterline
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-700 dark:text-stone-300">
          You can capture{" "}
          <span className="font-mono font-semibold">
            {formatMicrosAsUsd(usdToMicros(monthlySavingsUsd))}/mo
          </span>{" "}
          through tier selection, caching, and batching. When your volume grows,
          Meterline offers a single routing gateway and committed-use API
          capacity at 20% off list rates.
        </p>
        <p className="mt-3 text-sm font-medium">
          <a
            href={`mailto:founders@meterline.example?subject=${encodeURIComponent(`Meterline Routing Intro (${slug})`)}`}
            className="text-indigo-700 underline underline-offset-4 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            Talk with Meterline about committed capacity →
          </a>
        </p>
      </section>
    );
  }

  // 'small' (< $50/mo) or 'already-efficient' ($0/mo)
  return (
    <section
      aria-labelledby="verdict-cta-heading"
      className="rounded-xl border border-stone-300 bg-white p-6 shadow-xs dark:border-stone-700 dark:bg-stone-900"
    >
      <h2
        id="verdict-cta-heading"
        className="text-lg font-semibold text-stone-900 dark:text-stone-100"
      >
        You&apos;re already running efficiently, we&apos;d rather say so than
        invent savings
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-700 dark:text-stone-300">
        Provider pricing changes quickly as new frontier and mini models ship.
        Leave your email if you want a note only when prices drop for the models
        in this stack.
      </p>

      <form
        onSubmit={handleAlertSubmit}
        noValidate
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start"
      >
        <div className="w-full max-w-sm">
          <label htmlFor={emailId} className="sr-only">
            Email for price-drop alerts
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            aria-invalid={emailError !== null}
            aria-describedby={emailError !== null ? errorId : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError !== null) {
                setEmailError(null);
              }
            }}
            className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-stone-600 dark:bg-stone-950 dark:text-stone-100"
          />
          {emailError !== null && (
            <p
              id={errorId}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {emailError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex shrink-0 items-center justify-center rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
        >
          Tell me when prices drop for my stack
        </button>
      </form>

      {subscribed && (
        <p
          role="status"
          className="mt-3 text-xs font-medium text-emerald-800 dark:text-emerald-300"
        >
          Got it — we&apos;ll notify {email.trim()} when official prices drop
          for models in report {slug}.
        </p>
      )}
    </section>
  );
}
