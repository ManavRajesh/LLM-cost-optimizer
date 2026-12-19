import type { ModelId } from "@/lib/types";

export const INTAKE_LLM_MODEL: ModelId = "gpt-6-luna";
export const INTAKE_TIMEOUT_MS = 12_000;
export const INTAKE_MAX_TOKENS = 1_500;
export const INTAKE_TEMPERATURE = 0;

const DEFAULT_OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LlmCallInput {
  apiKey: string;
  model: ModelId;
  messages: LlmMessage[];
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
}

export type LlmCallOutcome =
  | {
      ok: true;
      content: string;
      inputTokens: number;
      outputTokens: number;
    }
  | {
      ok: false;
      kind: "timeout" | "rate_limited" | "provider_error";
    };

export type LlmClient = (input: LlmCallInput) => Promise<LlmCallOutcome>;

interface OpenAiChatResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

/**
 * Calls an OpenAI-compatible chat completions endpoint with JSON output mode,
 * temperature 0, capped max_tokens, and a hard AbortController timeout.
 * Never returns raw provider error text to callers.
 */
export async function callOpenAiIntakeLlm(
  input: LlmCallInput,
): Promise<LlmCallOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, input.timeoutMs);

  const endpoint =
    process.env.LLM_API_BASE_URL?.trim() || DEFAULT_OPENAI_CHAT_URL;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify({
        model: input.model,
        messages: input.messages,
        temperature: input.temperature,
        max_tokens: input.maxTokens,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      return { ok: false, kind: "rate_limited" };
    }

    if (!response.ok) {
      return { ok: false, kind: "provider_error" };
    }

    const payload = (await response.json()) as OpenAiChatResponse;
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      return { ok: false, kind: "provider_error" };
    }

    const inputTokens =
      typeof payload.usage?.prompt_tokens === "number" &&
      Number.isFinite(payload.usage.prompt_tokens)
        ? Math.max(0, Math.round(payload.usage.prompt_tokens))
        : 0;
    const outputTokens =
      typeof payload.usage?.completion_tokens === "number" &&
      Number.isFinite(payload.usage.completion_tokens)
        ? Math.max(0, Math.round(payload.usage.completion_tokens))
        : 0;

    return {
      ok: true,
      content,
      inputTokens,
      outputTokens,
    };
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, kind: "timeout" };
    }
    return { ok: false, kind: "provider_error" };
  } finally {
    clearTimeout(timer);
  }
}
