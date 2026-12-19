import { randomInt } from "node:crypto";
import { z } from "zod";

const SLUG_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
export const DEFAULT_REPORT_SLUG_LENGTH = 10;

export const ReportSlugSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,32}$/, "Invalid report slug.");

/**
 * Generates a cryptographically random URL-safe report slug (default 10 chars, ~60 bits entropy).
 */
export function generateReportSlug(
  length = DEFAULT_REPORT_SLUG_LENGTH,
): string {
  let slug = "";
  for (let i = 0; i < length; i++) {
    slug += SLUG_ALPHABET[randomInt(0, SLUG_ALPHABET.length)];
  }
  return slug;
}
