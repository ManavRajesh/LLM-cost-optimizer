"use client";

import { useId } from "react";
import { InferredBadge } from "./InferredBadge";
import { InfoTooltip } from "./InfoTooltip";

interface ShareSliderFieldProps {
  idPrefix: string;
  label: string;
  tooltipLabel: string;
  tooltipText: string;
  value: number;
  error?: string;
  inferred?: { note?: string };
  onChange: (nextValue: number) => void;
}

/**
 * Paired range slider and numeric input for 0..1 fractional shares with
 * accessible labels, tooltip explanation, and inline error binding.
 */
export function ShareSliderField({
  idPrefix,
  label,
  tooltipLabel,
  tooltipText,
  value,
  error,
  inferred,
  onChange,
}: ShareSliderFieldProps) {
  const autoId = useId();
  const sliderId = `${idPrefix}-slider-${autoId}`;
  const numberId = `${idPrefix}-number-${autoId}`;
  const errorId = `${idPrefix}-error-${autoId}`;

  function handleNumericChange(raw: string) {
    if (raw.trim() === "") {
      onChange(0);
      return;
    }
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) {
      return;
    }
    const clamped = Math.min(1, Math.max(0, parsed));
    onChange(Math.round(clamped * 100) / 100);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            htmlFor={sliderId}
            className="text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            {label}
          </label>
          <InfoTooltip label={tooltipLabel} text={tooltipText} />
          {inferred !== undefined && (
            <InferredBadge fieldLabel={label} note={inferred.note} />
          )}
        </div>
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
          {Math.round(value * 100)}%
        </span>
      </div>

      <div className="flex items-center gap-3">
        <input
          id={sliderId}
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={error !== undefined ? errorId : undefined}
          onChange={(e) => handleNumericChange(e.target.value)}
          className="h-2 w-full cursor-pointer accent-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-600 dark:accent-indigo-400"
        />

        <label htmlFor={numberId} className="sr-only">
          {label} (0 to 1)
        </label>
        <input
          id={numberId}
          type="number"
          min={0}
          max={1}
          step={0.01}
          value={value}
          aria-invalid={error !== undefined}
          aria-describedby={error !== undefined ? errorId : undefined}
          onChange={(e) => handleNumericChange(e.target.value)}
          className="w-20 shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {error !== undefined && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}
