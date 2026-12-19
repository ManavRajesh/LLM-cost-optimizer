import { IntakeRequestSchema, runIntake } from "@/lib/intake/service";
import { RATE_LIMIT_RULES, checkRateLimit } from "@/lib/security/rate-limit";

/**
 * POST /api/intake
 * Enforces per-IP rate limiting (5/hr), 1,500-char body bounds, daily LLM
 * spend cap reservation/reconciliation, and structured fallback responses.
 */
export async function POST(request: Request): Promise<Response> {
  const rateLimit = await checkRateLimit(request, RATE_LIMIT_RULES.intake);
  if (!rateLimit.allowed) {
    return Response.json(
      {
        ok: false,
        code: "rate_limited",
        reason: "Too many requests. Please wait and try again later.",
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

  const parsed = IntakeRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Invalid workload description.";
    return Response.json({ ok: false, error: message }, { status: 400 });
  }

  const result = await runIntake(parsed.data.description);
  return Response.json(result, { status: 200 });
}
