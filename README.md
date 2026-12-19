# LLM Cost Optimizer (Meterline)

**LLM Cost Optimizer** helps engineering and finance teams model their monthly LLM spend across six providers and pinpoint exact, non-overlapping savings from model downgrades, easy-request routing, prompt caching, batch APIs, and 20% committed capacity. Every price and quality tier comes from verified catalog files in code, runs deterministically without LLMs, and generates a shareable report with optional plain-English intake.

**Live URL:** TODO: Add production Vercel / custom domain URL (e.g. `https://cost.yourdomain.com`)

**Demo Video:** TODO: Add Loom / MP4 walkthrough link

---

## Screenshots

- **Home — Plain-English Intake & Workload Form:** `TODO: Add screenshot (e.g. docs/screenshots/home-form.png)`
- **Shareable Report (`/r/[slug]`) — Hero Savings & Lever Breakdown Chart:** `TODO: Add screenshot (e.g. docs/screenshots/report-hero-chart.png)`
- **Model Comparison & Lead Capture (`/r/[slug]`):** `TODO: Add screenshot (e.g. docs/screenshots/report-comparison-leads.png)`

---

## Quick Start

### 1. Install

```bash
git clone <your-repo-url>
cd LLM-cost-optimizer
npm ci
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values (never commit `.env.local`):

```bash
cp .env.example .env.local
```

| Variable | Description | Scope |
| --- | --- | --- |
| `AI_DISABLED` | Set `"true"` to turn off `/api/intake` while keeping manual calculation working (`"false"` by default) | Server |
| `LLM_API_KEY` | OpenAI-compatible API key for `/api/intake` (optional `LLM_API_BASE_URL` overrides the chat completions URL) | Server |
| `LLM_DAILY_SPEND_CAP_USD` | Hard daily USD ceiling for `/api/intake` (`2.00` default) | Server |
| `SUPABASE_URL` | Production or local Supabase project URL | Server |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase `service_role` key (all DB access runs server-side behind RLS) | Server |
| `RESEND_API_KEY` | Resend API key for report follow-up emails | Server |
| `RESEND_FROM_EMAIL` | Verified sender address, e.g. `Meterline <reports@mail.yourdomain.com>` | Server |
| `NEXT_PUBLIC_SITE_URL` | Public origin without trailing slash (e.g. `http://localhost:3000` locally, `https://your-domain` in prod) | Client + Server |

### 3. Apply Supabase Migrations

Run all 4 SQL files in `supabase/migrations/` in order against your Supabase Postgres database (via `npx supabase link` + `npx supabase db push`, or in the Supabase SQL Editor).

### 4. Run Locally & Verify

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To run all static checks and the test suite:

```bash
npm run lint && npm run typecheck && npm test
```

### 5. Deploy to Vercel

1. Connect the GitHub repository in Vercel (Next.js preset, `npm run build`).
2. Add all variables from `.env.example` in **Vercel → Project Settings → Environment Variables**.
3. Attach your custom domain matching `NEXT_PUBLIC_SITE_URL`.
4. Verify the live deployment with the smoke script:

```bash
./scripts/smoke.sh https://your-domain.com
# Optionally test live lead capture + Resend email delivery:
SMOKE_TEST_EMAIL=you@yourdomain.com ./scripts/smoke.sh https://your-domain.com
```

---

## Email Delivery Setup (Resend)

Report follow-up emails are sent server-side via Resend after a lead is saved. To enable real email delivery in production:

1. **Create a Resend account & add your domain:** In the Resend dashboard, go to **Domains → Add Domain** and enter your sending domain or subdomain (recommended: a dedicated subdomain such as `mail.yourdomain.com`).
2. **Verify DNS records:** Add the **SPF** (`TXT`) and **DKIM** (`TXT` / `CNAME`) records provided by Resend to your DNS provider (Cloudflare, Route 53, Vercel DNS, etc.) and wait until Resend shows the domain as **Verified**. Adding a `DMARC` (`TXT`) record at `_dmarc` is also recommended.
3. **Create a scoped API key:** In Resend, go to **API Keys → Create API Key** with **Sending access** scoped to your verified domain.
4. **Configure environment variables:** Set the following in `.env.local` (local) and in **Vercel → Project Settings → Environment Variables** (production/preview):
   - `RESEND_API_KEY`: your `re_...` API key (server-only).
   - `RESEND_FROM_EMAIL`: a sender on your verified domain, e.g. `Meterline <reports@mail.yourdomain.com>`.
   - `NEXT_PUBLIC_SITE_URL`: your canonical public origin without a trailing slash (e.g. `https://cost.yourdomain.com`), used to build `/r/<slug>` links inside emails.
5. **Note on unverified accounts:** Without a verified domain, Resend restricts sandbox sending (`onboarding@resend.dev`) to your own Resend account email. If email delivery fails or is unconfigured, leads are still saved in Supabase and the UI displays the copyable report link fallback.

---

## Decisions

1. **Deterministic pure micro-dollar engine over runtime LLM advice ([calculator.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/engine/calculator.ts), [money.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/engine/money.ts)):** All baseline math and savings recommendations run deterministically in integer micro-dollars (`1 USD = 1,000,000` micros) from static TypeScript catalogs (`/data/pricing.ts`, `/data/tiers.ts`) so prices and math never hallucinate or drift. *Trade-off:* Catalog updates require manual verification and commits rather than live scraping.
2. **Strict `'must stay frontier'` routing protection & post-routing bucketing ([engine-design.md](file:///Users/manavrajesh/LLM-cost-optimizer/docs/engine-design.md), [constants.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/engine/constants.ts)):** Reversed the draft assumption of always routing easy requests to a Tier 3 model on frontier workloads (`allowHybridRoutingOnFrontier = false` by default), and evaluated caching/batch per `{ hardBucket, easyBucket }` after routing so small models without caching/batch support never borrow frontier discounts.
3. **Existing Postgres RPCs for serverless rate limiting & spend caps ([rate-limit.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/security/rate-limit.ts), [spend.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/intake/spend.ts), [abuse_protection_rpc.sql](file:///Users/manavrajesh/LLM-cost-optimizer/supabase/migrations/20261218000004_abuse_protection_rpc.sql)):** Reused Supabase Postgres row-locking RPCs (`check_and_increment_rate_limit`, `reserve_daily_spend`) with hashed SHA-256 rightmost IPs (`ip.ts`) instead of adding Upstash Redis. *Trade-off:* One SQL round-trip per write route instead of sub-millisecond edge Redis, keeping the MVP free of extra vendors and cleanly swappable at higher QPS.
4. **Authoritative server-side calculation & PII-allowlisted public reads ([reports/service.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/reports/service.ts)):** `POST /api/reports` ignores client-calculated numbers and recomputes `analyzeWorkload` on the server; `getPublicReport` selects explicit non-PII columns through `PublicReportSchema` while `leads` stays strictly behind service-role RLS (`20261218000001_initial_schema.sql`).
5. **Bounded single-model intake & split client bundles ([intake/client.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/intake/client.ts), [leads/constants.ts](file:///Users/manavrajesh/LLM-cost-optimizer/lib/leads/constants.ts), [LazyLeverChart.tsx](file:///Users/manavrajesh/LLM-cost-optimizer/components/report/LazyLeverChart.tsx)):** Restricted the sole LLM call to `gpt-6-luna` (`temperature: 0`, `1,500`-char cap, `12s` timeout, max 1 retry, `$2.00/day` cap with calm manual fallback), and split Zod and engine logic out of client bundles so mobile Lighthouse scores 98 on `/` and 100 on `/r/[slug]`.
