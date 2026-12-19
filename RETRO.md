# Retrospective — LLM Cost Optimizer (Meterline)

## 1. The hardest bug I hit and how I found it

The hardest issue I hit came out when running mobile Lighthouse against the production `next start` build rather than Vitest or `next dev`. Home `/` scored only 70 on Performance with 3,070 ms Total Blocking Time, 2,990 ms Max Potential FID, and 165 KiB of unused JavaScript. Meanwhile, `/r/[slug]` scored 84 on Performance, failed `label-content-name-mismatch` in Accessibility, and threw `Minified React error #418 (args[]=HTML)` on the Partial Prerendered shell.

Inspecting the built chunks showed that `'use client'` components were pulling heavy server and data modules into browser bundles. `ReportLeadForm.tsx` and `VerdictCtaBlock.tsx` imported lead constants alongside `zod` from `lib/leads/service.ts`, while report components imported formatting helpers through the `@/lib/engine` barrel, dragging the full calculator, `/data/pricing.ts`, and `/data/tiers.ts` into the client bundle. Even the SVG chart and home-page engine were loaded eagerly. Separately, running `scripts/smoke.sh` (`96da404`) surfaced another Next.js 16 `cacheComponents` surprise: `GET /r/notfound00` flushed HTTP 200 headers before streaming the `app/r/[slug]/not-found.tsx` boundary.

I split Zod-free constants into `lib/leads/constants.ts`, switched client imports in `components/report/ReportLeadForm.tsx`, `VerdictCtaBlock.tsx`, and `ShareReportRow.tsx` to `@/lib/engine/money`, wrapped `LeverContributionChart.tsx` in `LazyLeverChart.tsx` (`next/dynamic`), dynamically imported `@/lib/engine/calculator` in `components/WorkloadOptimizerForm.tsx`, removed mismatched `aria-label` attributes (`e6932c9`, `a329589`), and updated `scripts/smoke.sh` to accept streamed not-found UI (`96da404`). Home Performance jumped from 70 to 98, `/r/[slug]` Performance hit 100, and Accessibility reached 100 (with React `#418` under PPR remaining noted in audit results).

---

## 2. A decision I reversed

The clearest reversal happened between the initial engine specification and `docs/engine-design.md` (`f43d6ea`). The original prompt suggested using hybrid routing to a small model as the alternative to model downgrade whenever `qualityRequirement` was set to `'must stay frontier'`.

While formalizing the lever sequence in `docs/engine-design.md`, testing that assumption against the meaning of the quality tiers exposed a contradiction: routing 25% to 70% of requests (`EASY_SHARE_BY_TASK`) to a Tier 3 small model violates a strict `'must stay frontier'` guarantee on that traffic. On top of that, computing prompt caching and batch discounts before routing broke whenever the target frontier model and routed Tier 3 model had different pricing rules, such as `ministral-3-3b-25-12` lacking caching (`cache: null`) or `deepseek-flash` and Together AI offering no batch discount.

I reversed that design in `docs/engine-design.md` and `lib/engine/calculator.ts` (`f43d6ea`). By default, `'must stay frontier'` sets `routing = 0` (`allowHybridRoutingOnFrontier` defaults to `false`, verified in `tests/engine.test.ts`), limiting automatic switches to cheaper Tier 1 alternatives while surfacing hybrid routing only as an explicit opt-in option. I also moved caching and batch evaluation strictly after routing, splitting traffic into separate `{ hardBucket, easyBucket }` slices so every model's own cache thresholds and batch multipliers apply accurately without double-counting.

---

## 3. How my intake prompt evolved

**NEEDS MY INPUT**

From inspecting `git log` (`1233eb9`..`96da404`), `lib/intake/prompts.ts`, `lib/intake/schema.ts`, `lib/intake/service.ts`, `tests/intake-schema.test.ts`, and `tests/intake-route.test.ts` (`dd5f21a`), plus this workspace's conversation transcript, there is no recorded instance of an early intake prompt version failing on a live input and being iterated in code. Both `INTAKE_SYSTEM_PROMPT` (delimiters `<untrusted_workload_description>`, `Object.keys(MODEL_PRICING)` model restrictions, `source: 'stated' | 'inferred'` rules) and `IntakeResultSchema` (`.superRefine` provider-model cross-checks and hard numeric bounds), along with tag neutralization in `buildIntakeUserPrompt` and single-retry error feedback in `runIntake`, were implemented cleanly in `dd5f21a`. All 14 intake tests run against mocked `LlmClient` / `fetch` responses rather than a live `LLM_API_KEY`. The only intake failure logged in the transcript was a test-assertion selector collision in `tests/intake-ui.test.tsx` (`a329589`), where `getAllByText("Inferred")` matched the review banner text alongside the 6 field badges.

**Question for you:** What real plain-English workload description broke an early draft of `INTAKE_SYSTEM_PROMPT` or `IntakeResultSchema` when you tested against a live LLM, and what change fixed it?

---

## 4. How I used AI coding tools

My workflow split planning from implementation: I used Claude to plan the project roadmap and write the step-by-step prompts, and used Antigravity to inspect documentation, write code and tests, run `lint` / `typecheck` / `vitest`, and commit completed milestones (`1233eb9` through `96da404`). I reviewed design docs (`docs/engine-design.md`), verified pricing tables (`PRICING_SOURCES.md`) and quality tiers (`MODEL_TIERS.md`), and kept judgment-heavy and founder-owned artifacts out of AI delegation: customer conversations (`CUSTOMER_CONVERSATIONS.md`), go-to-market (`GTM.md`), unit economics, product metrics (`METRICS.md`), my build log (`BUILD_LOG.md`), this retrospective (`RETRO.md`), and the `Decisions` section of `README.md`.

One real AI-generated mistake caught and fixed in the history happened in `components/report/ShareReportRow.tsx` (`e6932c9`). Antigravity added `aria-label="Share report on X"` and `aria-label="Share report on LinkedIn"` onto anchor links whose visible text was `"Share on X"` and `"Share on LinkedIn"`. Because the `aria-label` replaced the visible phrasing instead of preserving the visible label substring (WCAG 2.5.3 Label in Name), the mobile Lighthouse audit failed the `label-content-name-mismatch` check on `/r/[slug]`. Removing the conflicting `aria-label` attributes so the visible link text served as the accessible name—and updating the assertions in `tests/share-loop.test.tsx`—cleared the audit failure and raised `/r/[slug]` Accessibility to 100.

---

## 5. Self-rating

- **Discipline:** **NEEDS MY INPUT** (score `/10` and 1–2 sentences)
- **Code quality:** **NEEDS MY INPUT** (score `/10` and 1–2 sentences)
- **Design sense:** **NEEDS MY INPUT** (score `/10` and 1–2 sentences)
- **Problem-solving:** **NEEDS MY INPUT** (score `/10` and 1–2 sentences)
- **Product thinking:** **NEEDS MY INPUT** (score `/10` and 1–2 sentences)

---

## NEEDS MY INPUT Items & Answer Word Counts

### Items Requiring Your Input
1. **Question 3 (`How my intake prompt evolved`):** Provide one real plain-English input that broke an early version of `INTAKE_SYSTEM_PROMPT` or `IntakeResultSchema` against a live LLM and what edit fixed it (since `git log` and the conversation transcript contain only preventative mocked cases in `dd5f21a` and a test-selector fix in `a329589`).
2. **Question 5 (`Self-rating`):** Add your `/10` ratings and rationale sentences for `discipline`, `code quality`, `design sense`, `problem-solving`, and `product thinking`.

### Exact Word Counts per Answer
- **Answer 1 (The hardest bug I hit):** 216 words
- **Answer 2 (A decision I reversed):** 198 words
- **Answer 3 (How my intake prompt evolved):** 151 words *(marked `NEEDS MY INPUT` for real live-LLM failure)*
- **Answer 4 (How I used AI coding tools):** 185 words
- **Answer 5 (Self-rating):** 53 words *(marked `NEEDS MY INPUT` for your ratings and sentences)*
