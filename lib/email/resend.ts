import { formatMicrosAsUsd, usdToMicros } from "@/lib/engine";

const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_TIMEOUT_MS = 8_000;
const PLACEHOLDER_API_KEY = "re_your_resend_api_key_here";
const PLACEHOLDER_FROM = "Meterline <reports@yourdomain.com>";

export interface ReportEmailInput {
  to: string;
  slug: string;
  monthlyBaselineUsd: number;
  monthlyOptimizedUsd: number;
  annualSavingsUsd: number;
  siteUrl?: string;
}

export interface SendReportEmailResult {
  sent: boolean;
}

export type ReportEmailSender = (
  input: ReportEmailInput,
) => Promise<SendReportEmailResult>;

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatUsd(usd: number): string {
  return formatMicrosAsUsd(usdToMicros(usd));
}

/**
 * Builds plain-text and clean HTML email bodies with report URL, headline
 * savings, and an unsubscribe/contact line.
 */
export function buildReportEmailContent(input: ReportEmailInput): {
  subject: string;
  reportUrl: string;
  text: string;
  html: string;
} {
  const baseUrl = (
    input.siteUrl ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  )
    .trim()
    .replace(/\/+$/, "");

  const reportUrl = `${baseUrl}/r/${encodeURIComponent(input.slug)}`;
  const baseline = formatUsd(input.monthlyBaselineUsd);
  const optimized = formatUsd(input.monthlyOptimizedUsd);
  const annualSavings = formatUsd(input.annualSavingsUsd);

  const hasSavings = input.annualSavingsUsd > 0;
  const subject = hasSavings
    ? `Your LLM Cost Report: Save up to ${annualSavings}/yr`
    : "Your LLM Cost Report from Meterline";

  const headlineText = hasSavings
    ? `Estimated annual savings: ${annualSavings}/yr (from ${baseline}/mo down to ${optimized}/mo).`
    : `Your current stack (${baseline}/mo) is already running efficiently with $0.00/yr in additional model savings.`;

  const contactLine =
    "Questions or want to unsubscribe from future price-drop notes? Reply to this email or write to founders@meterline.example.";

  const text = [
    "Meterline — LLM Cost Optimization Report",
    "",
    headlineText,
    "",
    `View your full shareable report: ${reportUrl}`,
    "",
    contactLine,
  ].join("\n");

  const safeUrl = escapeHtml(reportUrl);
  const safeHeadline = escapeHtml(headlineText);
  const safeContact = escapeHtml(contactLine);

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1c1917; background-color: #fafaf9; margin: 0; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e7e5e4; border-radius: 12px; padding: 24px;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #4338ca;">Meterline</p>
      <h1 style="margin: 0 0 12px; font-size: 20px; line-height: 1.3; color: #1c1917;">Your LLM Cost Optimization Report</h1>
      <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.5; color: #292524;">${safeHeadline}</p>
      <p style="margin: 0 0 20px;">
        <a href="${safeUrl}" style="display: inline-block; background-color: #4338ca; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 10px 18px; border-radius: 8px;">View your report</a>
      </p>
      <p style="margin: 0 0 16px; font-size: 13px; color: #57534e; word-break: break-all;">Or copy this link: <a href="${safeUrl}" style="color: #4338ca;">${safeUrl}</a></p>
      <hr style="border: 0; border-top: 1px solid #e7e5e4; margin: 20px 0;" />
      <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #57534e;">${safeContact}</p>
    </div>
  </body>
</html>`;

  return { subject, reportUrl, text, html };
}

/**
 * Sends a report email via Resend REST API with a hard timeout.
 * Never throws; returns { sent: false } if unconfigured or delivery fails.
 */
export async function sendReportEmailViaResend(
  input: ReportEmailInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SendReportEmailResult> {
  const apiKey = env.RESEND_API_KEY?.trim();
  const fromEmail = env.RESEND_FROM_EMAIL?.trim();

  if (
    !apiKey ||
    apiKey === PLACEHOLDER_API_KEY ||
    !fromEmail ||
    fromEmail === PLACEHOLDER_FROM
  ) {
    return { sent: false };
  }

  const { subject, text, html } = buildReportEmailContent({
    ...input,
    siteUrl: input.siteUrl ?? env.NEXT_PUBLIC_SITE_URL,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, EMAIL_TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.to],
        subject,
        text,
        html,
      }),
      signal: controller.signal,
    });

    return { sent: response.ok };
  } catch {
    return { sent: false };
  } finally {
    clearTimeout(timer);
  }
}
