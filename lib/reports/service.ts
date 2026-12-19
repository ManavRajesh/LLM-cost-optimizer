import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { MODEL_PRICING } from "@/data/pricing";
import {
  LEVER_NAMES,
  analyzeWorkload,
  type EngineOptions,
  type LeverTotals,
  type LineAnalysis,
  type WorkloadAnalysis,
} from "@/lib/engine";
import {
  createSupabaseServerClient,
  getSupabaseServerConfig,
} from "@/lib/supabase/server";
import {
  ModelIdSchema,
  ProviderSchema,
  QualityRequirementSchema,
  QualityTierSchema,
  TaskTypeSchema,
  WorkloadLineSchema,
  type WorkloadLine,
} from "@/lib/types";
import { MAX_WORKLOAD_LINES } from "@/lib/workload-form";
import { ReportSlugSchema, generateReportSlug } from "./slug";

export const CreateReportRequestSchema = z.object({
  lines: z
    .array(WorkloadLineSchema)
    .min(1, "At least one workload line is required.")
    .max(
      MAX_WORKLOAD_LINES,
      `At most ${MAX_WORKLOAD_LINES} workload lines are allowed.`,
    )
    .superRefine((lines, ctx) => {
      lines.forEach((line, index) => {
        const expected = MODEL_PRICING[line.model].provider;
        if (line.provider !== expected) {
          ctx.addIssue({
            code: "custom",
            path: [index, "provider"],
            message: `Provider "${line.provider}" does not match model "${line.model}".`,
          });
        }
      });
    }),
  options: z
    .object({
      includeCommittedCapacity: z.boolean().optional(),
      allowHybridRoutingOnFrontier: z.boolean().optional(),
    })
    .optional(),
  refSlug: ReportSlugSchema.optional(),
});

export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;

const PublicLeverStepSchema = z.object({
  lever: z.enum(LEVER_NAMES),
  before: z.number(),
  after: z.number(),
  saving: z.number(),
  reason: z.string(),
});

const PublicModelOptionSchema = z.object({
  modelId: ModelIdSchema,
  displayName: z.string(),
  provider: ProviderSchema,
  tier: QualityTierSchema,
  tierLabel: z.string(),
  pricePerMonthUsd: z.number(),
  savingsVsCurrentUsd: z.number(),
  tradeOff: z.string(),
});

const PublicEfficiencySchema = z.enum([
  "large",
  "moderate",
  "small",
  "already-efficient",
]);

const PublicReportLineSchema = z.object({
  label: z.string().optional(),
  provider: ProviderSchema,
  model: ModelIdSchema,
  requestsPerMonth: z.number(),
  avgInputTokens: z.number(),
  avgOutputTokens: z.number(),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number(),
  batchableShare: z.number(),
  currentMonthlyUsd: z.number(),
  optimizedMonthlyUsd: z.number(),
  monthlySavingsUsd: z.number(),
  annualSavingsUsd: z.number(),
  efficiency: PublicEfficiencySchema,
  targetModelId: ModelIdSchema,
  routedSmallModelId: ModelIdSchema.nullable(),
  trace: z.array(PublicLeverStepSchema),
  topOptions: z.array(PublicModelOptionSchema),
  summaryReason: z.string(),
  warnings: z.array(z.string()),
});

export const PublicReportSchema = z.object({
  slug: ReportSlugSchema,
  createdAt: z.string(),
  lines: z.array(PublicReportLineSchema),
  leverTotals: z.object({
    model_downgrade: z.number(),
    routing: z.number(),
    prompt_caching: z.number(),
    batch_pricing: z.number(),
    committed_capacity: z.number(),
  }),
  monthlyBaselineUsd: z.number(),
  monthlyOptimizedUsd: z.number(),
  monthlyTotalSavingsUsd: z.number(),
  annualBaselineUsd: z.number(),
  annualOptimizedUsd: z.number(),
  annualTotalSavingsUsd: z.number(),
  efficiency: PublicEfficiencySchema,
  summaryReason: z.string(),
});

export type PublicReport = z.infer<typeof PublicReportSchema>;

export interface ReportsServiceDeps {
  supabase?: SupabaseClient;
  generateSlug?: () => string;
  env?: NodeJS.ProcessEnv;
}

export type CreateReportOutcome =
  | {
      ok: true;
      slug: string;
      reportUrl: string;
      analysis: WorkloadAnalysis;
    }
  | {
      ok: false;
      status: 503 | 500;
      error: string;
    };

interface StoredReportRow {
  slug: string;
  created_at: string;
  input: {
    lines?: WorkloadLine[];
    options?: EngineOptions;
  };
  result: WorkloadAnalysis;
  total_monthly_current: number | string;
  total_monthly_optimised: number | string;
  annual_savings: number | string;
}

function getClientOrNull(deps: ReportsServiceDeps): SupabaseClient | null {
  if (deps.supabase !== undefined) {
    return deps.supabase;
  }
  const env = deps.env ?? process.env;
  if (getSupabaseServerConfig(env) === null) {
    return null;
  }
  return createSupabaseServerClient(env);
}

/**
 * Computes the workload analysis strictly on the server and stores the report
 * under a short unguessable slug. Never accepts client-computed results.
 */
export async function createServerReport(
  payload: CreateReportRequest,
  deps: ReportsServiceDeps = {},
): Promise<CreateReportOutcome> {
  const client = getClientOrNull(deps);
  if (client === null) {
    return {
      ok: false,
      status: 503,
      error: "Report storage is not configured on this server.",
    };
  }

  const analysis = analyzeWorkload(payload.lines, payload.options);
  const makeSlug = deps.generateSlug ?? generateReportSlug;

  const MAX_SLUG_ATTEMPTS = 3;
  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
    const slug = makeSlug();
    const { error } = await client.from("reports").insert({
      slug,
      ref_slug: payload.refSlug ?? null,
      input: {
        lines: payload.lines,
        ...(payload.options !== undefined ? { options: payload.options } : {}),
      },
      result: analysis,
      total_monthly_current: analysis.monthlyBaselineUsd,
      total_monthly_optimised: analysis.monthlyOptimizedUsd,
      annual_savings: analysis.annualTotalSavingsUsd,
    });

    if (error === null) {
      return {
        ok: true,
        slug,
        reportUrl: `/r/${slug}`,
        analysis,
      };
    }

    // Retry only on Postgres unique_violation (slug collision).
    if (error.code !== "23505") {
      return {
        ok: false,
        status: 500,
        error: "Unable to save report right now. Please try again.",
      };
    }
  }

  return {
    ok: false,
    status: 500,
    error: "Unable to allocate a unique report link. Please try again.",
  };
}

function mapLineToPublic(lineResult: LineAnalysis) {
  const { line } = lineResult;
  return {
    ...(line.label !== undefined ? { label: line.label } : {}),
    provider: line.provider,
    model: line.model,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
    currentMonthlyUsd: lineResult.currentMonthlyUsd,
    optimizedMonthlyUsd: lineResult.optimizedMonthlyUsd,
    monthlySavingsUsd: lineResult.monthlySavingsUsd,
    annualSavingsUsd: lineResult.annualSavingsUsd,
    efficiency: lineResult.efficiency,
    targetModelId: lineResult.targetModelId,
    routedSmallModelId: lineResult.routedSmallModelId,
    trace: lineResult.trace.map((step) => ({
      lever: step.lever,
      before: step.before,
      after: step.after,
      saving: step.saving,
      reason: step.reason,
    })),
    topOptions: lineResult.topOptions.map((option) => ({
      modelId: option.modelId,
      displayName: option.displayName,
      provider: option.provider,
      tier: option.tier,
      tierLabel: option.tierLabel,
      pricePerMonthUsd: option.pricePerMonthUsd,
      savingsVsCurrentUsd: option.savingsVsCurrentUsd,
      tradeOff: option.tradeOff,
    })),
    summaryReason: lineResult.summaryReason,
    warnings: lineResult.warnings,
  };
}

/**
 * Public data loader for /r/[slug]. Queries only explicit non-PII report columns
 * and validates through an allowlist schema so email, company, role, and lead
 * metadata can never leak into public responses or RSC payloads.
 */
export async function getPublicReport(
  slug: string,
  deps: ReportsServiceDeps = {},
): Promise<PublicReport | null> {
  const parsedSlug = ReportSlugSchema.safeParse(slug);
  if (!parsedSlug.success) {
    return null;
  }

  const client = getClientOrNull(deps);
  if (client === null) {
    return null;
  }

  const { data, error } = await client
    .from("reports")
    .select(
      "slug, created_at, input, result, total_monthly_current, total_monthly_optimised, annual_savings",
    )
    .eq("slug", parsedSlug.data)
    .maybeSingle();

  if (error !== null || data === null) {
    return null;
  }

  const row = data as StoredReportRow;
  const result = row.result;

  const candidate = {
    slug: row.slug,
    createdAt: row.created_at,
    lines: Array.isArray(result?.lines) ? result.lines.map(mapLineToPublic) : [],
    leverTotals: result?.leverTotals satisfies LeverTotals,
    monthlyBaselineUsd: Number(row.total_monthly_current),
    monthlyOptimizedUsd: Number(row.total_monthly_optimised),
    monthlyTotalSavingsUsd: result?.monthlyTotalSavingsUsd,
    annualBaselineUsd: result?.annualBaselineUsd,
    annualOptimizedUsd: result?.annualOptimizedUsd,
    annualTotalSavingsUsd: Number(row.annual_savings),
    efficiency: result?.efficiency,
    summaryReason: result?.summaryReason,
  };

  const validated = PublicReportSchema.safeParse(candidate);
  return validated.success ? validated.data : null;
}
