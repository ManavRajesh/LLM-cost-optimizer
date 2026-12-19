"use client";

import { MODEL_PRICING, PROVIDER_DISPLAY_NAMES } from "@/data/pricing";
import {
  PROVIDERS,
  QUALITY_REQUIREMENTS,
  TASK_TYPE_LABELS,
  TASK_TYPES,
  type ModelId,
  type Provider,
  type QualityRequirement,
  type TaskType,
} from "@/lib/types";
import {
  QUALITY_REQUIREMENT_DETAILS,
  getModelsForProvider,
  type InferredFieldMap,
  type LineFieldErrors,
  type WorkloadLineDraft,
  type WorkloadLineField,
} from "@/lib/workload-form";
import { InferredBadge } from "./InferredBadge";
import { ShareSliderField } from "./ShareSliderField";

interface WorkloadLineCardProps {
  line: WorkloadLineDraft;
  index: number;
  canRemove: boolean;
  canDuplicate: boolean;
  errors: LineFieldErrors;
  onChange: (updated: WorkloadLineDraft) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}

function clearInferredField(
  inferredFields: InferredFieldMap | undefined,
  field: WorkloadLineField,
): InferredFieldMap | undefined {
  if (inferredFields === undefined || inferredFields[field] === undefined) {
    return inferredFields;
  }
  const next = { ...inferredFields };
  delete next[field];
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Accessible form card for a single LLM workload line, with dependent
 * provider/model selection, inferred-field badges, inline Zod errors, and share sliders.
 */
export function WorkloadLineCard({
  line,
  index,
  canRemove,
  canDuplicate,
  errors,
  onChange,
  onDuplicate,
  onRemove,
}: WorkloadLineCardProps) {
  const providerModels = getModelsForProvider(line.provider);
  const selectedModel = MODEL_PRICING[line.model];
  const inferred = line.inferredFields;

  const fieldId = (name: string) => `line-${line.id}-${name}`;
  const errorId = (name: string) => `line-${line.id}-${name}-error`;

  function updateField<K extends WorkloadLineField>(
    field: K,
    value: WorkloadLineDraft[K],
  ) {
    onChange({
      ...line,
      [field]: value,
      inferredFields: clearInferredField(line.inferredFields, field),
    });
  }

  function handleProviderChange(nextProvider: Provider) {
    const models = getModelsForProvider(nextProvider);
    const nextModel: ModelId = models[0]?.id ?? line.model;
    onChange({
      ...line,
      provider: nextProvider,
      model: nextModel,
      inferredFields: clearInferredField(line.inferredFields, "model"),
    });
  }

  return (
    <fieldset className="rounded-xl border border-slate-300 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-700">
        <legend className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Workload #{index + 1}
          {line.label.trim().length > 0 ? ` — ${line.label.trim()}` : ""}
        </legend>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!canDuplicate}
            onClick={onDuplicate}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Duplicate
          </button>
          <button
            type="button"
            disabled={!canRemove}
            onClick={onRemove}
            className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950/40"
          >
            Remove
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor={fieldId("label")}
            className="mb-1 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Workload name (optional)
          </label>
          <input
            id={fieldId("label")}
            type="text"
            maxLength={80}
            placeholder="e.g. Support chatbot"
            value={line.label}
            aria-invalid={errors.label !== undefined}
            aria-describedby={
              errors.label !== undefined ? errorId("label") : undefined
            }
            onChange={(e) => updateField("label", e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
          />
          {errors.label !== undefined && (
            <p
              id={errorId("label")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.label}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={fieldId("provider")}
            className="mb-1 block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Provider
          </label>
          <select
            id={fieldId("provider")}
            value={line.provider}
            aria-invalid={errors.provider !== undefined}
            aria-describedby={
              errors.provider !== undefined ? errorId("provider") : undefined
            }
            onChange={(e) => handleProviderChange(e.target.value as Provider)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          >
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_DISPLAY_NAMES[provider]}
              </option>
            ))}
          </select>
          {errors.provider !== undefined && (
            <p
              id={errorId("provider")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.provider}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={fieldId("model")}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Current model
            </label>
            {inferred?.model !== undefined && (
              <InferredBadge
                fieldLabel="Current model"
                note={inferred.model.note}
              />
            )}
          </div>
          <select
            id={fieldId("model")}
            value={line.model}
            aria-invalid={errors.model !== undefined}
            aria-describedby={
              errors.model !== undefined
                ? `${errorId("model")} ${fieldId("model-hint")}`
                : fieldId("model-hint")
            }
            onChange={(e) => updateField("model", e.target.value as ModelId)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          >
            {providerModels.map((model) => (
              <option key={model.id} value={model.id}>
                {model.displayName} (${model.inputPerM}/1M in, $
                {model.outputPerM}/1M out)
              </option>
            ))}
          </select>
          <p
            id={fieldId("model-hint")}
            className="mt-1 text-xs text-slate-600 dark:text-slate-400"
          >
            Context limit:{" "}
            {selectedModel.contextWindow.toLocaleString("en-US")} tokens
          </p>
          {errors.model !== undefined && (
            <p
              id={errorId("model")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.model}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={fieldId("requestsPerMonth")}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Requests per month
            </label>
            {inferred?.requestsPerMonth !== undefined && (
              <InferredBadge
                fieldLabel="Requests per month"
                note={inferred.requestsPerMonth.note}
              />
            )}
          </div>
          <input
            id={fieldId("requestsPerMonth")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={line.requestsPerMonth}
            aria-invalid={errors.requestsPerMonth !== undefined}
            aria-describedby={
              errors.requestsPerMonth !== undefined
                ? errorId("requestsPerMonth")
                : undefined
            }
            onChange={(e) => updateField("requestsPerMonth", e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          />
          {errors.requestsPerMonth !== undefined && (
            <p
              id={errorId("requestsPerMonth")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.requestsPerMonth}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={fieldId("avgInputTokens")}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Avg input tokens / request
            </label>
            {inferred?.avgInputTokens !== undefined && (
              <InferredBadge
                fieldLabel="Average input tokens"
                note={inferred.avgInputTokens.note}
              />
            )}
          </div>
          <input
            id={fieldId("avgInputTokens")}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={line.avgInputTokens}
            aria-invalid={errors.avgInputTokens !== undefined}
            aria-describedby={
              errors.avgInputTokens !== undefined
                ? errorId("avgInputTokens")
                : undefined
            }
            onChange={(e) => updateField("avgInputTokens", e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          />
          {errors.avgInputTokens !== undefined && (
            <p
              id={errorId("avgInputTokens")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.avgInputTokens}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={fieldId("avgOutputTokens")}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Avg output tokens / request
            </label>
            {inferred?.avgOutputTokens !== undefined && (
              <InferredBadge
                fieldLabel="Average output tokens"
                note={inferred.avgOutputTokens.note}
              />
            )}
          </div>
          <input
            id={fieldId("avgOutputTokens")}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={line.avgOutputTokens}
            aria-invalid={errors.avgOutputTokens !== undefined}
            aria-describedby={
              errors.avgOutputTokens !== undefined
                ? errorId("avgOutputTokens")
                : undefined
            }
            onChange={(e) => updateField("avgOutputTokens", e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          />
          {errors.avgOutputTokens !== undefined && (
            <p
              id={errorId("avgOutputTokens")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.avgOutputTokens}
            </p>
          )}
        </div>

        <div className="sm:col-span-2 lg:col-span-1">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <label
              htmlFor={fieldId("taskType")}
              className="text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              Task type
            </label>
            {inferred?.taskType !== undefined && (
              <InferredBadge
                fieldLabel="Task type"
                note={inferred.taskType.note}
              />
            )}
          </div>
          <select
            id={fieldId("taskType")}
            value={line.taskType}
            aria-invalid={errors.taskType !== undefined}
            aria-describedby={
              errors.taskType !== undefined ? errorId("taskType") : undefined
            }
            onChange={(e) =>
              updateField("taskType", e.target.value as TaskType)
            }
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100"
          >
            {TASK_TYPES.map((task) => (
              <option key={task} value={task}>
                {TASK_TYPE_LABELS[task]}
              </option>
            ))}
          </select>
          {errors.taskType !== undefined && (
            <p
              id={errorId("taskType")}
              role="alert"
              className="mt-1 text-xs font-medium text-red-700 dark:text-red-400"
            >
              {errors.taskType}
            </p>
          )}
        </div>
      </div>

      <fieldset className="mt-5">
        <legend className="mb-2 flex flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
          <span>Quality requirement</span>
          {inferred?.qualityRequirement !== undefined && (
            <InferredBadge
              fieldLabel="Quality requirement"
              note={inferred.qualityRequirement.note}
            />
          )}
        </legend>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {QUALITY_REQUIREMENTS.map((requirement: QualityRequirement) => {
            const optionId = fieldId(`quality-${requirement}`);
            const helperId = fieldId(`quality-${requirement}-helper`);
            const details = QUALITY_REQUIREMENT_DETAILS[requirement];
            const isSelected = line.qualityRequirement === requirement;

            return (
              <label
                key={requirement}
                htmlFor={optionId}
                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                  isSelected
                    ? "border-indigo-700 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/40"
                    : "border-slate-300 bg-slate-50/60 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:bg-slate-800/70"
                }`}
              >
                <input
                  id={optionId}
                  type="radio"
                  name={fieldId("qualityRequirement")}
                  value={requirement}
                  checked={isSelected}
                  aria-describedby={helperId}
                  onChange={() =>
                    updateField("qualityRequirement", requirement)
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:accent-indigo-400"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                    {details.title}
                  </span>
                  <span
                    id={helperId}
                    className="block text-xs leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    {details.helper}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
        <ShareSliderField
          idPrefix={`prefix-${line.id}`}
          label="Repeated-prefix share"
          tooltipLabel="What is a repeated prefix?"
          tooltipText="The fraction of your input tokens that stays identical across requests (system prompt, tool schemas, few-shot examples, or shared context) and can be served from prompt cache."
          value={line.repeatedPrefixShare}
          error={errors.repeatedPrefixShare}
          inferred={inferred?.repeatedPrefixShare}
          onChange={(nextValue) =>
            updateField("repeatedPrefixShare", nextValue)
          }
        />

        <ShareSliderField
          idPrefix={`batch-${line.id}`}
          label="Batchable share"
          tooltipLabel="What is batchable share?"
          tooltipText="The fraction of requests that do not need a real-time reply and can run asynchronously within 24 hours for Batch API discounts (where supported)."
          value={line.batchableShare}
          error={errors.batchableShare}
          inferred={inferred?.batchableShare}
          onChange={(nextValue) => updateField("batchableShare", nextValue)}
        />
      </div>
    </fieldset>
  );
}
