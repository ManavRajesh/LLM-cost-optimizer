# Unit Economics — LLM Cost Optimizer (Meterline)

*All financial assumptions below are explicitly marked as modeled planning inputs for Meterline (routing gateway + 20% committed multi-provider LLM capacity).*

---

## 1. Customer Lifetime Value (LTV) & Sales Cost Model

| Line Item | Value | Formula / Basis |
| --- | --- | --- |
| **Average Contract Value (ACV)** | `$30,000 / yr` (`$2,500 / mo`) | *Assumed* (gateway fee + committed capacity on ~$12k–$15k/mo post-optimization spend) |
| **Blended Gross Margin** | `35%` | *Assumed* (resale capacity spread + gateway software fee) |
| **Annual Gross Profit / Customer** | `$10,500 / yr` (`$875 / mo`) | `ACV × Gross Margin` = `30,000 × 0.35` |
| **Annual Logo Churn** | `33.3%` (`3.0 yrs` avg lifetime) | *Assumed* (`1 / 0.333 = 3.0 yrs`) |
| **Customer LTV (Gross Profit)** | **`$31,500`** | `ACV × Gross Margin × Lifetime` = `30,000 × 0.35 × 3.0` |
| **Max CAC for 3:1 LTV:CAC** | **`$10,500`** | `LTV / 3` = `31,500 / 3` |
| **Sales Cycle Length** | `45 days` | *Assumed* (discovery call → architecture/security review → contract) |
| **Sales Call Cost (Founder/AE time)** | `$300 / call` | *Assumed* (`2 hrs × $150/hr`) |

---

## 2. GTM Channel CAC & Break-Even Conversion Math

**Baseline Funnel Assumptions:** `report → call-booked` = `8.0%`, `call-booked → paying` = `20.0%` (`report → paying` = `1.60%`, i.e., `62.5` reports and `5.0` calls per won deal; sales call cost per won customer = `5 × $300 = $1,500`).

$$\text{Loaded CAC} = \frac{\text{Monthly Channel Cost}}{\text{Reports} \times r_{\text{call}} \times r_{\text{close}}} + \frac{\text{Sales Cost per Call}}{r_{\text{close}}}$$

| Channel | Cash / mo | Time Cost (`$150/hr`) | Total Cost / mo | Reports / mo | Cost / Report | Deals / mo (`1.6%`) | Cash CAC | Loaded CAC | LTV : Loaded CAC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Organic Communities** (HN, Slack, X) | `$0` | `$3,000` (`20 hrs`) | `$3,000` | `150` | `$20.00` | `2.40` | `$0` | **`$2,750`** | `11.5x` |
| **Founder Outbound** (targeted DMs/emails) | `$200` | `$2,250` (`15 hrs`) | `$2,450` | `35` | `$70.00` | `0.56` | `$357` | **`$5,875`** | `5.4x` |
| **Content / SEO & Pricing Teardowns** | `$500` | `$1,500` (`10 hrs`) | `$2,000` | `90` | `$22.22` | `1.44` | `$347` | **`$2,889`** | `10.9x` |

**Break-even overall `report → paying` conversion (where `Loaded CAC = LTV = $31,500`, assuming `20%` close rate):**
- At `$20/report` (Organic): `20 / (31,500 − 1,500) = 0.067%` (`~0.33%` `report → call`).
- At `$70/report` (Outbound): `70 / (31,500 − 1,500) = 0.233%` (`~1.17%` `report → call`).

---

## 3. Path to `$1M` ARR in 18 Months

With `33.3%` annual churn (`~2.78%/mo` hazard; 18-month retention sum factor = `13.71`), reaching `$1,000,000` ARR requires **34 active paying customers** at Month 18 (~`2.48` new customers added/month):

| Scenario | ACV | Active Deals Needed | New Deals / mo | `report → call` | `call → paying` | Overall Conv. | Required Qualified Reports / mo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Baseline Funnel** | `$30,000` | `34` | `2.48` | `8.0%` | `20.0%` | `1.60%` | **`155`** |
| **Conservative Free-Tool Funnel** | `$30,000` | `34` | `2.48` | `3.0%` | `15.0%` | `0.45%` | **`551`** |
| **Mid-Market Focus** | `$60,000` | `17` | `1.24` | `4.0%` | `15.0%` | `0.60%` | **`207`** |

---

## 4. Assumptions Most Likely to Break (Stress-Test Notes)

1. **`8%` `report → call-booked` across all traffic is too optimistic:** Unqualified hobbyist traffic converts at `1%–3%` (Scenario 2: `551` reports/mo). Separating `large` (`>$1,000/mo` savings) CTAs in `VerdictCtaBlock.tsx` prevents wasting sales hours on tiny stacks.
2. **Calculator cannibalization on ACV:** If a prospect cuts a `$15k/mo` bill to `$6k/mo` using model downgrades and caching before booking, committed capacity sits on `$6k/mo` unless ACV combines capacity resale with a routing-gateway platform fee.
3. **`35%` gross margin is tight on pure token resale:** Pure API arbitrage often yields `10%–20%` gross margin; at `15%`, LTV drops from `$31,500` to `$13,500` (`3:1` CAC limit `$4,500`), making `$5,875` Outbound CAC upside-down.
4. **Infrastructure LLM intake cost is negligible:** At `WORST_CASE_INTAKE_RESERVE_USD = $0.0025` capped at `$2.00/day` (`lib/intake/spend.ts`), even full daily saturation adds `< $62/month` across Vercel + Supabase + Resend free/pro tiers.
