import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  sendReportEmailViaResend,
  type ReportEmailSender,
} from "@/lib/email/resend";
import { ReportSlugSchema } from "@/lib/reports/slug";
import {
  createSupabaseServerClient,
  getSupabaseServerConfig,
} from "@/lib/supabase/server";

import {
  LEAD_ROLES,
  LEAD_ROLE_LABELS,
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type LeadRole,
  type SpendBand,
} from "./constants";

export {
  LEAD_ROLES,
  LEAD_ROLE_LABELS,
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type LeadRole,
  type SpendBand,
};

/**
 * Normalizes an email address for storage and idempotent duplicate detection.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .max(max)
    .transform((val) => {
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : undefined;
    })
    .optional();

export const CreateLeadRequestSchema = z.object({
  reportSlug: ReportSlugSchema,
  email: z
    .string({ error: "Work email is required." })
    .transform(normalizeEmail)
    .pipe(
      z
        .string()
        .min(1, "Work email is required.")
        .max(254, "Email address is too long.")
        .email("Enter a valid email address."),
    ),
  company: optionalTrimmedString(120),
  role: z
    .union([z.literal(""), z.enum(LEAD_ROLES)])
    .transform((val) => (val === "" ? undefined : val))
    .optional(),
  spendBand: z
    .union([z.literal(""), z.enum(SPEND_BANDS)])
    .transform((val) => (val === "" ? undefined : val))
    .optional(),
  /** Honeypot field: real users leave this blank; bots fill it. */
  website: z.string().max(200).optional(),
});

export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;

export interface LeadsServiceDeps {
  supabase?: SupabaseClient;
  sendEmail?: ReportEmailSender;
  env?: NodeJS.ProcessEnv;
}

export type CreateLeadOutcome =
  | {
      ok: true;
      status: 200 | 201;
      alreadySubmitted: boolean;
      emailSent: boolean;
      reportUrl: string;
    }
  | {
      ok: false;
      status: 404 | 500 | 503;
      error: string;
    };

function getClientOrNull(deps: LeadsServiceDeps): SupabaseClient | null {
  if (deps.supabase !== undefined) {
    return deps.supabase;
  }
  const env = deps.env ?? process.env;
  if (getSupabaseServerConfig(env) === null) {
    return null;
  }
  return createSupabaseServerClient(env);
}

/**
 * Persists a lead on the server with normalized email and (report_id, email)
 * idempotency, then sends the report summary email via Resend. Email failure
 * never rolls back or fails the saved lead.
 */
export async function createServerLead(
  payload: CreateLeadRequest,
  deps: LeadsServiceDeps = {},
): Promise<CreateLeadOutcome> {
  const reportUrl = `/r/${encodeURIComponent(payload.reportSlug)}`;

  if (payload.website !== undefined && payload.website.trim().length > 0) {
    return {
      ok: true,
      status: 200,
      alreadySubmitted: true,
      emailSent: false,
      reportUrl,
    };
  }

  const client = getClientOrNull(deps);
  if (client === null) {
    return {
      ok: false,
      status: 503,
      error: "Lead capture is not configured on this server.",
    };
  }

  const { data: reportRow, error: lookupError } = await client
    .from("reports")
    .select(
      "id, total_monthly_current, total_monthly_optimised, annual_savings",
    )
    .eq("slug", payload.reportSlug)
    .maybeSingle();

  if (lookupError !== null) {
    return {
      ok: false,
      status: 500,
      error: "Unable to verify report right now. Please try again.",
    };
  }

  if (reportRow === null || typeof reportRow.id !== "string") {
    return {
      ok: false,
      status: 404,
      error: "Report not found.",
    };
  }

  const { error: insertError } = await client.from("leads").insert({
    report_id: reportRow.id,
    email: payload.email,
    company: payload.company ?? null,
    role: payload.role ?? null,
    spend_band: payload.spendBand ?? null,
  });

  if (insertError !== null) {
    // Idempotent on duplicate (report_id, email); skip re-sending email.
    if (insertError.code === "23505") {
      return {
        ok: true,
        status: 200,
        alreadySubmitted: true,
        emailSent: false,
        reportUrl,
      };
    }

    return {
      ok: false,
      status: 500,
      error: "Could not save your request right now. Please try again.",
    };
  }

  const env = deps.env ?? process.env;
  const sendEmail =
    deps.sendEmail ?? ((input) => sendReportEmailViaResend(input, env));

  let emailSent = false;
  try {
    const emailResult = await sendEmail({
      to: payload.email,
      slug: payload.reportSlug,
      monthlyBaselineUsd: Number(reportRow.total_monthly_current) || 0,
      monthlyOptimizedUsd: Number(reportRow.total_monthly_optimised) || 0,
      annualSavingsUsd: Number(reportRow.annual_savings) || 0,
      siteUrl: env.NEXT_PUBLIC_SITE_URL,
    });
    emailSent = emailResult.sent;
  } catch {
    emailSent = false;
  }

  return {
    ok: true,
    status: 201,
    alreadySubmitted: false,
    emailSent,
    reportUrl,
  };
}
