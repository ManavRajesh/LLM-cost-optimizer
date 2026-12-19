"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { WorkloadAnalysis } from "@/lib/engine/types";
import type { IntakeResult } from "@/lib/intake/schema";
import {
  captureReferralFromSearch,
  readReferralSlug,
} from "@/lib/reports/referral";
import type { WorkloadLine } from "@/lib/types";
import {
  MAX_WORKLOAD_LINES,
  createDefaultLine,
  createExampleWorkload,
  createLineId,
  intakeLinesToDrafts,
  validateWorkloadDraft,
  type LineFieldErrors,
  type WorkloadLineDraft,
} from "@/lib/workload-form";
import {
  getServerWorkloadSnapshot,
  getWorkloadSnapshot,
  subscribeWorkloadStore,
  writeWorkloadSnapshot,
} from "@/lib/workload-store";
import { PlainEnglishIntake } from "./PlainEnglishIntake";
import { WorkloadLineCard } from "./WorkloadLineCard";

const LazyShareReportRow = dynamic(
  () =>
    import("./report/ShareReportRow").then((mod) => mod.ShareReportRow),
  { ssr: false },
);

interface IntakeReviewState {
  assumptions: string[];
  needsClarification: string[];
}

interface SavedReportState {
  slug: string;
  reportUrl: string;
  annualTotalSavingsUsd: number;
}

/**
 * Interactive multi-line LLM workload input form with plain-English intake,
 * Zod validation, localStorage persistence, example preset, client-side engine
 * preview, and shareable server report creation with ?ref= attribution.
 */
export function WorkloadOptimizerForm() {
  const snapshot = useSyncExternalStore(
    subscribeWorkloadStore,
    getWorkloadSnapshot,
    getServerWorkloadSnapshot,
  );
  const lines = snapshot.lines;

  const [lineErrors, setLineErrors] = useState<Record<string, LineFieldErrors>>(
    {},
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [validatedLines, setValidatedLines] = useState<WorkloadLine[] | null>(
    null,
  );
  const [analysis, setAnalysis] = useState<WorkloadAnalysis | null>(null);
  const [reviewState, setReviewState] = useState<IntakeReviewState | null>(
    null,
  );
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [saveReportError, setSaveReportError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<SavedReportState | null>(null);

  useEffect(() => {
    captureReferralFromSearch(window.location.search);
  }, []);

  function clearLineError(id: string) {
    setLineErrors((prev) => {
      if (prev[id] === undefined) {
        return prev;
      }
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function clearCalculatedPreview() {
    setAnalysis(null);
    setValidatedLines(null);
    setSavedReport(null);
    setSaveReportError(null);
  }

  function handleIntakeExtracted(result: IntakeResult) {
    const drafts = intakeLinesToDrafts(result.lines);
    writeWorkloadSnapshot(drafts);
    setLineErrors({});
    setFormError(null);
    // Never auto-run the engine before the user reviews inferred values and clicks Calculate.
    clearCalculatedPreview();
    setReviewState({
      assumptions: result.assumptions,
      needsClarification: result.needsClarification,
    });
  }

  function handleUpdateLine(updated: WorkloadLineDraft) {
    writeWorkloadSnapshot(
      lines.map((item) => (item.id === updated.id ? updated : item)),
    );
    clearLineError(updated.id);
    setFormError(null);
    setSavedReport(null);
  }

  function handleAddLine() {
    if (lines.length >= MAX_WORKLOAD_LINES) {
      return;
    }
    writeWorkloadSnapshot([...lines, createDefaultLine(createLineId())]);
    setFormError(null);
    setSavedReport(null);
  }

  function handleDuplicateLine(source: WorkloadLineDraft) {
    if (lines.length >= MAX_WORKLOAD_LINES) {
      return;
    }
    const copy: WorkloadLineDraft = {
      ...source,
      id: createLineId(),
      label:
        source.label.trim().length > 0
          ? `${source.label.trim()} (copy)`.slice(0, 80)
          : "",
    };
    const index = lines.findIndex((item) => item.id === source.id);
    const next =
      index === -1
        ? [...lines, copy]
        : [...lines.slice(0, index + 1), copy, ...lines.slice(index + 1)];
    writeWorkloadSnapshot(next);
    setFormError(null);
    setSavedReport(null);
  }

  function handleRemoveLine(id: string) {
    if (lines.length <= 1) {
      return;
    }
    writeWorkloadSnapshot(lines.filter((item) => item.id !== id));
    clearLineError(id);
    setFormError(null);
    setSavedReport(null);
  }

  function handleLoadExample() {
    writeWorkloadSnapshot(createExampleWorkload());
    setLineErrors({});
    setFormError(null);
    setReviewState(null);
    clearCalculatedPreview();
  }

  function handleReset() {
    writeWorkloadSnapshot([createDefaultLine(createLineId())]);
    setLineErrors({});
    setFormError(null);
    setReviewState(null);
    clearCalculatedPreview();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateWorkloadDraft(lines);
    if (!validation.success) {
      setLineErrors(validation.lineErrors);
      setFormError(validation.formError);
      clearCalculatedPreview();
      return;
    }

    setLineErrors({});
    setFormError(null);
    setSavedReport(null);
    setSaveReportError(null);
    setValidatedLines(validation.data);

    const { analyzeWorkload } = await import("@/lib/engine/calculator");
    setAnalysis(analyzeWorkload(validation.data));
  }

  async function handleCreateShareableReport() {
    if (validatedLines === null || analysis === null) {
      return;
    }
    setIsSavingReport(true);
    setSaveReportError(null);

    const refSlug = readReferralSlug();

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lines: validatedLines,
          ...(refSlug !== undefined ? { refSlug } : {}),
        }),
      });

      const payload = (await response.json()) as
        | { ok: true; slug: string; reportUrl: string }
        | { ok: false; error?: string };

      if (!response.ok || !payload.ok) {
        setSaveReportError(
          !payload.ok && payload.error
            ? payload.error
            : "Could not save a shareable report link right now.",
        );
        return;
      }

      setSavedReport({
        slug: payload.slug,
        reportUrl: payload.reportUrl,
        annualTotalSavingsUsd: analysis.annualTotalSavingsUsd,
      });
    } catch {
      setSaveReportError("Could not save a shareable report link right now.");
    } finally {
      setIsSavingReport(false);
    }
  }

  const atMaxLines = lines.length >= MAX_WORKLOAD_LINES;

  return (
    <div className="space-y-6">
      <PlainEnglishIntake onExtracted={handleIntakeExtracted} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/70">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          {lines.length} of {MAX_WORKLOAD_LINES} workload lines configured
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadExample}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Example workload
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Reset
          </button>
        </div>
      </div>

      {reviewState !== null && (
        <div
          role="status"
          className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <p className="font-semibold">Review these before we calculate</p>
          <p className="text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            Fields marked <span className="font-semibold">Inferred</span> were
            estimated from your description. Check the tooltip next to any badge,
            adjust values if needed, then click{" "}
            <span className="font-semibold">Calculate savings</span>.
          </p>
          {reviewState.assumptions.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-xs">
              {reviewState.assumptions.map((item, idx) => (
                <li key={`assumption-${idx}`}>{item}</li>
              ))}
            </ul>
          )}
          {reviewState.needsClarification.length > 0 && (
            <div className="pt-1 text-xs">
              <p className="font-semibold">Needs clarification:</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {reviewState.needsClarification.map((item, idx) => (
                  <li key={`clarify-${idx}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {snapshot.hadCorruptData && (
        <p
          role="status"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
        >
          Saved workload data was outdated or corrupted and was reset to
          defaults.
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError !== null && (
          <div
            role="alert"
            className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
          >
            {formError}
          </div>
        )}

        <div className="space-y-5">
          {lines.map((line, index) => (
            <WorkloadLineCard
              key={line.id}
              line={line}
              index={index}
              canRemove={lines.length > 1}
              canDuplicate={!atMaxLines}
              errors={lineErrors[line.id] ?? {}}
              onChange={handleUpdateLine}
              onDuplicate={() => handleDuplicateLine(line)}
              onRemove={() => handleRemoveLine(line.id)}
            />
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={atMaxLines}
            onClick={handleAddLine}
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {atMaxLines
              ? `Maximum ${MAX_WORKLOAD_LINES} lines reached`
              : "+ Add workload line"}
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-6 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            Calculate savings
          </button>
        </div>
      </form>

      {analysis !== null && (
        <section
          aria-live="polite"
          aria-label="Savings calculation output"
          className="space-y-4 rounded-xl border border-slate-300 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Engine Preview (Raw JSON)
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-semibold text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">
                Verdict: {analysis.efficiency}
              </span>
              {savedReport === null && (
                <button
                  type="button"
                  disabled={isSavingReport}
                  aria-busy={isSavingReport}
                  onClick={handleCreateShareableReport}
                  className="rounded-md bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  {isSavingReport
                    ? "Creating link..."
                    : "Create shareable report"}
                </button>
              )}
            </div>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-300">
            {analysis.summaryReason}
          </p>

          {saveReportError !== null && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            >
              {saveReportError}
            </p>
          )}

          {savedReport !== null && (
            <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
                  Shareable report ready
                </p>
                <Link
                  href={savedReport.reportUrl}
                  className="text-xs font-semibold text-indigo-700 underline underline-offset-4 hover:text-indigo-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-300"
                >
                  Open full report ({savedReport.reportUrl}) →
                </Link>
              </div>
              <LazyShareReportRow
                slug={savedReport.slug}
                annualTotalSavingsUsd={savedReport.annualTotalSavingsUsd}
              />
            </div>
          )}

          <pre className="max-h-[32rem] overflow-auto rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            <code>{JSON.stringify(analysis, null, 2)}</code>
          </pre>
        </section>
      )}
    </div>
  );
}
