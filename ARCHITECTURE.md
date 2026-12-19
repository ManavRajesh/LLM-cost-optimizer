# Architecture — LLM Cost Optimizer (Meterline)

## System Diagram

```mermaid
flowchart LR
  U["User Browser (Home / and Report /r/[slug])"]
  UI["Client Form & State (WorkloadOptimizerForm + localStorage)"]
  INTAKE["POST /api/intake"]
  REPORTS["POST /api/reports"]
  LEADS["POST /api/leads"]
  ENGINE["Pure Engine (/lib/engine) + /data/pricing.ts + /data/tiers.ts"]
  LLM["OpenAI-Compatible Chat API (gpt-6-luna)"]
  DB["Supabase Postgres (reports, leads, spend_log, rate_limit + RPCs)"]
  EMAIL["Resend API (POST /emails)"]
  PAGE["SSR / PPR Route (/r/[slug] via getPublicReport)"]

  U --> UI
  UI -->|"Plain-English description"| INTAKE
  INTAKE -->|"check_and_increment_rate_limit + reserve/reconcile_daily_spend"| DB
  INTAKE -->|"JSON mode, 12s timeout, max 1 retry"| LLM
  INTAKE -->|"Draft lines with stated/inferred provenance"| UI
  UI -->|"Dynamic preview in browser"| ENGINE
  UI -->|"Submit validated lines + optional refSlug"| REPORTS
  REPORTS -->|"check_and_increment_rate_limit + insert report"| DB
  REPORTS -->|"Server-side authoritative calculation"| ENGINE
  REPORTS -->|"201 { slug, reportUrl }"| UI
  U -->|"Visit /r/[slug]"| PAGE
  PAGE -->|"Explicit non-PII allowlist query"| DB
  U -->|"Submit work email (optional company/role/spend)"| LEADS
  LEADS -->|"check_and_increment_rate_limit + upsert/insert lead"| DB
  LEADS -->|"Send report link + savings summary"| EMAIL
```

---

## Data Flow: Plain-English Input to Final Report

1. **Optional Plain-English Intake (`/api/intake`):**
   - On `/`, `PlainEnglishIntake` posts `{ description }` (`<= 1,500` chars) to `POST /api/intake` (`app/api/intake/route.ts`).
   - The route enforces per-IP rate limiting (`5/hour`) via Postgres RPC `check_and_increment_rate_limit`, validates the body with `IntakeRequestSchema`, checks `AI_DISABLED` and `LLM_API_KEY`, and atomically reserves worst-case spend (`$0.0025`) in `spend_log` via `reserve_daily_spend`.
   - `callOpenAiIntakeLlm` sends `INTAKE_SYSTEM_PROMPT` and the delimited user description (`<untrusted_workload_description>`) to `gpt-6-luna` in JSON mode. `runIntake` validates against `IntakeResultSchema`, retries at most once with validation errors appended, reconciles actual spend in a `finally` block, and returns structured `{ value, source: "stated" | "inferred", note? }` lines (`HTTP 200` on both success and clean fallbacks).
2. **User Review & Local Preview (`/`):**
   - Extracted lines populate directly into the editable `WorkloadOptimizerForm`, visibly badging `inferred` values and displaying a review banner before any calculation runs.
   - Draft state persists in browser `localStorage` (`useSyncExternalStore` in `lib/workload-store.ts`, safely resetting on corrupt JSON) alongside any captured `?ref=<slug>` attribution (`lib/reports/referral.ts`).
   - Clicking **Calculate savings** runs Zod validation (`validateWorkloadDraft`), dynamically imports `@/lib/engine/calculator` for an immediate client preview, and simultaneously submits `{ lines, refSlug }` to `POST /api/reports`.
3. **Authoritative Server Calculation & Persistence (`POST /api/reports`):**
   - Enforces per-IP rate limiting (`20/hour`), validates lines with `CreateReportRequestSchema`, and runs `analyzeWorkload` **strictly on the server** (client-computed totals are never accepted or stored).
   - Generates a 10-character URL-safe slug (`generateReportSlug`, up to 3 attempts on unique violation `23505`) and inserts `slug`, `ref_slug`, `input`, `result`, and rounded totals into `public.reports`.
4. **Shareable Report Page (`/r/[slug]`):**
   - `app/r/[slug]/page.tsx` renders inside a `<Suspense fallback={<ReportLoadingSkeleton />}>` boundary (for Next.js `cacheComponents` / Partial Prerendering) and loads `getPublicReport(slug)`.
   - `getPublicReport` selects only non-PII report columns (`slug`, `created_at`, `input`, `result`, `total_monthly_current`, `total_monthly_optimised`, `annual_savings`) and validates them through `PublicReportSchema`, so lead emails/companies can never leak.
   - `PublicReportView` renders hero KPIs, `ShareReportRow` (copy link, X, LinkedIn, plus `/?ref=<slug>` CTA), lazy-loaded `LeverContributionChart` (SVG + accessible table), per-line breakdown cards, top-3 comparisons, collapsed `MethodologyPanel`, efficiency-verdict CTA, and `ReportLeadForm`.
5. **Lead Capture & Email Delivery (`POST /api/leads`):**
   - After results render, `ReportLeadForm` submits to `POST /api/leads` (`5/hour` per IP).
   - `createServerLead` trims/lowercases email, silently succeeds on non-empty honeypot (`website`) submissions without storing or emailing, inserts into `public.leads` with idempotent handling on `(report_id, email)` conflicts (`23505`), and sends HTML + plain-text email via `sendReportEmailViaResend` (8s timeout). If Resend fails or is unconfigured, the lead stays saved and the UI offers the copyable report link fallback.

---

## Why This Stack

- **Next.js 16 (App Router) + TypeScript Strict:** Keeps public SSR/PPR report pages (`/r/[slug]`), static methodology routes (`/pricing-sources`, `/model-tiers`), and server-only secret boundaries (`app/api/*`) in one deployable unit on Vercel.
- **Pure TypeScript Cost Engine (`/lib/engine`):** Isolates pricing math from I/O, LLMs, and React so calculations are deterministic, instant, testable with hand-computed micro-dollar arithmetic (`1 USD = 1,000,000 micros`), and never hallucinate prices or savings.
- **Zod Everywhere:** Enforces shared schemas across URL/slug validation, API boundaries, LLM structured outputs, Postgres non-PII allowlists, and verified pricing/tier catalogs (`/data/pricing.ts`, `/data/tiers.ts`).
- **Supabase Postgres (Service-Role Only):** Stores reports, leads, rate-limit counters, and daily LLM spend in one database with Row Level Security enabled and zero public policies, avoiding separate datastore/auth sprawl for an MVP.
- **Tailwind CSS + Vitest:** Lightweight CSS without runtime JS overhead and fast Node/jsdom unit + component tests in CI.

---

## How LLM Cost and Latency Are Bounded

- **Single LLM touchpoint:** Only `POST /api/intake` calls an LLM (`lib/intake/client.ts`); engine math, report rendering, and recommendations never call an LLM.
- **Latency caps:** Requests use an `AbortController` with a hard **12-second timeout** (`INTAKE_TIMEOUT_MS = 12_000`), `temperature: 0`, `response_format: { type: "json_object" }`, and at most **1 validation retry** (worst-case 2 sequential LLM calls max).
- **Token & model caps:** Input text is rejected above **1,500 characters** (`HTTP 400`), output is capped at **`max_tokens: 1,500`**, retry error feedback is bounded, and requests target `INTAKE_LLM_MODEL = "gpt-6-luna"` (OpenAI's smallest catalog tier: `$0.10/1M` input, `$0.50/1M` output).
- **Spend cap:** Daily spend is capped at `LLM_DAILY_SPEND_CAP_USD` (default **`$2.00/day`**) via atomic pre-reservation (`$0.0025`/call) and post-call reconciliation against `public.spend_log`, with an instant `AI_DISABLED=true` kill switch.

---

## Abuse protection

### 1. Serverless Rate Limiting Store (Postgres Atomic RPC)

- **Store choice & justification:** Rate limiting uses an atomic Postgres RPC (`public.check_and_increment_rate_limit`) over the `rate_limit` table in Supabase rather than adding an external Redis service (such as Upstash). Because Vercel serverless functions do not share process memory across cold starts or regions, an in-memory map alone cannot enforce limits in production. Using the existing Supabase Postgres instance eliminates a second network vendor/credential surface, shares our service-role RLS boundary, and provides row-level locking on `INSERT ... ON CONFLICT (key) DO UPDATE ... RETURNING *`. *(When Supabase is unconfigured in local/unit tests, `checkRateLimit` falls back to an in-memory map.)*
- **Configured limits (`RATE_LIMIT_RULES`):**
  - `POST /api/intake`: **5 requests / hour / IP** (protects LLM quota and prevents scraping/probing).
  - `POST /api/leads`: **5 requests / hour / IP** (prevents lead/email spam alongside the `(report_id, email)` unique constraint and `website` honeypot).
  - `POST /api/reports`: **20 requests / hour / IP** (allows iterating on multiple workloads while blocking bulk report creation).
  - Exceeded requests return HTTP `429` with a `Retry-After` header.
- **Safe `x-forwarded-for` & IP privacy (`lib/security/ip.ts`):**
  - Never trusts the client-spoofable leftmost IP in `x-forwarded-for`. Instead, checks `x-vercel-forwarded-for` -> `cf-connecting-ip` -> `x-real-ip` -> **rightmost** valid IP in `x-forwarded-for` (appended by the outermost trusted proxy).
  - Keys are stored as `${route}:${sha256(route + ":" + ip).slice(0, 24)}` so raw visitor IP addresses are never persisted in Postgres.

### 2. Server-Side Input & Payload Bounds

- `POST /api/intake` rejects any `description` longer than **1,500 characters** or blank strings with HTTP `400`, and caps LLM output at `max_tokens: 1,500`, `temperature: 0`, and a hard **12-second** `AbortController` timeout.
- `POST /api/reports` validates `<= 10` workload lines (`requestsPerMonth <= 1e10`, `avgInputTokens <= 1_050_000` in UI / schema bounds), recomputes the entire engine server-side, and ignores any client-supplied totals.

### 3. Hard Daily LLM Spend Cap (Atomic Reserve & Reconcile)

- **Default cap:** `LLM_DAILY_SPEND_CAP_USD` defaults to **`$2.00/day`** (`DEFAULT_DAILY_SPEND_CAP_USD = 2.0`), leaving `>= $3.00/day` headroom beneath a `$5.00/day` hard ceiling even under worst-case retries.
- **Worst-case reservation math (`WORST_CASE_INTAKE_RESERVE_USD = $0.0025`):**
  - On `gpt-6-luna` (`$0.10/1M` input, `$0.50/1M` output), Attempt 1 uses `<= 2,000` input + `<= 1,500` output tokens; a single validation retry uses `<= 4,000` input + `<= 1,500` output tokens (`6,000` in + `3,000` out max = `$0.0021`, buffered to `$0.0025`).
- **Race-free execution:**
  1. Before calling the LLM, `reserveDailySpend` invokes `public.reserve_daily_spend(p_day, p_reserve_usd, p_cap_usd)`, which executes an atomic conditional `UPDATE spend_log SET usd = usd + p_reserve_usd WHERE day = p_day AND usd + p_reserve_usd <= p_cap_usd`. PostgreSQL's row lock under `READ COMMITTED` serializes concurrent reservations so parallel requests cannot overshoot the cap.
  2. In `production`, if Supabase configuration is missing, reservations **fail closed** (`allowed: false`) so unprotected LLM calls cannot execute.
  3. In a `finally` block after the call (or retry), `reconcileDailySpend` invokes `public.reconcile_daily_spend` to atomically adjust `spend_log.usd = greatest(0, usd - reserved + actual)` using actual token usage (`0` if the provider call failed before incurring cost).
- **Graceful capacity degradation:** When the daily cap is hit, `/api/intake` returns HTTP `200` `{ ok: false, code: "capacity", reason: "capacity" }`. `PlainEnglishIntake` displays **`"AI intake is resting for today, use the manual form."`**, while the manual form, deterministic engine, `/r/[slug]`, and lead capture continue operating normally.

---

## Scaling to 10,000 Reports / Day

At 10,000 reports/day (~3.65M rows/year, plus bursty traffic when a shared report goes viral on X or LinkedIn), these five architectural changes would eliminate the current bottlenecks:

1. **Async Queueing for Email & Burst Intake:**
   - *Current state:* `POST /api/leads` awaits Resend (`<= 8s`), and `POST /api/intake` awaits up to 2 LLM round-trips synchronously inside the HTTP handler.
   - *Change:* Enqueue Resend sends in a durable queue (e.g., Upstash QStash, Vercel Queues, or Supabase `pgmq`) right after the `leads` insert so `POST /api/leads` returns in `<100ms` with automatic retries/backoff on Resend 429/5xx. For intake bursts, pair synchronous quick timeouts with a queue/streaming fallback if latency spikes.
2. **Caching Engine Results & Public Report Reads:**
   - *Current state:* Every `POST /api/reports` re-runs `analyzeWorkload` and inserts a fresh `reports` row even for identical payloads (e.g., the "Example workload" preset), and every `/r/[slug]` visit hits Supabase directly.
   - *Change:* Canonicalize `(lines, options)` + pricing/tier catalog version into a SHA-256 hash so identical inputs reuse cached `WorkloadAnalysis` payloads (and optionally deduplicate example preset reports), and wrap `getPublicReport(slug)` in Next.js cache tags / Redis so viral `/r/[slug]` views do not query Postgres repeatedly.
3. **CDN Caching for OG Images:**
   - *Current state:* No OG image route exists yet in `app/`.
   - *Change:* When adding `/r/[slug]/opengraph-image` (or `/api/og`), render PNGs via `next/og` (`ImageResponse`) with `Cache-Control: public, max-age=31536000, s-maxage=31536000, immutable` (keyed by `slug` + catalog version) so Vercel's Edge CDN absorbs 100% of repeat social crawler fetches (X, LinkedIn, Slack).
4. **Database Indexes, Cleanup, & Row Pruning:**
   - *Current state:* Existing migrations index `reports(slug)` (unique), `reports(created_at desc)`, `reports(ref_slug)` (partial), `leads(report_id)`, `leads(created_at desc)`, `(report_id, email)` (unique), `spend_log(day)`, and `rate_limit(key)`.
   - *Change:* Add an index on `rate_limit(window_start)` plus a scheduled cleanup job (`pg_cron` or Supabase Edge Function) to purge expired rate-limit keys so the table stays tiny. At 3.65M reports/year, partition `reports` by `created_at` (monthly) or store compact engine summary columns while pruning/archiving full `result` JSONB blobs older than 90 days.
5. **Dedicated In-Memory Rate-Limit Store (Redis):**
   - *Current state:* Every `POST` to `/api/intake`, `/api/reports`, and `/api/leads` hits Supabase via Postgres RPC `check_and_increment_rate_limit`.
   - *Change:* Swap the implementation inside `checkRateLimit` (`lib/security/rate-limit.ts`) to Upstash Redis (HTTP/REST sliding-window counters) with automatic TTL expiration. That keeps viral/bot spikes completely off the primary Postgres connection pool and eliminates row-lock contention on `rate_limit`.

---

## Current Gaps / Unverified Items in Code

- **OpenGraph images are not implemented yet:** No `opengraph-image` route, `/api/og` endpoint, or `og:image` metadata exists in `app/` yet (`app/r/[slug]/page.tsx` sets only `title` and `description`).
- **Live upstream LLM compatibility for `gpt-6-luna`:** `lib/intake/client.ts` calls `https://api.openai.com/v1/chat/completions` (or `LLM_API_BASE_URL` if set) using `INTAKE_LLM_MODEL = "gpt-6-luna"` from `data/pricing.ts`. All intake tests mock `llmClient` / `fetch`; end-to-end compatibility against a live LLM endpoint must be confirmed against your configured provider/model alias.
- **"Price-drop email" CTA on efficient reports is client-only:** In `components/report/VerdictCtaBlock.tsx`, submitting the email alert form on `small` or `already-efficient` reports validates the email and shows a confirmation in local React state (`subscribed = true`) — it does **not** currently call `/api/leads` or persist to Supabase.
