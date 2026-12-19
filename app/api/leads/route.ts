import {
  CreateLeadRequestSchema,
  createServerLead,
} from "@/lib/leads/service";
import { RATE_LIMIT_RULES, checkRateLimit } from "@/lib/security/rate-limit";

/**
 * POST /api/leads
 * Enforces per-IP rate limiting (5/hr), validates lead submission with Zod,
 * normalizes email, suppresses honeypot bot traffic, and sends Resend email.
 */
export async function POST(request: Request): Promise<Response> {
  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.leads);
  if (!rateLimit.allowed) {
    return Response.json(
      {
        ok: false,
        error: "Too many requests. Please wait and try again later.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = CreateLeadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ??
      "Please check your details and try again.";
    return Response.json({ ok: false, error: message }, { status: 400 });
  }

  const outcome = await createServerLead(parsed.data);
  if (!outcome.ok) {
    return Response.json(
      { ok: false, error: outcome.error },
      { status: outcome.status },
    );
  }

  return Response.json(
    {
      ok: true,
      alreadySubmitted: outcome.alreadySubmitted,
      emailSent: outcome.emailSent,
      reportUrl: outcome.reportUrl,
    },
    { status: outcome.status },
  );
}
