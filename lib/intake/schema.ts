import { z } from "zod";
import { MODEL_PRICING } from "@/data/pricing";
import {
  ProviderSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
  type ModelId,
  type WorkloadLine,
} from "@/lib/types";

export const MAX_INTAKE_LINES = 10;
export const MAX_REQUESTS_PER_MONTH = 10_000_000_000; // 1e10
export const MAX_TOKENS_PER_REQUEST = 2_000_000; // 2e6

const pricingModelKeys = Object.keys(MODEL_PRICING) as [ModelId, ...ModelId[]];

/** Allowed model IDs derived strictly from the keys of MODEL_PRICING in /data/pricing.ts. */
export const IntakeModelIdSchema = z.enum(pricingModelKeys);

export const FieldSourceSchema = z.enum(["stated", "inferred"]);
export type FieldSource = z.infer<typeof FieldSourceSchema>;

function sourcedField<T extends z.ZodTypeAny>(valueSchema: T) {
  return z.object({
    value: valueSchema,
    source: FieldSourceSchema,
    note: z.string().min(1).max(300).optional(),
  });
}

export const IntakeWorkloadLineSchema = z
  .object({
    label: z.string().min(1).max(80).optional(),
    provider: ProviderSchema,
    model: sourcedField(IntakeModelIdSchema),
    requestsPerMonth: sourcedField(
      z.number().int().min(1).max(MAX_REQUESTS_PER_MONTH),
    ),
    avgInputTokens: sourcedField(
      z.number().int().min(1).max(MAX_TOKENS_PER_REQUEST),
    ),
    avgOutputTokens: sourcedField(
      z.number().int().min(0).max(MAX_TOKENS_PER_REQUEST),
    ),
    taskType: sourcedField(TaskTypeSchema),
    qualityRequirement: sourcedField(QualityRequirementSchema),
    repeatedPrefixShare: sourcedField(z.number().min(0).max(1)),
    batchableShare: sourcedField(z.number().min(0).max(1)),
  })
  .superRefine((line, ctx) => {
    const expectedProvider = MODEL_PRICING[line.model.value].provider;
    if (line.provider !== expectedProvider) {
      ctx.addIssue({
        code: "custom",
        path: ["provider"],
        message: `Provider "${line.provider}" does not match model "${line.model.value}" (${expectedProvider}).`,
      });
    }
  });

export type IntakeWorkloadLine = z.infer<typeof IntakeWorkloadLineSchema>;

export const IntakeResultSchema = z.object({
  lines: z.array(IntakeWorkloadLineSchema).min(0).max(MAX_INTAKE_LINES),
  assumptions: z.array(z.string().min(1).max(300)).max(20),
  needsClarification: z.array(z.string().min(1).max(300)).max(20),
});

export type IntakeResult = z.infer<typeof IntakeResultSchema>;

/**
 * Converts a validated LLM intake line into a flat WorkloadLine for the engine or UI form.
 */
export function intakeLineToWorkloadLine(
  line: IntakeWorkloadLine,
  id?: string,
): WorkloadLine {
  return {
    ...(id !== undefined ? { id } : {}),
    ...(line.label !== undefined ? { label: line.label } : {}),
    provider: line.provider,
    model: line.model.value,
    requestsPerMonth: line.requestsPerMonth.value,
    avgInputTokens: line.avgInputTokens.value,
    avgOutputTokens: line.avgOutputTokens.value,
    taskType: line.taskType.value,
    qualityRequirement: line.qualityRequirement.value,
    repeatedPrefixShare: line.repeatedPrefixShare.value,
    batchableShare: line.batchableShare.value,
  };
}
