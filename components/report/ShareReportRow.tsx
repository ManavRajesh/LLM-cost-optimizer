"use client";

import { useEffect, useState } from "react";
import { formatMicrosAsUsd, usdToMicros } from "@/lib/engine/money";

interface ShareReportRowProps {
  slug: string;
  annualTotalSavingsUsd: number;
  siteUrl?: string;
}

export function buildReportShareLinks(
  slug: string,
  annualTotalSavingsUsd: number,
  baseUrl: string,
): {
  reportUrl: string;
  xUrl: string;
  linkedInUrl: string;
  xText: string;
} {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const reportUrl = `${normalizedBase}/r/${encodeURIComponent(slug)}`;
  const xText =
    annualTotalSavingsUsd > 0
      ? `I could cut my LLM bill by ${formatMicrosAsUsd(usdToMicros(annualTotalSavingsUsd))}/yr, check yours:`
      : "Checked my LLM stack with Meterline — already running lean. Check yours:";

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(reportUrl)}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(reportUrl)}`;

  return { reportUrl, xUrl, linkedInUrl, xText };
}

/**
 * Tasteful share action bar (copy link, prefilled X post, LinkedIn) for /r/[slug].
 */
export function ShareReportRow({
  slug,
  annualTotalSavingsUsd,
  siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
}: ShareReportRowProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const { reportUrl, xUrl, linkedInUrl } = buildReportShareLinks(
    slug,
    annualTotalSavingsUsd,
    siteUrl,
  );

  async function handleCopyLink() {
    const urlToCopy =
      typeof window !== "undefined"
        ? `${window.location.origin}/r/${encodeURIComponent(slug)}`
        : reportUrl;

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(urlToCopy);
        setCopied(true);
      }
    } catch {
      // Ignore clipboard permission errors cleanly.
    }
  }

  return (
    <div
      aria-label="Share this report"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs dark:border-stone-800 dark:bg-stone-900"
    >
      <span className="text-xs font-semibold tracking-wide text-stone-700 uppercase dark:text-stone-300">
        Share report
      </span>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center rounded-md border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>

        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:hover:bg-stone-800"
        >
          Share on X
        </a>

        <a
          href={linkedInUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:hover:bg-stone-800"
        >
          Share on LinkedIn
        </a>
      </div>

      <span className="sr-only" aria-live="polite">
        {copied ? "Report link copied to clipboard" : ""}
      </span>
    </div>
  );
}
