import { MICRO_DOLLARS_PER_USD } from "./constants";

/**
 * Converts integer micro-dollars ($1e-6) to USD, rounded to 6 decimal places
 * so decimal representation stays clean without floating-point representation drift.
 */
export function microsToUsd(micros: number): number {
  return Math.round(micros) / MICRO_DOLLARS_PER_USD;
}

/**
 * Converts USD to nearest integer micro-dollars ($1e-6).
 */
export function usdToMicros(usd: number): number {
  return Math.round(usd * MICRO_DOLLARS_PER_USD);
}

/**
 * Formats integer micro-dollars as a compact USD currency string for deterministic templates.
 */
export function formatMicrosAsUsd(micros: number): string {
  const usd = microsToUsd(micros);
  if (usd > 0 && usd < 0.01) {
    return `$${usd.toFixed(4)}`;
  }
  return `$${usd.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
