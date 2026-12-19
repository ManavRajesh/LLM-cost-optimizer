import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  INTAKE_LLM_MODEL,
  INTAKE_MAX_TOKENS,
  INTAKE_TEMPERATURE,
  INTAKE_TIMEOUT_MS,
  callOpenAiIntakeLlm,
  type LlmClient,
  type LlmMessage,
} from "./client";
import { INTAKE_SYSTEM_PROMPT, buildIntakeUserPrompt } from "./prompts";
import { IntakeResultSchema, type IntakeResult } from "./schema";
import {
  WORST_CASE_INTAKE_RESERVE_USD,
  estimateIntakeCallCostUsd,
  reconcileDailySpend,
  recordSpend,
  reserveDailySpend,
} from "./spend";

export const MAX_INTAKE_DESCRIPTION_CHARS = 1_500;

export const IntakeRequestSchema = z.object({
  description: z
    .string({ error: "Description must be a string." })
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS.toLocaleString("en-US")} characters or fewer.`,
    )
    .refine((value) => value.trim().length > 0, {
      message: "Description is required.",
    }),
});

export type IntakeFailureCode =
  | "ai_disabled"
  | "missing_api_key"
  | "capacity"
  | "timeout"
  | "rate_limited"
  | "provider_error"
  | "invalid_response";

export type IntakeApiResult =
  | {
      ok: true;
      data: IntakeResult;
      usage: {
        inputTokens: number;
        outputTokens: number;
        estimatedCostUsd: number;
      };
    }
  | {
      ok: false;
      code: IntakeFailureCode;
      reason: string;
    };

export interface IntakeServiceDeps {
  llmClient?: LlmClient;
  recordSpendFn?: typeof recordSpend;
  reserveSpendFn?: typeof reserveDailySpend;
  reconcileSpendFn?: typeof reconcileDailySpend;
  supabase?: SupabaseClient | null;
  env?: NodeJS.ProcessEnv;
}

const FAILURE_MESSAGES: Record<IntakeFailureCode, string> = {
  ai_disabled:
    "AI plain-English intake is currently disabled. Please use the manual form.",
  missing_api_key:
    "AI intake is not configured on this server. Please enter your workload manually.",
  capacity: "capacity",
  timeout:
    "The AI parser timed out before completing. Please try again or use the manual form.",
  rate_limited:
    "AI intake is temporarily rate-limited. Please wait a moment or use the manual form.",
  provider_error:
    "The AI provider could not process the request. Please use the manual form.",
  invalid_response:
    "Could not reliably parse that description into workload fields. Please rephrase or use the manual form.",
};

function failResult(code: IntakeFailureCode): IntakeApiResult {
  return {
    ok: false,
    code,
    reason: FAILURE_MESSAGES[code],
  };
}

function parseAndValidateIntakeJson(
  rawText: string,
): { ok: true; data: IntakeResult } | { ok: false; errorSummary: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Malformed JSON syntax";
    return { ok: false, errorSummary: `JSON parse error: ${message}` };
  }

  const validated = IntakeResultSchema.safeParse(parsed);
  if (!validated.success) {
    const issues = validated.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    return { ok: false, errorSummary: `Schema validation errors: ${issues}` };
  }

  return { ok: true, data: validated.data };
}

/**
 * Executes server-side LLM intake parsing with AI_DISABLED gating, atomic daily
 * spend-cap reservation + reconciliation, hard timeout/bounds, and one
 * schema-validation retry.
 */
export async function runIntake(
  description: string,
  deps: IntakeServiceDeps = {},
): Promise<IntakeApiResult> {
  const env = deps.env ?? process.env;
  if (env.AI_DISABLED === "true") {
    return failResult("ai_disabled");
  }

  const apiKey = env.LLM_API_KEY?.trim();
  if (!apiKey || apiKey === "your_llm_api_key_here") {
    return failResult("missing_api_key");
  }

  const reserveFn = deps.reserveSpendFn ?? reserveDailySpend;
  const reconcileFn = deps.reconcileSpendFn ?? reconcileDailySpend;
  const reservation = await reserveFn(WORST_CASE_INTAKE_RESERVE_USD, {
    supabase: deps.supabase,
    env,
  });

  if (!reservation.allowed) {
    return failResult("capacity");
  }

  const llmClient = deps.llmClient ?? callOpenAiIntakeLlm;
  const logSpend = deps.recordSpendFn ?? recordSpend;
  let actualTotalCostUsd = 0;

  try {
    const baseMessages: LlmMessage[] = [
      { role: "system", content: INTAKE_SYSTEM_PROMPT },
      { role: "user", content: buildIntakeUserPrompt(description) },
    ];

    const firstCall = await llmClient({
      apiKey,
      model: INTAKE_LLM_MODEL,
      messages: baseMessages,
      timeoutMs: INTAKE_TIMEOUT_MS,
      maxTokens: INTAKE_MAX_TOKENS,
      temperature: INTAKE_TEMPERATURE,
    });

    if (!firstCall.ok) {
      return failResult(firstCall.kind);
    }

    const firstCostUsd = estimateIntakeCallCostUsd(
      INTAKE_LLM_MODEL,
      firstCall.inputTokens,
      firstCall.outputTokens,
    );
    actualTotalCostUsd += firstCostUsd;
    await logSpend(firstCostUsd, {
      model: INTAKE_LLM_MODEL,
      inputTokens: firstCall.inputTokens,
      outputTokens: firstCall.outputTokens,
      attempt: 1,
    });

    const firstValidation = parseAndValidateIntakeJson(firstCall.content);
    if (firstValidation.ok) {
      return {
        ok: true,
        data: firstValidation.data,
        usage: {
          inputTokens: firstCall.inputTokens,
          outputTokens: firstCall.outputTokens,
          estimatedCostUsd: firstCostUsd,
        },
      };
    }

    // Retry once on JSON parse or Zod schema failure with the validation error appended.
    const retryMessages: LlmMessage[] = [
      ...baseMessages,
      { role: "assistant", content: firstCall.content.slice(0, 4_000) },
      {
        role: "user",
        content: `Your previous response failed validation (${firstValidation.errorSummary}). Return ONLY a valid JSON object strictly matching the schema and allowed model IDs.`,
      },
    ];

    const retryCall = await llmClient({
      apiKey,
      model: INTAKE_LLM_MODEL,
      messages: retryMessages,
      timeoutMs: INTAKE_TIMEOUT_MS,
      maxTokens: INTAKE_MAX_TOKENS,
      temperature: INTAKE_TEMPERATURE,
    });

    if (!retryCall.ok) {
      return failResult(retryCall.kind);
    }

    const retryCostUsd = estimateIntakeCallCostUsd(
      INTAKE_LLM_MODEL,
      retryCall.inputTokens,
      retryCall.outputTokens,
    );
    actualTotalCostUsd += retryCostUsd;
    await logSpend(retryCostUsd, {
      model: INTAKE_LLM_MODEL,
      inputTokens: retryCall.inputTokens,
      outputTokens: retryCall.outputTokens,
      attempt: 2,
    });

    const retryValidation = parseAndValidateIntakeJson(retryCall.content);
    if (retryValidation.ok) {
      return {
        ok: true,
        data: retryValidation.data,
        usage: {
          inputTokens: firstCall.inputTokens + retryCall.inputTokens,
          outputTokens: firstCall.outputTokens + retryCall.outputTokens,
          estimatedCostUsd: firstCostUsd + retryCostUsd,
        },
      };
    }

    return failResult("invalid_response");
  } finally {
    await reconcileFn(reservation.reservedUsd, actualTotalCostUsd, {
      supabase: deps.supabase,
      env,
    });
  }
}
