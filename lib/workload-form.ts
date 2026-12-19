import { z } from "zod";
import { MODEL_LIST, MODEL_PRICING } from "@/data/pricing";
import type { IntakeWorkloadLine } from "@/lib/intake/schema";
import {
  MODEL_IDS,
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WorkloadLineSchema,
  type ModelId,
  type ModelPricing,
  type Provider,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/types";

export const MAX_WORKLOAD_LINES = 10;
export const WORKLOAD_STORAGE_KEY = "llm-cost-optimizer:workload:v1";
export const WORKLOAD_STORAGE_VERSION = 1;

export type WorkloadLineField =
  | "label"
  | "provider"
  | "model"
  | "requestsPerMonth"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixShare"
  | "batchableShare";

export type InferredFieldMap = Partial<
  Record<WorkloadLineField, { note?: string }>
>;

export interface WorkloadLineDraft {
  id: string;
  label: string;
  provider: Provider;
  model: ModelId;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: number;
  batchableShare: number;
  inferredFields?: InferredFieldMap;
}

export type LineFieldErrors = Partial<Record<WorkloadLineField, string>>;

export interface WorkloadValidationResult {
  success: boolean;
  data: WorkloadLine[];
  formError: string | null;
  lineErrors: Record<string, LineFieldErrors>;
}

export const QUALITY_REQUIREMENT_DETAILS: Record<
  QualityRequirement,
  { title: string; helper: string }
> = {
  "must stay frontier": {
    title: "Must stay frontier",
    helper:
      "Only considers Tier 1 frontier models for this task. Will never route requests to Tier 2 or Tier 3.",
  },
  "good enough is fine": {
    title: "Good enough is fine",
    helper:
      "Uses Tier 2 strong models and routes easy requests to Tier 3 small models for larger savings.",
  },
  "cheapest that works": {
    title: "Cheapest that works",
    helper:
      "Targets the lowest-cost Tier 3 small model whose context window fits your average prompt.",
  },
};

const InferredFieldEntrySchema = z.object({
  note: z.string().optional(),
});

const DraftLineObjectSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(80, "Label must be 80 characters or fewer."),
  provider: z.enum(PROVIDERS),
  model: z.enum(MODEL_IDS),
  requestsPerMonth: z.string(),
  avgInputTokens: z.string(),
  avgOutputTokens: z.string(),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  inferredFields: z
    .record(z.string(), InferredFieldEntrySchema)
    .optional(),
});

const StoredWorkloadSchema = z.object({
  version: z.literal(WORKLOAD_STORAGE_VERSION),
  lines: z.array(DraftLineObjectSchema).min(1).max(MAX_WORKLOAD_LINES),
});

/**
 * Returns all models offered by a given provider from /data/pricing.ts.
 */
export function getModelsForProvider(provider: Provider): ModelPricing[] {
  return MODEL_LIST.filter((model) => model.provider === provider);
}

/**
 * Generates a unique client-side identifier for a workload line.
 */
export function createLineId(seed?: number): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `line-${seed ?? Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Creates a sensible default workload line for initial load or adding new lines.
 */
export function createDefaultLine(id = createLineId(1)): WorkloadLineDraft {
  return {
    id,
    label: "",
    provider: "openai",
    model: "gpt-6.3-astra",
    requestsPerMonth: "50000",
    avgInputTokens: "4000",
    avgOutputTokens: "800",
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0.4,
    batchableShare: 0.25,
  };
}

/**
 * Creates an example multi-line workload illustrating savings across levers.
 */
export function createExampleWorkload(): WorkloadLineDraft[] {
  return [
    {
      id: "example-support-chat",
      label: "Customer support assistant",
      provider: "openai",
      model: "gpt-6.3-astra",
      requestsPerMonth: "120000",
      avgInputTokens: "3500",
      avgOutputTokens: "600",
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.55,
      batchableShare: 0.1,
    },
    {
      id: "example-code-review",
      label: "PR code review",
      provider: "anthropic",
      model: "claude-fable-5-2",
      requestsPerMonth: "15000",
      avgInputTokens: "18000",
      avgOutputTokens: "1800",
      taskType: "code_generation",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0.65,
      batchableShare: 0.3,
    },
    {
      id: "example-ticket-tagging",
      label: "Nightly ticket classification",
      provider: "anthropic",
      model: "claude-sonnet-5-5",
      requestsPerMonth: "300000",
      avgInputTokens: "2000",
      avgOutputTokens: "150",
      taskType: "classification_extraction",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: 0.7,
      batchableShare: 0.9,
    },
  ];
}

function parseIntField(
  raw: string,
  fieldLabel: string,
  min: number,
  max: number,
): { value: number } | { error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { error: `${fieldLabel} is required.` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { error: `${fieldLabel} must be a whole number.` };
  }
  if (num < min) {
    return {
      error: `${fieldLabel} must be at least ${min.toLocaleString("en-US")}.`,
    };
  }
  if (num > max) {
    return {
      error: `${fieldLabel} must be at most ${max.toLocaleString("en-US")}.`,
    };
  }
  return { value: num };
}

function parseShareField(
  val: number,
  fieldLabel: string,
): { value: number } | { error: string } {
  if (!Number.isFinite(val) || val < 0 || val > 1) {
    return { error: `${fieldLabel} must be between 0 and 1.` };
  }
  return { value: Math.round(val * 100) / 100 };
}

/**
 * Validates all draft workload lines with Zod and returns structured per-field errors.
 */
export function validateWorkloadDraft(
  drafts: readonly WorkloadLineDraft[],
): WorkloadValidationResult {
  const lineErrors: Record<string, LineFieldErrors> = {};
  const data: WorkloadLine[] = [];

  if (drafts.length === 0) {
    return {
      success: false,
      data: [],
      formError: "Add at least one workload line before calculating savings.",
      lineErrors,
    };
  }

  if (drafts.length > MAX_WORKLOAD_LINES) {
    return {
      success: false,
      data: [],
      formError: `You can analyze at most ${MAX_WORKLOAD_LINES} workload lines at once.`,
      lineErrors,
    };
  }

  let hasErrors = false;

  for (const draft of drafts) {
    const errors: LineFieldErrors = {};

    const trimmedLabel = draft.label.trim();
    if (trimmedLabel.length > 80) {
      errors.label = "Label must be 80 characters or fewer.";
    }

    const modelPricing = MODEL_PRICING[draft.model];
    if (modelPricing.provider !== draft.provider) {
      errors.model = "Selected model does not belong to this provider.";
    }

    const requestsParsed = parseIntField(
      draft.requestsPerMonth,
      "Requests per month",
      1,
      1_000_000_000,
    );
    if ("error" in requestsParsed) {
      errors.requestsPerMonth = requestsParsed.error;
    }

    const inputParsed = parseIntField(
      draft.avgInputTokens,
      "Average input tokens",
      1,
      1_050_000,
    );
    if ("error" in inputParsed) {
      errors.avgInputTokens = inputParsed.error;
    } else if (inputParsed.value > modelPricing.contextWindow) {
      errors.avgInputTokens = `${modelPricing.displayName} supports up to ${modelPricing.contextWindow.toLocaleString("en-US")} context tokens.`;
    }

    const outputParsed = parseIntField(
      draft.avgOutputTokens,
      "Average output tokens",
      0,
      1_050_000,
    );
    if ("error" in outputParsed) {
      errors.avgOutputTokens = outputParsed.error;
    }

    const prefixParsed = parseShareField(
      draft.repeatedPrefixShare,
      "Repeated-prefix share",
    );
    if ("error" in prefixParsed) {
      errors.repeatedPrefixShare = prefixParsed.error;
    }

    const batchParsed = parseShareField(draft.batchableShare, "Batchable share");
    if ("error" in batchParsed) {
      errors.batchableShare = batchParsed.error;
    }

    if (
      Object.keys(errors).length === 0 &&
      "value" in requestsParsed &&
      "value" in inputParsed &&
      "value" in outputParsed &&
      "value" in prefixParsed &&
      "value" in batchParsed
    ) {
      const candidate: WorkloadLine = {
        id: draft.id,
        ...(trimmedLabel.length > 0 ? { label: trimmedLabel } : {}),
        provider: draft.provider,
        model: draft.model,
        requestsPerMonth: requestsParsed.value,
        avgInputTokens: inputParsed.value,
        avgOutputTokens: outputParsed.value,
        taskType: draft.taskType,
        qualityRequirement: draft.qualityRequirement,
        repeatedPrefixShare: prefixParsed.value,
        batchableShare: batchParsed.value,
      };

      const zodCheck = WorkloadLineSchema.safeParse(candidate);
      if (!zodCheck.success) {
        hasErrors = true;
        errors.model = zodCheck.error.issues[0]?.message ?? "Invalid workload line.";
      } else {
        data.push(zodCheck.data);
      }
    } else {
      hasErrors = true;
    }

    if (Object.keys(errors).length > 0) {
      lineErrors[draft.id] = errors;
    }
  }

  return {
    success: !hasErrors,
    data: hasErrors ? [] : data,
    formError: hasErrors
      ? "Please fix the highlighted fields before calculating savings."
      : null,
    lineErrors,
  };
}

/**
 * Safely parses stored JSON from localStorage; returns null on corrupt or incompatible payloads.
 */
export function parseStoredWorkload(raw: string | null): WorkloadLineDraft[] | null {
  if (raw === null || raw.trim().length === 0) {
    return null;
  }
  try {
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = StoredWorkloadSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return null;
    }
    // Ensure every stored provider/model pair stays consistent with /data/pricing.ts.
    const validPairs = parsed.data.lines.every(
      (line) => MODEL_PRICING[line.model].provider === line.provider,
    );
    return validPairs ? parsed.data.lines : null;
  } catch {
    return null;
  }
}

/**
 * Serializes draft workload lines with a version envelope for localStorage persistence.
 */
export function serializeStoredWorkload(lines: readonly WorkloadLineDraft[]): string {
  return JSON.stringify({
    version: WORKLOAD_STORAGE_VERSION,
    lines: lines.slice(0, MAX_WORKLOAD_LINES),
  });
}

/**
 * Converts LLM-extracted intake lines into editable form drafts, preserving
 * per-field inferred markers and reasoning notes for user review.
 */
export function intakeLinesToDrafts(
  intakeLines: readonly IntakeWorkloadLine[],
): WorkloadLineDraft[] {
  return intakeLines.slice(0, MAX_WORKLOAD_LINES).map((line, index) => {
    const inferredFields: InferredFieldMap = {};

    if (line.model.source === "inferred") {
      inferredFields.model = { note: line.model.note };
    }
    if (line.requestsPerMonth.source === "inferred") {
      inferredFields.requestsPerMonth = { note: line.requestsPerMonth.note };
    }
    if (line.avgInputTokens.source === "inferred") {
      inferredFields.avgInputTokens = { note: line.avgInputTokens.note };
    }
    if (line.avgOutputTokens.source === "inferred") {
      inferredFields.avgOutputTokens = { note: line.avgOutputTokens.note };
    }
    if (line.taskType.source === "inferred") {
      inferredFields.taskType = { note: line.taskType.note };
    }
    if (line.qualityRequirement.source === "inferred") {
      inferredFields.qualityRequirement = {
        note: line.qualityRequirement.note,
      };
    }
    if (line.repeatedPrefixShare.source === "inferred") {
      inferredFields.repeatedPrefixShare = {
        note: line.repeatedPrefixShare.note,
      };
    }
    if (line.batchableShare.source === "inferred") {
      inferredFields.batchableShare = { note: line.batchableShare.note };
    }

    return {
      id: createLineId(index + 1),
      label: line.label ?? "",
      provider: line.provider,
      model: line.model.value,
      requestsPerMonth: String(line.requestsPerMonth.value),
      avgInputTokens: String(line.avgInputTokens.value),
      avgOutputTokens: String(line.avgOutputTokens.value),
      taskType: line.taskType.value,
      qualityRequirement: line.qualityRequirement.value,
      repeatedPrefixShare: line.repeatedPrefixShare.value,
      batchableShare: line.batchableShare.value,
      ...(Object.keys(inferredFields).length > 0 ? { inferredFields } : {}),
    };
  });
}
