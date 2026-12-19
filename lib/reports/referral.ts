import { ReportSlugSchema } from "./slug";

export const REFERRAL_STORAGE_KEY = "llm-cost-optimizer:ref-slug";

/**
 * Reads `?ref=<slug>` from a URL search string, validates it as a report slug,
 * and persists it to sessionStorage so referral attribution survives reloads.
 */
export function captureReferralFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const rawRef = params.get("ref");
  if (rawRef === null) {
    return null;
  }

  const parsed = ReportSlugSchema.safeParse(rawRef.trim());
  if (!parsed.success) {
    return null;
  }

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(REFERRAL_STORAGE_KEY, parsed.data);
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }

  return parsed.data;
}

/**
 * Returns the stored referral slug from the current session or URL query string.
 */
export function readReferralSlug(): string | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  const fromUrl = captureReferralFromSearch(window.location.search);
  if (fromUrl !== null) {
    return fromUrl;
  }

  try {
    const stored = window.sessionStorage.getItem(REFERRAL_STORAGE_KEY);
    if (stored === null) {
      return undefined;
    }
    const parsed = ReportSlugSchema.safeParse(stored);
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
