# Landing Copy — LLM Cost Optimizer (Meterline)

Every claim below is grounded in the implemented calculator (`/lib/engine`), verified catalog (`/data/pricing.ts`, `/data/tiers.ts`), and server routes (`/api/intake`, `/api/reports`, `/api/leads`).

---

## Hero Headline Options (<= 10 words each)

1. **Chosen (`8 words`):** Cut your LLM bill without breaking production quality.
2. **Option B (`8 words`):** See where your AI stack overspends on tokens.
3. **Option C (`8 words`):** Audit every LLM workflow's token bill in seconds.

---

## Subheadline (20 words, <= 25 words)

Compare downgrades, routing, prompt caching, batching, and 20% committed capacity across six providers using deterministic math and verified list prices.

---

## Primary CTA Copy

- **Calculator Submit CTA (Primary):** `Calculate savings`
- **Hero Scroll / Jump CTA:** `Start free audit` (`#calculator`)
- **Post-Calculation Share CTA:** `Create shareable report`

---

## Social Proof Block — **MOCKED**

> **Label in UI & Copy:** `MOCKED` (Placeholder examples illustrating typical workload shapes — not verified customer testimonials or live telemetry.)

- **Header:** `MOCKED — Illustrative workload examples (replace with verified customer logos/quotes)`
- **Card 1 (`MOCKED`):** *"Swapping our classification jobs off flagship frontier models and enabling batch API cut nightly spend without touching our main chat pipeline."* — **Mocked Series A Support SaaS · Estimated example**
- **Card 2 (`MOCKED`):** *"Putting a 3,000-token RAG system prompt behind automatic caching lowered input spend dramatically with zero prompt changes."* — **Mocked Seed DevTools Team · Estimated example**
- **Card 3 (`MOCKED`):** *"Keeping coding prompts on Tier 1 while routing 25% of simple boilerplate requests showed exactly where committed capacity still helps."* — **Mocked Growth Engineering Org · Estimated example**

---

## FAQ (5 Questions Grounded in Actual Code)

### 1. Is my data stored?
Draft inputs save automatically in your browser's `localStorage` (`llm-cost-optimizer:workload:v1`) so you don't lose edits on reload. Nothing is written to our database unless you take an explicit server action:
- **Plain-English intake (`POST /api/intake`):** Sends up to 1,500 characters to an OpenAI-compatible chat endpoint to pre-fill the form. Our database logs only the aggregate UTC daily spend in `spend_log` and a SHA-256 hash of your IP address in `rate_limit`—never the raw description text or raw IP.
- **Shareable reports (`POST /api/reports`):** Stores your workload lines, server-calculated savings JSON, and optional `?ref=` referral slug in Supabase Postgres under a random 10-character slug (with Row Level Security enabled and zero public policies).
- **Email delivery (`POST /api/leads`):** Submitting your email on `/r/[slug]` stores your work email (plus optional company, role, and spend band) privately in `leads` and emails the link via Resend. Public `/r/[slug]` pages never expose lead fields. *(Note: the "tell me when prices drop" form shown when savings are under $50/mo currently confirms in browser state only and does not persist to the database.)*

### 2. How accurate is this?
Baseline costs use verified provider list prices (`/data/pricing.ts`, checked `2026-12-18` across 18 models and 6 providers) and integer micro-dollar arithmetic (`1 USD = 1,000,000 micros`)—never LLM-generated math. Optimization savings are deterministic estimates applied sequentially without double-counting using transparent defaults:
- **Prompt caching:** Assumes a **90%** steady-state cache hit rate (10% pays write/miss cost) and falls back to **1,024** minimum cacheable tokens where a provider does not publish an exact threshold (`TODO(verify)` in `/data/pricing.ts`).
- **Easy-request routing:** Routes a task-dependent fraction to a Tier 3 small model (`70%` classification/extraction, `60%` summarisation, `50%` chat or RAG/Q&A, `25%` code generation, `20%` agentic/multi-step), and keeps routing off by default when **Must stay frontier** is selected.
- **Committed capacity:** Assumes a flat **20%** enterprise commitment discount applied last (`COMMITTED_DISCOUNT = 0.20`).
Actual invoices will vary with your true cache hit rate, TTL configuration, regional/private-inference surcharges, and negotiated vendor discounts.

### 3. Where do the model prices and quality tiers come from?
Every input/output rate, context window, long-context surcharge, batch discount, and cache write/read rate in `/data/pricing.ts` is linked to an official OpenAI, Anthropic, Google, Mistral, DeepSeek, or Together AI pricing page with a `checkedAt` date (`2026-12-18`). Quality tiers (`Tier 1` frontier, `Tier 2` strong, `Tier 3` good-enough/small) per task type live in `/data/tiers.ts` and cite public benchmarks, provider model cards, or documented engineering judgment. Full tables are published at `/pricing-sources` and `/model-tiers`.

### 4. Why do you apply the 20% committed-capacity discount last?
Applying the assumed `20%` discount after model downgrades, routing, caching, and batch pricing guarantees each lever only claims savings on remaining spend—preventing double counting so the breakdown chart always adds up to exact total savings.

### 5. Do I need an account, email, or the AI intake parser to use it?
No. Both the manual workload form and deterministic calculator work immediately with no login or email. Plain-English intake is strictly optional (and automatically falls back to the manual form if `AI_DISABLED=true`, `LLM_API_KEY` is unconfigured, or the `$2.00/day` spend cap is reached).
