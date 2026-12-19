# Customer Conversations (Meterline)

## A.R. — VP of Engineering, Series A SaaS (~$12,000/mo hypothetical LLM spend)

**persona context:** Runs high-volume customer support chat, RAG lookups over help docs, and nightly ticket classification on flagship OpenAI/Anthropic models.

**buyer reactions (to validate on a real call):**
- *"Finance keeps asking why our token bill doubled this quarter, but I am not letting an automatic router touch our customer-facing flagship prompts."*
- *"If your calculator guesses my prompt size or model from a paragraph, I want to see and edit every guess before trusting a savings number."*
- *"Don't pitch me a sales call if we are only going to save thirty bucks a month."*

**Hypothesis being stress-tested:**
Teams often tolerate overspending because they fear silent quality regressions from blind model downgrades more than list token rates.

**Corresponding product behavior implemented in repo:**
Matches three real safeguards already built in code: strict Tier 1 protection (`allowHybridRoutingOnFrontier = false` by default in `lib/engine/calculator.ts`, `f43d6ea`), visible `Inferred` badges + review banner prior to calculation (`components/WorkloadOptimizerForm.tsx`, `a329589`), and the honest `<$50/mo` `"already running efficiently"` verdict in `components/report/VerdictCtaBlock.tsx` (`e6932c9`).
