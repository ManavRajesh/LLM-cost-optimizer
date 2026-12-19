"use client";

import { InfoTooltip } from "./InfoTooltip";

interface InferredBadgeProps {
  fieldLabel: string;
  note?: string;
}

/**
 * Visible provenance badge + keyboard-accessible tooltip showing why an
 * intake-extracted field was marked as inferred.
 */
export function InferredBadge({ fieldLabel, note }: InferredBadgeProps) {
  const explanation =
    note !== undefined && note.trim().length > 0
      ? note
      : "Estimated from your plain-English description.";

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950/70 dark:text-amber-200">
      <span>Inferred</span>
      <InfoTooltip
        label={`Why ${fieldLabel} was inferred`}
        text={explanation}
      />
    </span>
  );
}
