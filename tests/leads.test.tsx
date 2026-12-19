// @vitest-environment jsdom
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/leads/route";
import { ReportLeadForm } from "@/components/report/ReportLeadForm";
import {
  buildReportEmailContent,
  sendReportEmailViaResend,
  type ReportEmailSender,
} from "@/lib/email/resend";
import { analyzeWorkload } from "@/lib/engine";
import {
  CreateLeadRequestSchema,
  createServerLead,
  normalizeEmail,
} from "@/lib/leads/service";
import { getPublicReport } from "@/lib/reports/service";
import type { WorkloadLine } from "@/lib/types";

const SAMPLE_LINE: WorkloadLine = {
  provider: "openai",
  model: "gpt-6.3-astra",
  requestsPerMonth: 25_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "chat",
  qualityRequirement: "good enough is fine",
  repeatedPrefixShare: 0.4,
  batchableShare: 0.2,
};

function createLeadsMockSupabase(options: {
  reportId?: string | null;
  duplicateOnSecondInsert?: boolean;
}) {
  const insertedLeads: Array<Record<string, unknown>> = [];
  const seenKeys = new Set<string>();

  const client = {
    from: vi.fn((table: string) => {
      if (table === "reports") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data:
                  options.reportId === null
                    ? null
                    : {
                        id: options.reportId ?? "report-uuid-1",
                        total_monthly_current: 900,
                        total_monthly_optimised: 150,
                        annual_savings: 9000,
                      },
                error: null,
              })),
            })),
          })),
        };
      }

      if (table === "leads") {
        return {
          insert: vi.fn(async (row: Record<string, unknown>) => {
            const key = `${String(row.report_id)}::${String(row.email)}`;
            if (options.duplicateOnSecondInsert && seenKeys.has(key)) {
              return { error: { code: "23505", message: "duplicate key" } };
            }
            seenKeys.add(key);
            insertedLeads.push(row);
            return { error: null };
          }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    }),
  };

  return {
    client: client as unknown as SupabaseClient,
    insertedLeads,
  };
}

describe("leads service, POST /api/leads, Resend email, and ReportLeadForm", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("normalizes email and validates lead payloads with Zod", () => {
    expect(normalizeEmail("  CTO@Acme.AI  ")).toBe("cto@acme.ai");

    const parsed = CreateLeadRequestSchema.safeParse({
      reportSlug: "AbCdEf1234",
      email: "  CTO@Acme.AI  ",
      company: "  Acme Corp  ",
      role: "founder_cto",
      spendBand: "5k_25k",
      website: "",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("cto@acme.ai");
      expect(parsed.data.company).toBe("Acme Corp");
      expect(parsed.data.role).toBe("founder_cto");
      expect(parsed.data.spendBand).toBe("5k_25k");
    }

    expect(
      CreateLeadRequestSchema.safeParse({
        reportSlug: "AbCdEf1234",
        email: "not-an-email",
      }).success,
    ).toBe(false);

    expect(
      CreateLeadRequestSchema.safeParse({
        reportSlug: "AbCdEf1234",
        email: "cto@acme.ai",
        role: "invalid_role",
      }).success,
    ).toBe(false);
  });

  it("rejects invalid requests on POST /api/leads with 400 and handles unconfigured Supabase with 503", async () => {
    const badJson = await POST(
      new Request("http://localhost/api/leads", {
        method: "POST",
        body: "{bad",
      }),
    );
    expect(badJson.status).toBe(400);

    const badEmail = await POST(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportSlug: "AbCdEf1234",
          email: "invalid",
        }),
      }),
    );
    expect(badEmail.status).toBe(400);

    vi.stubEnv("SUPABASE_URL", "https://your-project-ref.supabase.co");
    vi.stubEnv(
      "SUPABASE_SERVICE_ROLE_KEY",
      "your_supabase_service_role_key_here",
    );

    const unconfigured = await POST(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportSlug: "AbCdEf1234",
          email: "cto@acme.ai",
        }),
      }),
    );
    expect(unconfigured.status).toBe(503);
  });

  it("enforces idempotency per (report_id, email), suppresses honeypot bots, and sends email once", async () => {
    const mock = createLeadsMockSupabase({
      reportId: "rep-123",
      duplicateOnSecondInsert: true,
    });
    const sendEmailSpy = vi.fn<ReportEmailSender>(async () => ({ sent: true }));

    // Honeypot filled -> succeeds silently without touching DB or sending email
    const botPayload = CreateLeadRequestSchema.parse({
      reportSlug: "AbCdEf1234",
      email: "bot@spam.example",
      website: "https://spam.example",
    });
    const botOutcome = await createServerLead(botPayload, {
      supabase: mock.client,
      sendEmail: sendEmailSpy,
    });
    expect(botOutcome).toEqual({
      ok: true,
      status: 200,
      alreadySubmitted: true,
      emailSent: false,
      reportUrl: "/r/AbCdEf1234",
    });
    expect(mock.insertedLeads).toHaveLength(0);
    expect(sendEmailSpy).not.toHaveBeenCalled();

    // First real submission -> 201 created + sends email
    const firstPayload = CreateLeadRequestSchema.parse({
      reportSlug: "AbCdEf1234",
      email: "  Founder@Acme.ai ",
      company: "Acme",
      role: "founder_cto",
      spendBand: "5k_25k",
      website: "",
    });
    const firstOutcome = await createServerLead(firstPayload, {
      supabase: mock.client,
      sendEmail: sendEmailSpy,
    });
    expect(firstOutcome).toEqual({
      ok: true,
      status: 201,
      alreadySubmitted: false,
      emailSent: true,
      reportUrl: "/r/AbCdEf1234",
    });
    expect(mock.insertedLeads).toHaveLength(1);
    expect(mock.insertedLeads[0]?.email).toBe("founder@acme.ai");
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
    expect(sendEmailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "founder@acme.ai",
        slug: "AbCdEf1234",
        annualSavingsUsd: 9000,
      }),
    );

    // Duplicate -> 200 idempotent, skips duplicate email
    const dupPayload = CreateLeadRequestSchema.parse({
      reportSlug: "AbCdEf1234",
      email: "FOUNDER@ACME.AI",
      website: "",
    });
    const dupOutcome = await createServerLead(dupPayload, {
      supabase: mock.client,
      sendEmail: sendEmailSpy,
    });
    expect(dupOutcome).toEqual({
      ok: true,
      status: 200,
      alreadySubmitted: true,
      emailSent: false,
      reportUrl: "/r/AbCdEf1234",
    });
    expect(mock.insertedLeads).toHaveLength(1);
    expect(sendEmailSpy).toHaveBeenCalledTimes(1);
  });

  it("still saves the lead when email sending fails or throws", async () => {
    const mock = createLeadsMockSupabase({ reportId: "rep-456" });
    const throwingSender: ReportEmailSender = async () => {
      throw new Error("Resend outage");
    };

    const payload = CreateLeadRequestSchema.parse({
      reportSlug: "AbCdEf1234",
      email: "eng@acme.ai",
    });
    const outcome = await createServerLead(payload, {
      supabase: mock.client,
      sendEmail: throwingSender,
    });

    expect(mock.insertedLeads).toHaveLength(1);
    expect(outcome).toEqual({
      ok: true,
      status: 201,
      alreadySubmitted: false,
      emailSent: false,
      reportUrl: "/r/AbCdEf1234",
    });
  });

  it("builds HTML + text report emails with NEXT_PUBLIC_SITE_URL and handles mocked Resend fetch responses", async () => {
    const content = buildReportEmailContent({
      to: "eng@acme.ai",
      slug: "ShareSlug1",
      monthlyBaselineUsd: 900,
      monthlyOptimizedUsd: 150,
      annualSavingsUsd: 9000,
      siteUrl: "https://cost.meterline.ai/",
    });
    expect(content.reportUrl).toBe("https://cost.meterline.ai/r/ShareSlug1");
    expect(content.text).toContain("$9,000.00/yr");
    expect(content.text).toContain("unsubscribe");
    expect(content.html).toContain("https://cost.meterline.ai/r/ShareSlug1");
    expect(content.html).toContain("$9,000.00/yr");

    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ id: "email-1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const sentOk = await sendReportEmailViaResend(
      {
        to: "eng@acme.ai",
        slug: "ShareSlug1",
        monthlyBaselineUsd: 900,
        monthlyOptimizedUsd: 150,
        annualSavingsUsd: 9000,
      },
      {
        NODE_ENV: "test",
        RESEND_API_KEY: "re_live_mock_key",
        RESEND_FROM_EMAIL: "Meterline <reports@mail.meterline.ai>",
        NEXT_PUBLIC_SITE_URL: "https://cost.meterline.ai",
      },
    );
    expect(sentOk).toEqual({ sent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Domain unverified", { status: 403 })),
    );
    const sentFail = await sendReportEmailViaResend(
      {
        to: "eng@acme.ai",
        slug: "ShareSlug1",
        monthlyBaselineUsd: 900,
        monthlyOptimizedUsd: 150,
        annualSavingsUsd: 9000,
      },
      {
        NODE_ENV: "test",
        RESEND_API_KEY: "re_live_mock_key",
        RESEND_FROM_EMAIL: "Meterline <reports@mail.meterline.ai>",
      },
    );
    expect(sentFail).toEqual({ sent: false });
  });

  it("returns 404 when reportSlug does not exist and never exposes lead fields via getPublicReport", async () => {
    const missingMock = createLeadsMockSupabase({ reportId: null });
    const payload = CreateLeadRequestSchema.parse({
      reportSlug: "MissingSlug1",
      email: "cto@acme.ai",
    });
    const missingOutcome = await createServerLead(payload, {
      supabase: missingMock.client,
    });
    expect(missingOutcome).toEqual({
      ok: false,
      status: 404,
      error: "Report not found.",
    });

    const analysis = analyzeWorkload([SAMPLE_LINE]);
    const reportClient = {
      from: vi.fn((table: string) => {
        expect(table).toBe("reports");
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi.fn(async () => ({
                data: {
                  slug: "AbCdEf1234",
                  created_at: "2026-12-18T16:05:00.000Z",
                  input: { lines: [SAMPLE_LINE] },
                  result: analysis,
                  total_monthly_current: analysis.monthlyBaselineUsd,
                  total_monthly_optimised: analysis.monthlyOptimizedUsd,
                  annual_savings: analysis.annualTotalSavingsUsd,
                  email: "founder@acme.ai",
                  company: "Acme AI",
                },
                error: null,
              })),
            })),
          })),
        };
      }),
    } as unknown as SupabaseClient;

    const publicReport = await getPublicReport("AbCdEf1234", {
      supabase: reportClient,
    });
    const json = JSON.stringify(publicReport);
    expect(json).not.toContain("founder@acme.ai");
    expect(json).not.toContain("Acme AI");
  });

  it("renders ReportLeadForm validation, email-sent success, email-failed copy fallback, duplicate, and error states", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", {
      clipboard: { writeText },
    });

    render(<ReportLeadForm reportSlug="AbCdEf1234" />);

    const emailInput = screen.getByLabelText(/Work email/i);
    const submitButton = screen.getByRole("button", {
      name: /Send me the report/i,
    });

    // Invalid email shows inline error and does not fetch
    fireEvent.change(emailInput, { target: { value: "bad-email" } });
    fireEvent.click(submitButton);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    // 1. Lead saved + email sent
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          alreadySubmitted: false,
          emailSent: true,
          reportUrl: "/r/AbCdEf1234",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );

    fireEvent.change(emailInput, { target: { value: "lead@acme.ai" } });
    fireEvent.change(screen.getByLabelText(/Company \(optional\)/i), {
      target: { value: "Acme AI" },
    });
    fireEvent.change(screen.getByLabelText(/Role \(optional\)/i), {
      target: { value: "founder_cto" },
    });
    fireEvent.change(
      screen.getByLabelText(/Monthly LLM spend band \(optional\)/i),
      { target: { value: "5k_25k" } },
    );
    fireEvent.click(submitButton);

    expect(
      await screen.findByText(/Thanks! We saved your request and emailed/i),
    ).toBeTruthy();

    // 2. Lead saved + email failed -> exact fallback message + Copy link button
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          alreadySubmitted: false,
          emailSent: false,
          reportUrl: "/r/AbCdEf1234",
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      ),
    );
    fireEvent.click(submitButton);

    expect(
      await screen.findByText(
        /Saved, but the email didn't send; here is your link/i,
      ),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Copy link/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/r/AbCdEf1234`,
      );
      expect(screen.getByRole("button", { name: "Copied!" })).toBeTruthy();
    });

    // 3. Duplicate submission response renders idempotent confirmation
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: true, alreadySubmitted: true, emailSent: false }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    fireEvent.click(submitButton);
    expect(
      await screen.findByText(
        /We already have your request on file for this report/i,
      ),
    ).toBeTruthy();

    // 4. Server error renders clean alert
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, error: "Lead capture is unavailable." }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );
    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Lead capture is unavailable.",
      );
    });
  });
});
