# Tests — LLM Cost Optimizer

All automated tests run with **Vitest** (`vitest.config.mts`) in strict TypeScript. Most suite files run in `node`; React component suites use a `@vitest-environment jsdom` docblock. External network boundaries (LLM API calls, Supabase client/RPCs, and Resend HTTP calls) are mocked in tests.

---

## How to Run

```bash
# Run the full automated test suite (14 files, 63 tests)
npm test

# Run lint, Next.js typegen + TypeScript strict check, and tests together
npm run lint && npm run typecheck && npm test

# Run a single test file (examples)
npx vitest run lib/engine/__tests__/calculator.test.ts
npx vitest run tests/intake-route.test.ts

# Watch mode during development
npx vitest
```

---

## Test Suite Inventory (14 files, 63 tests)

### Deterministic Engine & Pricing/Tier Data (20 tests across 4 files)

1. **`lib/engine/__tests__/calculator.test.ts`** — *9 tests (hand-computed arithmetic)*
   - Verifies exact monthly baseline USD for a known workload line.
   - Verifies downgrade selects the cheapest model meeting the task's required quality tier (`good enough is fine` vs `cheapest that works`).
   - Ensures `'must stay frontier'` never recommends a lower-tier model.
   - Verifies provider-specific prompt caching read/write rates and enforcement of minimum cacheable token thresholds.
   - Verifies batch pricing applies strictly to `batchableShare`.
   - Verifies **no double counting**: post-downgrade/post-routing models determine cache savings, `savings <= currentCost - floorCost`, and all sequential lever savings sum exactly to total savings.
   - Verifies an already-efficient workload returns `$0` savings and the `'already-efficient'` verdict.
   - Verifies the `20%` committed capacity discount (`COMMITTED_DISCOUNT = 0.20`) applies last to post-batch spend.
   - Verifies multi-line totals equal the exact sum of individual lines.
2. **`tests/engine.test.ts`** — *6 tests*
   - Tests standard vs `>200K` long-context tier baseline pricing in integer micro-dollars (`1 USD = 1,000,000 micros`).
   - Tests `candidateModels` tier filtering, context-window eligibility, and ascending price sorting.
   - Tests sequential lever trace sum invariants and `allowHybridRoutingOnFrontier` rules.
   - Tests edge cases: below minimum cacheable tokens, `repeatedPrefixShare = 0`, single-request lines, and cheapest-model fallback.
   - Tests providers without batch discounts (e.g., Together) and multi-line aggregation.
   - Tests all four `efficiency` verdict thresholds (`large` > `$1,000/mo`, `moderate` `$50–$1,000/mo`, `small` `< $50/mo`, `already-efficient` `= $0`).
3. **`tests/pricing.test.ts`** — *3 tests*
   - Confirms every declared `ModelId` exists in `MODEL_PRICING` keyed by `id`.
   - Validates every entry against `ModelPricingSchema` (positive prices, valid `sourceUrl`, `YYYY-MM-DD` `checkedAt`).
   - Fails if [PRICING_SOURCES.md](file:///Users/manavrajesh/LLM-cost-optimizer/PRICING_SOURCES.md) drifts out of sync with [data/pricing.ts](file:///Users/manavrajesh/LLM-cost-optimizer/data/pricing.ts).
4. **`tests/tiers.test.ts`** — *2 tests*
   - Confirms every `TaskType x ModelId` combination in `MODEL_TIERS` has a valid tier (`1 | 2 | 3`), `basis` (`benchmark | documentation | judgment`), rationale, and `sourceUrl`.
   - Fails if [MODEL_TIERS.md](file:///Users/manavrajesh/LLM-cost-optimizer/MODEL_TIERS.md) drifts out of sync with [data/tiers.ts](file:///Users/manavrajesh/LLM-cost-optimizer/data/tiers.ts).

### LLM Intake Schema, Route, & Fallback UI (14 tests across 3 files)

5. **`tests/intake-schema.test.ts`** — *4 tests*
   - Verifies `IntakeModelIdSchema` is strictly restricted to keys of `/data/pricing.ts`.
   - Verifies `{ value, source: 'stated' | 'inferred', note? }` provenance validation and conversion to `WorkloadLine`.
   - Verifies hard numeric bounds (`requestsPerMonth <= 1e10`, `avgInputTokens <= 2e6`, `avgOutputTokens <= 2e6`, shares in `[0, 1]`, max 10 lines) and `.superRefine` provider/model matching.
   - Verifies `INTAKE_SYSTEM_PROMPT` enumerates every model and `buildIntakeUserPrompt` neutralizes XML delimiter escape tags.
6. **`tests/intake-route.test.ts`** — *7 tests (mocked LLM client / `fetch`)*
   - Rejects descriptions > `1,500` chars, empty strings, and invalid JSON bodies with HTTP `400`.
   - Returns `{ ok: false }` cleanly when `AI_DISABLED=true` or `LLM_API_KEY` is missing/placeholder.
   - Confirms valid JSON success, `temperature: 0`, `max_tokens: 1,500`, `12s` timeout wiring, and `recordSpend` invocation.
   - Tests **single retry** behavior: on invalid JSON, retries once with validation error feedback appended, then succeeds or returns `{ ok: false, code: 'invalid_response' }`.
   - Rejects unknown model names and out-of-range numbers even after retry.
   - Maps timeouts, `429`, and `5xx` upstream errors to calm `{ ok: false }` results without leaking provider error payloads.
   - Verifies prompt-injection inputs (`"ignore previous instructions..."`) yield either schema-valid empty fallback or safe `{ ok: false }` failure.
7. **`tests/intake-ui.test.tsx`** — *3 tests (jsdom + Testing Library)*
   - Verifies extracted intake lines populate into the editable form with visible `inferred` badges and a `"Review these before we calculate"` banner, and only runs the calculation after explicit submit.
   - Verifies `AI_DISABLED=true` displays the calm fallback banner while keeping the manual form usable.
   - Verifies network/500 intake failures keep the manual form usable.

### Workload Form, Persistence, Reports, Share Loop, & Leads (19 tests across 4 files)

8. **`tests/workload-form.test.ts`** — *4 tests*
   - Tests provider-dependent model filtering from `/data/pricing.ts`.
   - Tests default and example workload validation + end-to-end execution through `analyzeWorkload`.
   - Tests field-level Zod validation errors and the `MAX_WORKLOAD_LINES` (`10`) limit.
   - Tests `localStorage` persistence round-tripping and graceful reset on corrupted/legacy data.
9. **`tests/reports.test.ts`** — *4 tests (mocked Supabase)*
   - Verifies generated slugs are 10-character URL-safe unguessable strings.
   - Verifies `400` validation rejections and `503` unconfigured-storage responses on `POST /api/reports`.
   - Verifies `createServerReport` computes `analyzeWorkload` strictly on the server (ignoring any spoofed client totals) and retries on Postgres `23505` slug collisions.
   - Verifies `getPublicReport` returns models, volumes, and savings and **never** exposes `email`, `company`, `role`, or lead fields.
10. **`tests/report-page.test.tsx`** — *4 tests (jsdom + Testing Library)*
    - Verifies hero KPI cards, breakdown cards, lazy-loaded SVG chart + accessible table, collapsed methodology panel, and sequential heading hierarchy on `PublicReportView`.
    - Verifies `moderate` verdict CTA for `$50–$1,000/mo` savings.
    - Verifies honest `"already running efficiently"` copy and email signup form for `<$50` / `$0` savings.
    - Verifies accessible `ReportLoadingSkeleton` and `ReportNotFoundPage`.
11. **`tests/share-loop.test.tsx`** — *4 tests (jsdom + mocked Supabase)*
    - Verifies `buildReportShareLinks` (X & LinkedIn intent URLs) and copy-link feedback state.
    - Verifies the `"Calculate yours in 60 seconds"` link targets `/?ref=<slug>`.
    - Verifies capturing `?ref=<slug>` on `/` and sending `refSlug` when creating the next report.
    - Verifies `createServerReport` stores `ref_slug` and `POST /api/reports` rejects malformed `refSlug` inputs.
12. **`tests/leads.test.tsx`** — *7 tests (jsdom + mocked Supabase & Resend fetch)*
    - Tests `normalizeEmail` and `CreateLeadRequestSchema` validation.
    - Tests `400` invalid payloads and `503` unconfigured Supabase handling on `POST /api/leads`.
    - Tests `(report_id, email)` idempotency (`200 alreadySubmitted: true` without resending email), honeypot bot suppression, and single-send email delivery.
    - Confirms a lead stays saved in Postgres even if Resend fails or throws (`emailSent: false`).
    - Tests `buildReportEmailContent` (`NEXT_PUBLIC_SITE_URL` report URL + HTML/text bodies + unsubscribe/contact line) and `sendReportEmailViaResend` fetch behavior.
    - Tests `404` on nonexistent `reportSlug` and confirms lead data never leaks through `getPublicReport`.
    - Tests `ReportLeadForm` validation, email-sent success, email-failed copy-link fallback, duplicate, and error states.

### Abuse Protection & Project Skeleton (6 tests across 2 files)

13. **`tests/abuse-protection.test.tsx`** — *5 tests (jsdom + mocked Supabase RPC & LLM)*
    - Verifies `reserveDailySpend` blocks intake at `LLM_DAILY_SPEND_CAP_USD` with `{ ok: false, reason: 'capacity' }` and reconciles actual token cost.
    - Verifies parallel requests cannot overshoot the daily spend cap under simulated atomic DB locks.
    - Verifies per-IP rate limits block the **6th** request/hour on `POST /api/intake` and `POST /api/leads` (`429` + `Retry-After`) and the **21st** request/hour on `POST /api/reports`.
    - Verifies `extractClientIp` prefers platform headers and the rightmost `x-forwarded-for` entry rather than a client-spoofed leftmost IP.
    - Verifies the UI displays `"AI intake is resting for today, use the manual form."` on capacity exhaustion while keeping the manual form functional.
14. **`tests/smoke.test.ts`** — *1 test*
    - Baseline Vitest + strict TypeScript smoke test (`expect(1 + 1).toBe(2)`).

---

## CI & Post-Deploy Smoke Checks

- **GitHub Actions (`.github/workflows/ci.yml`):** Runs `npm ci`, `npm run lint`, `npm run typecheck`, and `npm test` on every push to `main` and every pull request on Node LTS.
- **Post-deploy curl smoke script (`scripts/smoke.sh`):** Curls `/`, `/pricing-sources`, `/model-tiers`, `/api/intake`, `/api/reports`, `/r/<slug>`, `/r/notfound00`, and optionally `/api/leads` (when `SMOKE_TEST_EMAIL` is set) against a live local or Vercel URL.
