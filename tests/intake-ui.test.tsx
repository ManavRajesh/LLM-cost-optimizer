// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as intakeRoutePost } from "@/app/api/intake/route";
import { INTAKE_FALLBACK_MESSAGE } from "@/components/PlainEnglishIntake";
import { WorkloadOptimizerForm } from "@/components/WorkloadOptimizerForm";
import type { IntakeResult } from "@/lib/intake/schema";
import { WORKLOAD_STORAGE_KEY } from "@/lib/workload-form";

const MOCK_INTAKE_DATA: IntakeResult = {
  lines: [
    {
      label: "Support chat",
      provider: "openai",
      model: {
        value: "gpt-6.2-sol",
        source: "inferred",
        note: "Mapped GPT-4-class to mid-tier gpt-6.2-sol.",
      },
      requestsPerMonth: {
        value: 80_000,
        source: "stated",
      },
      avgInputTokens: {
        value: 2_500,
        source: "inferred",
        note: "Estimated 1,500 system prompt + 1,000 user/history tokens.",
      },
      avgOutputTokens: {
        value: 400,
        source: "inferred",
        note: "Typical multi-sentence support reply.",
      },
      taskType: {
        value: "chat",
        source: "stated",
      },
      qualityRequirement: {
        value: "good enough is fine",
        source: "inferred",
        note: "Defaulted for standard customer support.",
      },
      repeatedPrefixShare: {
        value: 0.6,
        source: "inferred",
        note: "1,500 / 2,500 input tokens are shared system prompt.",
      },
      batchableShare: {
        value: 0,
        source: "inferred",
        note: "Real-time chat is not batchable.",
      },
    },
  ],
  assumptions: ["Assumed 2,500 input tokens per support chat turn."],
  needsClarification: ["Confirm whether support answers require Tier 1 quality."],
};

describe("WorkloadOptimizerForm plain-English intake UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("extracts lines into the editable form with inferred badges and review banner, and only calculates on submit", async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchPromise = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(() => fetchPromise),
    );

    render(<WorkloadOptimizerForm />);

    const textarea = screen.getByLabelText(
      /Describe your workload in plain English/i,
    );
    fireEvent.change(textarea, {
      target: {
        value: "80k GPT-4-class customer support chats/month with 1.5k system prompt",
      },
    });

    const parseButton = screen.getByRole("button", {
      name: /Pre-fill from description/i,
    });
    fireEvent.click(parseButton);

    expect(
      screen.getByRole("button", { name: /Parsing workload/i }),
    ).toBeTruthy();

    resolveFetch(
      new Response(
        JSON.stringify({
          ok: true,
          data: MOCK_INTAKE_DATA,
          usage: { inputTokens: 500, outputTokens: 200, estimatedCostUsd: 0.00015 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Review these before we calculate/i),
      ).toBeTruthy();
    });

    // Engine has NOT run yet before user clicks Calculate savings.
    expect(screen.queryByText(/Engine Preview \(Raw JSON\)/i)).toBeNull();

    // Extracted values populate the same editable manual form.
    const requestsInput = screen.getByLabelText(
      /Requests per month/i,
    ) as HTMLInputElement;
    expect(requestsInput.value).toBe("80000");

    // Inferred fields show Inferred badges and tooltip explanations.
    const inferredButtons = screen.getAllByRole("button", {
      name: /Why .* was inferred/i,
    });
    expect(inferredButtons.length).toBe(6);

    const modelTooltipTrigger = screen.getByRole("button", {
      name: /Why Current model was inferred/i,
    });
    fireEvent.click(modelTooltipTrigger);
    expect(
      screen.getByText(/Mapped GPT-4-class to mid-tier gpt-6.2-sol/i),
    ).toBeTruthy();

    // Editing an inferred field clears its Inferred badge.
    const avgInput = screen.getByLabelText(
      /Avg input tokens \/ request/i,
    ) as HTMLInputElement;
    fireEvent.change(avgInput, { target: { value: "3000" } });
    expect(
      screen.getAllByRole("button", { name: /Why .* was inferred/i }).length,
    ).toBe(5);

    // Persisted to localStorage safely.
    expect(window.localStorage.getItem(WORKLOAD_STORAGE_KEY)).toContain("3000");

    // Clicking Calculate savings runs the deterministic engine.
    fireEvent.click(screen.getByRole("button", { name: /Calculate savings/i }));
    await waitFor(() => {
      expect(screen.getByText(/Engine Preview \(Raw JSON\)/i)).toBeTruthy();
    });
  });

  it("shows calm fallback message when AI_DISABLED=true and keeps manual form fully usable", async () => {
    vi.stubEnv("AI_DISABLED", "true");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) =>
        intakeRoutePost(
          new Request("http://localhost/api/intake", {
            method: init?.method ?? "POST",
            headers: init?.headers,
            body: init?.body,
          }),
        ),
      ),
    );

    render(<WorkloadOptimizerForm />);

    const textarea = screen.getByLabelText(
      /Describe your workload in plain English/i,
    );
    fireEvent.change(textarea, {
      target: { value: "100k chat requests on Claude Sonnet" },
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Pre-fill from description/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(INTAKE_FALLBACK_MESSAGE)).toBeTruthy();
    });

    // Manual form remains usable and calculates savings cleanly.
    fireEvent.click(screen.getByRole("button", { name: /Calculate savings/i }));
    await waitFor(() => {
      expect(screen.getByText(/Engine Preview \(Raw JSON\)/i)).toBeTruthy();
    });
  });

  it("shows the calm fallback message on network/500 errors too", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Server error", { status: 500 })),
    );

    render(<WorkloadOptimizerForm />);

    fireEvent.change(
      screen.getByLabelText(/Describe your workload in plain English/i),
      { target: { value: "20k RAG queries/month" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Pre-fill from description/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(INTAKE_FALLBACK_MESSAGE)).toBeTruthy();
    });
  });
});
