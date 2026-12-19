# Cost Engine Design (`/lib/engine`)

**Scope:** Deterministic, pure TypeScript calculation and recommendation engine (`0` I/O, `0` LLM calls) using verified prices from `/data/pricing.ts` and task quality tiers from `/data/tiers.ts`.

## Inputs per Workload Line

- `provider` + `model` (`Provider`, `ModelId`)
- `requestsPerMonth` (`>= 1`), `avgInputTokens` (`>= 1`), `avgOutputTokens` (`>= 0`)
- `taskType`: `'chat' | 'classification_extraction' | 'summarisation' | 'code_generation' | 'rag_qa' | 'agentic_multistep'`
- `qualityRequirement`: `'must stay frontier' | 'good enough is fine' | 'cheapest that works'`
- `repeatedPrefixShare` (`0..1`): fraction of `avgInputTokens` shared across requests
- `batchableShare` (`0..1`): fraction of requests tolerant of async 24h turnaround

---

## 1. Lever Order & Design Challenge

**Proposed sequential pipeline (per workload line):**

1. **Baseline ($C_0$):** Monthly cost on the current model at standard list rates (including `longContextTier` if `avgInputTokens > thresholdInputTokens`).
2. **Model Downgrade ($C_1$):** Select `targetModel` — the cheapest model for `taskType` meeting `qualityRequirement` (`Tier 1` for `'must stay frontier'`, `Tier <= 2` for `'good enough is fine'`, `Tier <= 3` for `'cheapest that works'`), provided it is strictly cheaper than `currentModel` at baseline token volumes.
3. **Routing ($C_2$):** Split traffic into `easyShare` (routed to the cheapest `Tier 3` model for `taskType`, `smallModel`) and `1 - easyShare` (kept on `targetModel`). Never applies both downgrade and routing to the *same* request.
4. **Prompt Caching ($C_3$):** Computed **per traffic bucket** (`targetModel` for hard slice, `smallModel` for easy slice) using each model's own `cache` pricing on `repeatedPrefixShare * avgInputTokens`.
5. **Batch Pricing ($C_4$):** Applied **per traffic bucket** to `batchableShare` of that bucket's post-cache spend, using `model.batchDiscount` and provider stacking rules.
6. **Committed Capacity ($C_5$):** Flat `20%` discount (`COMMITTED_CAPACITY_DISCOUNT = 0.20`) applied last to remaining spend $C_4$. *Assumption:* models an enterprise annual spend commitment across the optimized provider mix rather than list pay-as-you-go.

### Challenges to the Initial Draft Order

1. **Routing under `'must stay frontier'`:** If `'must stay frontier'` strictly requires Tier 1 quality on *all* requests, sending `easyShare` to a Tier 3 model violates the constraint. **Decision:** By default, `'must stay frontier'` sets `routing = 0` (only allowing intra-Tier-1 model swaps, e.g., `$8/$40` -> `$3/$15`) and surfaces hybrid routing as an explicit opt-in recommendation; `'good enough is fine'` enables routing of `easyShare` from the Tier 2 `targetModel` to the cheapest Tier 3 `smallModel` (disjoint traffic, zero double-counting); `'cheapest that works'` already selects Tier 3 so routing adds `$0`.
2. **Caching & Batch must be evaluated per bucket after Routing:** Applying caching/batch only on `targetModel` breaks when `smallModel` has different capabilities (e.g., `ministral-3-3b-25-12` has `cache: null`; `deepseek-flash` has no Batch API). Splitting into `{ hardBucket, easyBucket }` after step 3 keeps every rate exact.
3. **Long-context tiers count cached tokens:** OpenAI (`>272K`) and Anthropic Haiku (`>100K`) trigger long-context rates based on *total* input tokens including cache reads/writes; caching reduces token rate, not tier threshold.

---

## 2. Caching + Batch Interaction by Provider

| Provider | Batch Discount | Caching + Batch Interaction | Official Source & Verification Notes |
| :--- | :--- | :--- | :--- |
| **OpenAI** | `50%` | **Stacks multiplicatively** (`50%` off base input, output, cache read, and 30m/12h cache writes). | [OpenAI Pricing](https://developers.openai.com/api/docs/pricing) |
| **Anthropic** | `50%` | **Stacks** (`50%` Batch off input/output stacks with cache read multipliers; *`TODO(verify)`* exact Batch+write multiplier — conservative model assumes standard write or `0.5x` on reads only until confirmed). | [Anthropic Pricing](https://platform.claude.com/docs/en/about-claude/pricing) |
| **Google** | `50%` | **Stacks** (`50%` off input, output, and cached read; Gemini 4 batch cache writes remain `$0` surcharge even after Jan 2027 change; Flash-Lite `$1.00/1M tok/hr` explicit storage does not discount). | [Google AI Studio Pricing](https://aistudio.google.com/docs/pricing) |
| **Mistral** | `50%` | **Stacks on `mistral-large-4-0`** (`$0.035` vs `$0.07` cached read). Small 4 & Ministral 3B lack caching (`cache: null`). | [Mistral Pricing](https://docs.mistral.ai/inference/pricing) |
| **DeepSeek** | None (`0%`) | No Batch API offered. (Off-peak `50%` UTC discount stacks with KV cache reads.) | [DeepSeek Pricing](https://api-docs.deepseek.com/quick_start/pricing/) |
| **Together AI** | None (`0%`) | Batch runs at standard rates (`0%` discount for Meta serverless models; `50%` batch is audio-only). *`TODO(verify)`* cache hit availability inside batch queues. | [Together Batch Docs](https://docs.together.ai/docs/inference/batch/overview) |

---

## 3. Routing Assumptions (`EASY_SHARE_BY_TASK`)

Named constants representing the fraction of requests safe for a Tier 3 model without degrading user-visible quality:

- `EASY_SHARE_BY_TASK.classification_extraction = 0.70` — Most production labeling/extraction inputs follow templates; ~30% contain ambiguous edge cases.
- `EASY_SHARE_BY_TASK.summarisation = 0.60` — Routine single-doc digests are straightforward; ~40% involve dense or nuance-critical synthesis.
- `EASY_SHARE_BY_TASK.chat = 0.50` — Roughly half of turns are simple FAQs/clarifications; half require deeper reasoning or tone control.
- `EASY_SHARE_BY_TASK.rag_qa = 0.50` — Half of queries are single-chunk fact lookups; half require multi-hop synthesis over conflicting passages.
- `EASY_SHARE_BY_TASK.code_generation = 0.25` — Only boilerplate/small edits (~25%) are reliable on small models; ~75% require multi-file reasoning.
- `EASY_SHARE_BY_TASK.agentic_multistep = 0.20` — Errors compound across tool loops; only ~20% (simple single-tool routing) suit small models.

---

## 4. Edge Cases

- **Cache minimum token threshold:** Let `prefixTokens = avgInputTokens * repeatedPrefixShare`. If `cache === null`, `repeatedPrefixShare <= 0`, or (`cache.minTokens !== null && prefixTokens < cache.minTokens`), caching is inactive (`savings = 0`). When `cache.minTokens === null` (`TODO(verify)` on Gemini 3.5 Flash-Lite, DeepSeek, Together), apply a conservative fallback `FALLBACK_MIN_CACHE_TOKENS = 1024` and emit a low-confidence flag.
- **`repeatedPrefixShare = 0`:** Skips caching cleanly (`C_3 = C_2`, caching contribution = `$0`).
- **Already on cheapest tier model:** If no eligible model in the allowed tier is strictly cheaper than `currentModel` for this workload, `targetModel = currentModel` and downgrade savings = `$0` (never upgrade price or invent savings).
- **`'must stay frontier'` with no cheaper Tier 1 model:** Downgrade savings = `$0`. If `currentModel` is Tier 2/3, keep `currentModel` (do not silently raise spend) and attach a warning that meeting frontier quality requires upgrading.
- **Cache write cost on first requests:** Model `writeFraction = Math.min(1, Math.max(1 - DEFAULT_CACHE_HIT_RATE, 1 / requestsPerMonth))` with `DEFAULT_CACHE_HIT_RATE = 0.90`, and `readFraction = 1 - writeFraction`. When `requestsPerMonth = 1`, `writeFraction = 1.0` (0 cache reads, 100% write cost). Effective prefix rate = `writeFraction * cache.writePerM + readFraction * cache.readPerM`. If effective prefix rate `>=` uncached input rate, do not activate caching (`savings = 0`).

---

## 5. Marginal Attribution for Charts

Each lever's dollar savings equals the exact step difference in the sequential pipeline:

- `downgrade = C_0 - C_1`
- `routing = C_1 - C_2`
- `caching = C_2 - C_3`
- `batch = C_3 - C_4`
- `committedCapacity = C_4 - C_5`

Because the differences telescope, `downgrade + routing + caching + batch + committedCapacity === C_0 - C_5 === totalSavings` holds identically (within IEEE-754 float precision, with any display-rounding remainder reconciled on the largest bar).
