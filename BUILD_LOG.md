# Build Log — LLM Cost Optimizer (Meterline)

*Calendar window: 6 days (`2026-12-15` through `2026-12-20`, 3 hours/day; `2026-12-15` included as Day 1 to complete the 6-day span alongside the `16–20` range specified). Commit citations strictly follow `git log --pretty=format:"%h %ad %s" --date=short --stat` — no commits were moved between dates.*

---

## Day 1 — 2026-12-15
**Hours worked:** 3
**Shipped today:** no commits this day
**Learned:** NEEDS MY INPUT
**Stuck on:** NEEDS MY INPUT
**Tomorrow:** NEEDS MY INPUT (no git commits recorded until `2026-12-19`)

---

## Day 2 — 2026-12-16
**Hours worked:** 3
**Shipped today:** no commits this day
**Learned:** NEEDS MY INPUT
**Stuck on:** NEEDS MY INPUT
**Tomorrow:** NEEDS MY INPUT (no git commits recorded until `2026-12-19`)

---

## Day 3 — 2026-12-17
**Hours worked:** 3
**Shipped today:** no commits this day
**Learned:** NEEDS MY INPUT
**Stuck on:** NEEDS MY INPUT
**Tomorrow:** NEEDS MY INPUT (no git commits recorded until `2026-12-19`)

---

## Day 4 — 2026-12-18
**Hours worked:** 3
**Shipped today:** no commits this day *(initial workspace code and browser pricing/tier research were drafted un-committed on `2026-12-18` per workspace timestamps and `.sql` migration prefixes `20261218*`, then committed on `2026-12-19`)*
**Learned:** Wait-states during browser/sandbox verification showed Next.js `eslint-config-next@16.5.3` enforces `react-hooks/set-state-in-effect` on `localStorage` effects, requiring `useSyncExternalStore`, and mobile Lighthouse flagged heavy client bundles when `zod` or `@/lib/engine` barrel imports ran in client components.
**Stuck on:** `Minified React error #418 (args[]=HTML)` on `/r/[slug]` under `next start` with `cacheComponents` / Partial Prerendering, plus `POST /api/intake` timeout debugging in local smoke harness (`test-smoke.mjs` `execFileSync` blocking the in-process mock server).
**Tomorrow:** Commit all 8 structured milestones cleanly to `main` and push to GitHub (`1233eb9`..`7fed1dc`).

---

## Day 5 — 2026-12-19
**Hours worked:** 3
**Shipped today:**
- `1233eb9` — Initialized Next.js 16, TypeScript strict mode, Tailwind, ESLint, Vitest, `.env.example`, and GitHub Actions CI (`ci.yml`, `tests/smoke.test.ts`).
- `1ef0d6e` — Added 18 verified models across 6 providers (`data/pricing.ts`), per-task quality tiers (`data/tiers.ts`), Markdown doc generators (`scripts/gen-pricing-md.ts`, `scripts/gen-tiers-md.ts`), and catalog sync tests (`tests/pricing.test.ts`, `tests/tiers.test.ts`).
- `f43d6ea` — Designed and implemented the pure deterministic micro-dollar cost engine (`docs/engine-design.md`, `lib/engine/*`, `lib/engine/__tests__/calculator.test.ts`, `tests/engine.test.ts`).
- `dd5f21a` — Built plain-English intake Zod schema, delimited prompt, `POST /api/intake` route (`lib/intake/*`, `app/api/intake/route.ts`, `PROMPTS.md`, `tests/intake-schema.test.ts`, `tests/intake-route.test.ts`).
- `a329589` — Built accessible workload form, `localStorage` store, plain-English intake UI, methodology pages, and landing copy (`components/WorkloadOptimizerForm.tsx`, `components/PlainEnglishIntake.tsx`, `app/page.tsx`, `LANDING_COPY.md`, `tests/workload-form.test.ts`, `tests/intake-ui.test.tsx`).
- `e6932c9` — Added Supabase migrations (`supabase/migrations/20261218000001`..`04`), `/r/[slug]` public report view, lazy SVG chart, referral attribution, `POST /api/leads`, Resend email delivery, and Postgres atomic rate-limit/spend-cap RPCs (`tests/reports.test.ts`, `tests/report-page.test.tsx`, `tests/share-loop.test.tsx`, `tests/leads.test.tsx`, `tests/abuse-protection.test.tsx`).
- `96da404` — Added `ARCHITECTURE.md`, `TESTS.md`, `README.md`, and `scripts/smoke.sh`.
- `7fed1dc` — Added `RETRO.md`, mocked `CUSTOMER_CONVERSATIONS.md`, and updated `PROMPTS.md` unverified failure slots.
**Learned:** Under Next.js 16 `cacheComponents` + `<Suspense>`, `GET /r/<missing>` flushes HTTP `200` headers before streaming `not-found.tsx` (`scripts/smoke.sh` updated to verify streamed `"Report not found"` UI cleanly).
**Stuck on:** `git add` / `git commit` failed in the standard sandbox (`Unable to create .git/index.lock: Operation not permitted`) until run with elevated sandbox access; also no live `LLM_API_KEY` calls or live customer discovery calls were executed locally (`PROMPTS.md`, `RETRO.md`, and `CUSTOMER_CONVERSATIONS.md` reflect those open inputs honestly).
**Tomorrow:** Deploy production build to Vercel, execute Supabase migrations and Resend domain DNS verification, run `./scripts/smoke.sh`, and fill live URL/screenshot placeholders.

---

## Day 6 — 2026-12-20
**Hours worked:** 3
**Shipped today:** no commits this day *(upcoming / submission day)*
**Learned:** NEEDS MY INPUT
**Stuck on:** NEEDS MY INPUT
**Tomorrow:** NEEDS MY INPUT

---

## Assumptions Resolved in Code

1. **Intake LLM endpoint & model choice (`lib/intake/client.ts`):** Defaults to an OpenAI-compatible chat completions endpoint (`https://api.openai.com/v1/chat/completions`, overridable via `LLM_API_BASE_URL`) targeting `INTAKE_LLM_MODEL = "gpt-6-luna"` with `temperature: 0`, `max_tokens: 1_500`, `12_000` ms timeout, and `response_format: { type: "json_object" }`.
2. **Routing split & frontier safety (`lib/engine/constants.ts`, `docs/engine-design.md`):** Assumed task-dependent easy shares (`EASY_SHARE_BY_TASK`: `0.70` classification/extraction, `0.60` summarisation, `0.50` chat/rag_qa, `0.25` code_generation, `0.20` agentic_multistep) and resolved `'must stay frontier'` to default `routing = 0` (`allowHybridRoutingOnFrontier = false`) so Tier 1 workloads are never silently routed to Tier 3.
3. **Caching & committed capacity assumptions (`lib/engine/constants.ts`, `lib/engine/calculator.ts`):** Assumed `DEFAULT_CACHE_HIT_RATE = 0.90`, `FALLBACK_MIN_CACHE_TOKENS = 1024` where providers omit exact cache minimums, and flat `COMMITTED_DISCOUNT = 0.20` applied strictly last to prevent double-counting.
4. **Open-weight model coverage (`data/pricing.ts`):** Used Together AI Meta serverless models (`meta-models/Muse-Spark-Open-816B-A42B` and `meta-models/Muse-Glimmer-30B`) rather than Groq or older Llama tiers because those were the two current open-weight models with public per-token pricing pages verified on `2026-12-18`.
5. **Subjective quality tier placements (`data/tiers.ts`, `MODEL_TIERS.md`):** Marked placements lacking standardized public task benchmarks (notably `classification_extraction`, `summarisation`, and certain regional/new models) with `basis: "judgment"` and documented rationale rather than inventing benchmark citations.
6. **Abuse-protection datastore & cap math (`lib/security/rate-limit.ts`, `lib/intake/spend.ts`, `supabase/migrations/20261218000004_abuse_protection_rpc.sql`):** Chose atomic Supabase Postgres RPCs (`check_and_increment_rate_limit`, `reserve_daily_spend`, `reconcile_daily_spend`) over a separate Redis vendor, reserving `$0.0025`/call against a `$2.00/day` default cap.
7. **Unbuilt / client-only edges (`app/r/[slug]/page.tsx`, `components/report/VerdictCtaBlock.tsx`):** Left dynamic OpenGraph image generation unimplemented for Round 1 (`app/r/[slug]/page.tsx` exports text metadata only), and left the `<$50/mo` price-drop alert form as local React confirmation state.

---

## NEEDS MY INPUT Items

- **Days 1–3 (`2026-12-15`–`2026-12-17`) & Day 6 (`2026-12-20`):** Supply what was planned/learned/blocked on calendar days with zero git commits (or confirm Day 1 should be `2026-12-21` instead of `2026-12-15`).
- **Live post-deploy verification (`README.md`, `PROMPTS.md`, `RETRO.md`):** Add production Vercel URL, 3 screenshots, demo link, any real live-LLM intake failure after setting `LLM_API_KEY`, and your personal self-ratings in `RETRO.md`.
