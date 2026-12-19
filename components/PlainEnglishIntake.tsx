"use client";

import { useId, useState } from "react";
import type { IntakeResult } from "@/lib/intake/schema";

export const INTAKE_FALLBACK_MESSAGE =
  "Couldn't read that automatically. Fill in the form below, it only takes a minute.";

export const INTAKE_CAPACITY_MESSAGE =
  "AI intake is resting for today, use the manual form.";

const MAX_DESCRIPTION_LENGTH = 1_500;

interface PlainEnglishIntakeProps {
  onExtracted: (result: IntakeResult) => void;
}

type IntakeApiResponse =
  | { ok: true; data: IntakeResult }
  | { ok: false; code?: string; reason?: string; error?: string };

/**
 * Plain-English workload intake box calling POST /api/intake and populating
 * the editable manual form with calm fallback on any failure or AI_DISABLED.
 */
export function PlainEnglishIntake({ onExtracted }: PlainEnglishIntakeProps) {
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);

  const textareaId = useId();
  const helperId = useId();
  const errorId = useId();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = description.trim();

    if (trimmed.length === 0) {
      setInputError("Enter a short description of your LLM usage first.");
      setFallbackMessage(null);
      return;
    }

    if (description.length > MAX_DESCRIPTION_LENGTH) {
      setInputError(
        `Description must be ${MAX_DESCRIPTION_LENGTH.toLocaleString("en-US")} characters or fewer.`,
      );
      setFallbackMessage(null);
      return;
    }

    setInputError(null);
    setFallbackMessage(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      if (!response.ok) {
        setFallbackMessage(INTAKE_FALLBACK_MESSAGE);
        return;
      }

      const payload = (await response.json()) as IntakeApiResponse;
      if (!payload.ok) {
        if (payload.reason === "capacity" || payload.code === "capacity") {
          setFallbackMessage(INTAKE_CAPACITY_MESSAGE);
        } else {
          setFallbackMessage(INTAKE_FALLBACK_MESSAGE);
        }
        return;
      }

      if (payload.data.lines.length === 0) {
        setFallbackMessage(INTAKE_FALLBACK_MESSAGE);
        return;
      }

      onExtracted(payload.data);
    } catch {
      setFallbackMessage(INTAKE_FALLBACK_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  }

  const describedBy = inputError !== null ? `${helperId} ${errorId}` : helperId;

  return (
    <section
      aria-label="Plain-English workload intake"
      className="rounded-xl border border-indigo-200 bg-white p-4 shadow-xs sm:p-6 dark:border-indigo-900/70 dark:bg-slate-900"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor={textareaId}
            className="text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            Describe your workload in plain English
          </label>
          <span className="text-xs text-slate-600 dark:text-slate-400">
            {description.length.toLocaleString("en-US")} /{" "}
            {MAX_DESCRIPTION_LENGTH.toLocaleString("en-US")} chars
          </span>
        </div>

        <p
          id={helperId}
          className="text-sm text-slate-700 dark:text-slate-300"
        >
          Optional shortcut: paste a quick note (for example, &ldquo;100k
          customer support chats/month on GPT-4-class with a 1,500-token system
          prompt, plus nightly ticket tagging&rdquo;) to pre-fill the form below.
        </p>

        <textarea
          id={textareaId}
          rows={3}
          maxLength={MAX_DESCRIPTION_LENGTH}
          value={description}
          disabled={isLoading}
          aria-invalid={inputError !== null}
          aria-describedby={describedBy}
          placeholder="e.g. We run ~80k RAG Q&A calls a month on Claude Sonnet with 4k input tokens (mostly shared docs) and 500 output tokens..."
          onChange={(e) => {
            setDescription(e.target.value);
            if (inputError !== null) {
              setInputError(null);
            }
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
        />

        {inputError !== null && (
          <p
            id={errorId}
            role="alert"
            className="text-xs font-medium text-red-700 dark:text-red-400"
          >
            {inputError}
          </p>
        )}

        <div aria-live="polite" aria-atomic="true">
          {fallbackMessage !== null && (
            <p
              role="status"
              className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
            >
              {fallbackMessage}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={isLoading}
            aria-busy={isLoading}
            className="inline-flex items-center justify-center rounded-lg border border-indigo-700 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
          >
            {isLoading ? "Parsing workload..." : "Pre-fill from description"}
          </button>
        </div>
      </form>
    </section>
  );
}
