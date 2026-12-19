# Developer Log — LLM Cost Optimizer

Concise technical log of implementation milestones verified in git history (`1233eb9`..`7fed1dc`), Vitest output, and production Lighthouse audits.

## 1. Project Foundation (`1233eb9`)
- Scaffolded Next.js `16.5.3` (App Router, `cacheComponents: true`, `partialPrefetching: true`), strict TypeScript, Tailwind CSS v4 (`@tailwindcss/turbopack`), ESLint (`eslint-config-next`), and Vitest (`vitest.config.mts`).
- Added `.env.example` placeholder contract, `.gitignore` `.env*` guard (`!.env.example`), and GitHub Actions CI (`.github/workflows/ci.yml`) running `npm run lint`, `npm run typecheck`, and `npm test` on Node LTS.

## 2. Official Pricing & Model Quality Catalogs (`1ef0d6e`)
- Researched official pricing documentation (`checkedAt: 2026-12-18`) across 6 providers (OpenAI, Anthropic, Google, Mistral, DeepSeek, Together AI — 18 models total) into typed `/data/pricing.ts` and `/data/tiers.ts`.
- Built deterministic Markdown generators (`scripts/gen-pricing-md.ts`, `scripts/gen-tiers-md.ts`) and sync tests (`tests/pricing.test.ts`, `tests/tiers.test.ts`) to guarantee `PRICING_SOURCES.md` and `MODEL_TIERS.md` stay identical to TypeScript sources.

## 3. Deterministic Micro-Dollar Cost Engine (`f43d6ea`)
- Designed (`docs/engine-design.md`) and implemented (`/lib/engine/*`) pure functions using integer micro-dollars (`1 USD = 1,000,000 micros`) so rounding never causes lever sums to drift.
- Enforced sequential non-overlapping attribution: `downgrade -> routing -> per-bucket prompt caching -> per-bucket batch pricing -> 20% committed capacity`. Challenged hybrid routing on `'must stay frontier'` by defaulting `allowHybridRoutingOnFrontier = false`.
- Verified with 9 hand-computed specification tests (`lib/engine/__tests__/calculator.test.ts`) and 6 edge-case/threshold tests (`tests/engine.test.ts`).

## 4. Guarded Plain-English Intake (`dd5f21a`)
- Implemented `IntakeResultSchema` (`lib/intake/schema.ts`) restricting `model` strictly to keys of `MODEL_PRICING`, attaching `{ value, source, note? }` provenance, and cross-checking provider/model via `.superRefine`.
- Implemented `POST /api/intake` (`app/api/intake/route.ts`) with `<untrusted_workload_description>` delimiter isolation, `1,500`-char input cap, `temperature: 0`, `max_tokens: 1_500`, `12s` `AbortController` timeout, single retry on validation failure, `AI_DISABLED` flag, and calm structured fallbacks (`tests/intake-schema.test.ts`, `tests/intake-route.test.ts`).

## 5. Accessible UI & Local Persistence (`a329589`)
- Built `/` manual workload form and `PlainEnglishIntake` (`components/*`) with inline Zod error mapping (`aria-describedby`), tooltips (`InfoTooltip.tsx`), `InferredBadge.tsx`, and versioned `localStorage` persistence (`lib/workload-store.ts` using `useSyncExternalStore` after ESLint caught `react-hooks/set-state-in-effect`).
- Added `/pricing-sources` and `/model-tiers` pages, landing copy (`LANDING_COPY.md`, `app/page.tsx`) with `MOCKED` social proof and 5-question FAQ, verified by `tests/workload-form.test.ts` and `tests/intake-ui.test.tsx`.

## 6. Persistence, Shareable Reports, Leads, Resend, & Abuse Protection (`e6932c9`)
- Added 4 Supabase Postgres migrations with RLS enabled and zero public policies (`reports`, `leads`, `spend_log`, `rate_limit`), unique `(report_id, email)` constraint, referral `ref_slug` tracking, and atomic RPCs (`check_and_increment_rate_limit`, `reserve_daily_spend`, `reconcile_daily_spend`).
- Built `POST /api/reports` (strictly server-side `analyzeWorkload`), PII-allowlisted `getPublicReport`, `/r/[slug]` (`PublicReportView.tsx`, SVG `LeverContributionChart.tsx`, `MethodologyPanel.tsx`, verdict CTA), `ShareReportRow.tsx` + `/?ref=` capture, `POST /api/leads` + `sendReportEmailViaResend` fallback, and safe `x-forwarded-for` rightmost-IP extraction.
- **Production Lighthouse audit fixes (`task-588` -> `task-652`):** Split `lib/leads/constants.ts`, replaced `@/lib/engine` barrel imports with `@/lib/engine/money` in client report components, lazy-loaded `LazyLeverChart.tsx` and calculator preview, removed mismatched `aria-label` strings in `ShareReportRow.tsx`, added `display: "swap"` and `prefers-reduced-motion` support. Mobile Lighthouse improved from `70 -> 98` Performance on `/` and `84 -> 100` Performance (`100` Accessibility, `96` Best Practices) on `/r/[slug]`, with zero secrets in `.next/static` (`1.5M`).

## 7. Operational Verification (`96da404`, `7fed1dc`)
- Added `ARCHITECTURE.md`, `TESTS.md`, `README.md`, `RETRO.md`, mocked `CUSTOMER_CONVERSATIONS.md`, and executable `scripts/smoke.sh` (updated to support streamed `200` + `"Report not found"` boundary under Next.js `cacheComponents`), verified end-to-end against local `next start` (`14/14` Vitest files, `63/63` tests passing, clean `eslint`, `tsc --noEmit`, and `next build`).
