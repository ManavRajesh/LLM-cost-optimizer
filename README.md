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

TODO
