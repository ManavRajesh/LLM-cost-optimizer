import {
  CreateReportRequestSchema,
  createServerReport,
} from "@/lib/reports/service";
import { RATE_LIMIT_RULES, checkRateLimit } from "@/lib/security/rate-limit";

/**
 * POST /api/reports
 * Enforces per-IP rate limiting (20/hr), validates workload lines with Zod,
 * runs the deterministic engine on the server, and returns the shareable slug.
 */
export async function POST(request: Request): Promise<Response> {
  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.reports);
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

  const parsed = CreateReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid workload payload.";
    return Response.json({ ok: false, error: message }, { status: 400 });
  }

  const outcome = await createServerReport(parsed.data);
  if (!outcome.ok) {
    return Response.json(
      { ok: false, error: outcome.error },
      { status: outcome.status },
    );
  }

  return Response.json(
    {
      ok: true,
      slug: outcome.slug,
      reportUrl: outcome.reportUrl,
    },
    { status: 201 },
  );
}
