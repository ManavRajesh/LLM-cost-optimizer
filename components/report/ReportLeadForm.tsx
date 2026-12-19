"use client";

import { useEffect, useId, useState } from "react";
import {
  LEAD_ROLES,
  LEAD_ROLE_LABELS,
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type LeadRole,
  type SpendBand,
} from "@/lib/leads/constants";

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ReportLeadFormProps {
  reportSlug: string;
}

type LeadSubmitStatus =
  | { kind: "idle" }
  | { kind: "submitting" }
  | {
      kind: "success";
      alreadySubmitted: boolean;
      emailSent: boolean;
      reportUrl: string;
    }
  | { kind: "error"; message: string };

/**
 * Lead capture form rendered after report results on /r/[slug], posting to
 * POST /api/leads with Zod client/server validation, honeypot protection, and
 * a copy-link fallback when Resend delivery fails.
 */
export function ReportLeadForm({ reportSlug }: ReportLeadFormProps) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState<"" | LeadRole>("");
  const [spendBand, setSpendBand] = useState<"" | SpendBand>("");
  const [website, setWebsite] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [status, setStatus] = useState<LeadSubmitStatus>({ kind: "idle" });
  const [copiedFallback, setCopiedFallback] = useState(false);

  const emailId = useId();
  const emailErrorId = useId();
  const companyId = useId();
  const roleId = useId();
  const spendId = useId();
  const honeypotId = useId();

  useEffect(() => {
    if (!copiedFallback) {
      return;
    }
    const timer = setTimeout(() => setCopiedFallback(false), 2500);
    return () => clearTimeout(timer);
  }, [copiedFallback]);

  async function handleCopyFallbackLink(reportUrl: string) {
    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${reportUrl}`
        : reportUrl;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedFallback(true);
      }
    } catch {
      // Ignore clipboard permission errors cleanly.
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    if (
      normalizedEmail.length === 0 ||
      normalizedEmail.length > 254 ||
      !SIMPLE_EMAIL_REGEX.test(normalizedEmail)
    ) {
      const msg =
        normalizedEmail.length === 0
          ? "Work email is required."
          : "Enter a valid email address.";
      setEmailError(msg);
      setStatus({ kind: "error", message: msg });
      return;
    }

    setEmailError(null);
    setCopiedFallback(false);
    setStatus({ kind: "submitting" });

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportSlug,
          email,
          company,
          role,
          spendBand,
          website,
        }),
      });

      const payload = (await response.json()) as
        | {
            ok: true;
            alreadySubmitted: boolean;
            emailSent?: boolean;
            reportUrl?: string;
          }
        | { ok: false; error?: string };

      if (!response.ok || !payload.ok) {
        setStatus({
          kind: "error",
          message:
            !payload.ok && payload.error
              ? payload.error
              : "Could not submit right now. Please try again.",
        });
        return;
      }

      setStatus({
        kind: "success",
        alreadySubmitted: payload.alreadySubmitted,
        emailSent: payload.emailSent ?? true,
        reportUrl: payload.reportUrl ?? `/r/${encodeURIComponent(reportSlug)}`,
      });
    } catch {
      setStatus({
        kind: "error",
        message: "Network error while saving your request. Please try again.",
      });
    }
  }

  const isSubmitting = status.kind === "submitting";

  return (
    <section
      id="get-report-followup"
      aria-labelledby="lead-form-heading"
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900"
    >
      <h2
        id="lead-form-heading"
        className="text-lg font-semibold text-stone-900 dark:text-stone-100"
      >
        Request a copy or Meterline capacity quote
      </h2>
      <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">
        Leave your work email to receive this audit breakdown and optional
        committed-capacity pricing for your models.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Honeypot field: hidden from users and assistive tech, catches automated bots */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
        >
          <label htmlFor={honeypotId}>Website</label>
          <input
            id={honeypotId}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor={emailId}
              className="mb-1 block text-sm font-medium text-stone-900 dark:text-stone-100"
            >
              Work email <span className="text-red-700 dark:text-red-400">*</span>
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              disabled={isSubmitting}
              aria-invalid={emailError !== null}
              aria-describedby={emailError !== null ? emailErrorId : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError !== null) {
                  setEmailError(null);
                }
                if (status.kind === "error") {
                  setStatus({ kind: "idle" });
                }
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
            {emailError !== null && (
              <p
                id={emailErrorId}
                role="alert"
                className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
              >
                {emailError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={companyId}
              className="mb-1 block text-sm font-medium text-stone-900 dark:text-stone-100"
            >
              Company (optional)
            </label>
            <input
              id={companyId}
              name="company"
              type="text"
              maxLength={120}
              autoComplete="organization"
              placeholder="Acme AI"
              value={company}
              disabled={isSubmitting}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            />
          </div>

          <div>
            <label
              htmlFor={roleId}
              className="mb-1 block text-sm font-medium text-stone-900 dark:text-stone-100"
            >
              Role (optional)
            </label>
            <select
              id={roleId}
              name="role"
              value={role}
              disabled={isSubmitting}
              onChange={(e) => setRole(e.target.value as "" | LeadRole)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              <option value="">Select role...</option>
              {LEAD_ROLES.map((item) => (
                <option key={item} value={item}>
                  {LEAD_ROLE_LABELS[item]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor={spendId}
              className="mb-1 block text-sm font-medium text-stone-900 dark:text-stone-100"
            >
              Monthly LLM spend band (optional)
            </label>
            <select
              id={spendId}
              name="spendBand"
              value={spendBand}
              disabled={isSubmitting}
              onChange={(e) => setSpendBand(e.target.value as "" | SpendBand)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
            >
              <option value="">Select spend band...</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div aria-live="polite" aria-atomic="true">
          {status.kind === "error" && emailError === null && (
            <p
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            >
              {status.message}
            </p>
          )}

          {status.kind === "success" && status.alreadySubmitted && (
            <p
              role="status"
              className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              We already have your request on file for this report.
            </p>
          )}

          {status.kind === "success" &&
            !status.alreadySubmitted &&
            status.emailSent && (
              <p
                role="status"
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                Thanks! We saved your request and emailed your report link.
              </p>
            )}

          {status.kind === "success" &&
            !status.alreadySubmitted &&
            !status.emailSent && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <div className="space-y-0.5">
                  <p className="font-medium">
                    Saved, but the email didn&apos;t send; here is your link
                  </p>
                  <p className="font-mono text-xs">{status.reportUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyFallbackLink(status.reportUrl)}
                  className="rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-amber-600 dark:bg-stone-900 dark:text-amber-100"
                >
                  {copiedFallback ? "Copied!" : "Copy link"}
                </button>
              </div>
            )}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
          >
            {isSubmitting ? "Submitting..." : "Send me the report"}
          </button>
        </div>
      </form>
    </section>
  );
}
