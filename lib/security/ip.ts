import { createHash } from "node:crypto";
import { isIP } from "node:net";

/**
 * Safely extracts the client IP from serverless proxy headers without trusting
 * client-spoofable leftmost `x-forwarded-for` entries.
 *
 * Priority:
 * 1. `x-vercel-forwarded-for` (set by Vercel Edge Network, overwrites client header)
 * 2. `cf-connecting-ip` (Cloudflare edge IP)
 * 3. `x-real-ip` (reverse proxy single IP)
 * 4. Rightmost valid IP in `x-forwarded-for` (appended by the outermost trusted proxy)
 */
export function extractClientIp(headers: Headers): string {
  const directHeaders = [
    "x-vercel-forwarded-for",
    "cf-connecting-ip",
    "x-real-ip",
  ];

  for (const name of directHeaders) {
    const raw = headers.get(name)?.trim();
    if (raw && isIP(raw) !== 0) {
      return raw;
    }
  }

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter((part) => isIP(part) !== 0);
    // Use rightmost IP appended by the trusted proxy; leftmost entries are client-spoofable.
    const rightmost = parts[parts.length - 1];
    if (rightmost !== undefined) {
      return rightmost;
    }
  }

  return "unknown";
}

/**
 * Hashes an IP + route prefix with SHA-256 so raw IP PII is never persisted in Postgres.
 */
export function buildRateLimitKey(route: string, clientIp: string): string {
  const digest = createHash("sha256")
    .update(`${route}:${clientIp}`)
    .digest("hex")
    .slice(0, 24);
  return `${route}:${digest}`;
}
