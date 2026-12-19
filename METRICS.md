# Product Metrics — LLM Cost Optimizer

Teams audit LLM spend **1–3 times per year** (around bill spikes, pricing updates, or new feature launches), so DAU/WAU engagement is the wrong metric. Success measures qualified pipeline generated for Meterline.

---

## 1. North Star Metric

**Weekly Qualified Call-Booked Reports** — number of unique reports per week with `efficiency === 'large'` (`>$1,000/mo` savings) or `monthlyBaselineUsd >= $2,000/mo` (excluding `"Example workload"` presets) where the visitor books a Meterline architecture/capacity review.

---

## 2. Three Causal Input Metrics

1. **Qualified Reports Created / Week:** Count of `POST /api/reports` rows where `isExample === false` and `total_monthly_current >= 2000`. Measures real ICP top-of-funnel reach and `/?ref=` viral coefficient (`reports.ref_slug`).
2. **Intake-to-Report Completion Rate:** `shareable_report_created ÷ (intake_submitted + manual_form_started)`. Tracks whether `Inferred` review friction or Zod form complexity blocks users before saving `/r/[slug]`.
3. **Qualified Report → Lead / Call Rate:** `(leads_saved + verdict_cta_clicked)` ÷ `qualified_report_viewed`. Directly determines customer acquisition cost against our `$10,500` 3:1 LTV:CAC ceiling.

---

## 3. "Instrument First" Events & Exact Code Hooks

*(Database attribution for `reports.ref_slug`, `spend_log`, and `leads` is already live; client analytics emission to PostHog/Vercel Analytics is `TODO` at the hooks listed below.)*

- `intake_submitted`, `intake_succeeded`, `intake_fallback_shown`: emit in `handleSubmit` inside `components/PlainEnglishIntake.tsx` (paired with server spend/failure telemetry already logged in `lib/intake/service.ts` and `lib/intake/spend.ts`).
- `example_loaded`: emit in `handleLoadExample` inside `components/WorkloadOptimizerForm.tsx` to exclude sample workloads from ICP metrics.
- `calculation_completed` & `report_created`: emit in `handleSubmit` and `handleCreateShareableReport` inside `components/WorkloadOptimizerForm.tsx` with `{ lineCount, efficiency, hasRefSlug }`.
- `report_shared`: emit in `handleCopyLink` and social link `onClick` handlers inside `components/report/ShareReportRow.tsx`.
- `verdict_cta_clicked` & `lead_submitted`: emit on the `"Book a call"` link in `components/report/VerdictCtaBlock.tsx` and inside `handleSubmit` in `components/report/ReportLeadForm.tsx`.

---

## 4. "Change Direction" Thresholds

Evaluate after **200 real qualified reports** (`>= $2,000/mo` baseline, non-example) or **6 weeks**, whichever occurs first:

- **If Intake-to-Report Completion `< 35%`:** Reduce required fields on `WorkloadLineCard.tsx` and default caching/batch sliders automatically rather than forcing manual review on every parameter.
- **If Qualified Report → Call-Booked `< 1.5%`** (`<= 2` calls per `200` qualified reports): Even at a `20%` close rate (`0.30%` overall conversion), Outbound loaded CAC (`$70 / 0.003 + $1,500 = $24,833`) breaches our `$10,500` 3:1 LTV:CAC guardrail. Replace the generic `"Book a call"` CTA in `VerdictCtaBlock.tsx` with a lower-friction async shadow-routing benchmark request.
