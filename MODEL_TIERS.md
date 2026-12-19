# Model Quality Tiers

<!-- Auto-generated from /data/tiers.ts via `npm run gen:tiers`. Do not edit manually. -->

Tiers are scoped per task type: **Tier 1 (Frontier)**, **Tier 2 (Strong)**, and **Tier 3 (Good-enough / Small)**.

Each placement records its `basis` (`benchmark` | `documentation` | `judgment`) and an official `sourceUrl` verified in this session.

## Chat

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `documentation` | OpenAI flagship general-purpose model; TODO(verify) LMArena ranking. | [source](https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| OpenAI | `gpt-6.2-sol` | Tier 2 (Strong) | `documentation` | OpenAI mid-tier balancing intelligence and cost for everyday chat. | [source](https://developers.openai.com/api/docs/models/gpt-6.2-sol) |
| OpenAI | `gpt-6-luna` | Tier 3 (Good-enough / Small) | `documentation` | OpenAI smallest, cost-sensitive tier for high-volume chat. | [source](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `documentation` | Anthropic's most capable general-availability model; TODO(verify) LMArena ranking. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `documentation` | Anthropic's default flagship workhorse for complex conversations. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-sonnet-5-5` | Tier 2 (Strong) | `documentation` | Anthropic mid-tier combining speed and intelligence. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-haiku-5-5` | Tier 3 (Good-enough / Small) | `documentation` | Anthropic lowest-latency, lowest-price tier for lightweight chat. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `documentation` | Google's top deep-reasoning flagship; higher latency/cost than Neon for casual chat. | [source](https://aistudio.google.com/docs/models/gemini-4-carbon) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `documentation` | Google's fast frontier flagship for interactive chat. | [source](https://aistudio.google.com/docs/models/gemini-4-neon) |
| Google | `gemini-4-hydrogen` | Tier 2 (Strong) | `documentation` | Google's everyday fast and cost-efficient mid-tier. | [source](https://aistudio.google.com/docs/models/gemini-4-hydrogen) |
| Google | `gemini-3.5-flash-lite` | Tier 3 (Good-enough / Small) | `documentation` | Google's smallest general model for high-volume, cost-sensitive chat. | [source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) |
| Mistral | `mistral-large-4-0` | Tier 2 (Strong) | `judgment` | Mistral GA flagship, placed Tier 2 pending verified LMArena parity with $3-$8 frontier models. | [source](https://docs.mistral.ai/models/mistral-large-4-0) |
| Mistral | `mistral-small-4-0-26-03` | Tier 3 (Good-enough / Small) | `judgment` | Mistral mid-tier priced at high-volume budget rates ($0.15/$0.60); placed Tier 3 for chat quality. | [source](https://docs.mistral.ai/models/mistral-small-4-0-26-03) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `documentation` | Mistral smallest 3B model for lightweight and edge chat workloads. | [source](https://docs.mistral.ai/models/ministral-3-3b-25-12) |
| DeepSeek | `deepseek-v4-pro` | Tier 2 (Strong) | `judgment` | DeepSeek flagship reasoning tier, placed Tier 2 pending verified LMArena preference ranking. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 3 (Good-enough / Small) | `documentation` | DeepSeek fast budget tier (tier 2 of 2) for cost-sensitive chat. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 2 (Strong) | `judgment` | Flagship open-weight Meta MoE on Together, placed Tier 2 pending verified LMArena ranking. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 3 (Good-enough / Small) | `documentation` | Smaller 30B open-weight Meta serverless tier for budget chat. | [source](https://www.together.ai/models/muse-glimmer) |

## Classification / Extraction

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `judgment` | Flagship handles ambiguous edge-case schemas; no universal cross-provider extraction benchmark verified. | [source](https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| OpenAI | `gpt-6.2-sol` | Tier 1 (Frontier) | `judgment` | Mid-tier reasoning reaches frontier parity on structured JSON extraction and classification. | [source](https://developers.openai.com/api/docs/models/gpt-6.2-sol) |
| OpenAI | `gpt-6-luna` | Tier 2 (Strong) | `judgment` | High-volume tier handles standard classification/extraction cleanly at $0.10/$0.50. | [source](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `judgment` | Highest capability for subtle taxonomy edge cases; typically cost-overkill for simple classification. | [source](https://platform.claude.com/docs/en/models/overview) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `judgment` | Flagship workhorse handles complex multi-label extraction reliably. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-sonnet-5-5` | Tier 1 (Frontier) | `judgment` | Strong mid-tier achieves frontier parity on structured extraction tasks. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-haiku-5-5` | Tier 2 (Strong) | `judgment` | Fast low-cost tier is strong on high-volume classification and schema extraction. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `judgment` | Deep-reasoning flagship handles complex extraction; over-provisioned for simple tagging. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `judgment` | Fast frontier tier handles complex structured extraction with lower latency than Carbon. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-hydrogen` | Tier 1 (Frontier) | `judgment` | Gemini 4 mid-tier reaches frontier parity for structured classification/extraction. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-3.5-flash-lite` | Tier 2 (Strong) | `judgment` | Purpose-built for high-volume classification and extraction at low cost. | [source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) |
| Mistral | `mistral-large-4-0` | Tier 1 (Frontier) | `judgment` | Mistral flagship handles complex multi-field extraction reliably. | [source](https://docs.mistral.ai/models/mistral-large-4-0) |
| Mistral | `mistral-small-4-0-26-03` | Tier 2 (Strong) | `judgment` | Strong cost-effective mid-tier for structured extraction and routing. | [source](https://docs.mistral.ai/models/mistral-small-4-0-26-03) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `judgment` | 3B edge model suitable for simple, well-defined classification labels. | [source](https://docs.mistral.ai/models/ministral-3-3b-25-12) |
| DeepSeek | `deepseek-v4-pro` | Tier 1 (Frontier) | `judgment` | Flagship reasoning model handles complex schema validation and extraction. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 2 (Strong) | `judgment` | Fast low-cost tier handles standard classification and extraction well. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 1 (Frontier) | `judgment` | 816B-A42B open-weight flagship handles complex extraction schemas. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 2 (Strong) | `judgment` | 30B model is strong on lightweight classification and entity extraction. | [source](https://www.together.ai/models/muse-glimmer) |

## Summarisation

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `judgment` | 1.05M context and flagship synthesis; no cross-provider summarisation leaderboard verified. | [source](https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| OpenAI | `gpt-6.2-sol` | Tier 2 (Strong) | `judgment` | Strong mid-tier 1.05M context synthesis at 4x lower token price than Astra. | [source](https://developers.openai.com/api/docs/models/gpt-6.2-sol) |
| OpenAI | `gpt-6-luna` | Tier 3 (Good-enough / Small) | `judgment` | Cost-first tier for short/medium-document high-volume summarisation. | [source](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `judgment` | 1M context at flat pricing with top-tier nuance preservation. | [source](https://platform.claude.com/docs/en/models/overview) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `judgment` | 1M context at flat pricing with flagship synthesis quality. | [source](https://platform.claude.com/docs/en/models/overview) |
| Anthropic | `claude-sonnet-5-5` | Tier 2 (Strong) | `judgment` | Strong mid-tier 1M context summarisation with good speed/cost balance. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-haiku-5-5` | Tier 3 (Good-enough / Small) | `judgment` | Budget tier for concise summaries; note 5x surcharge above 100K input tokens. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `judgment` | 1M unified context at flat pricing for dense technical summarisation. | [source](https://aistudio.google.com/docs/models/gemini-4-carbon) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `judgment` | 1M unified context with fast frontier synthesis. | [source](https://aistudio.google.com/docs/models/gemini-4-neon) |
| Google | `gemini-4-hydrogen` | Tier 2 (Strong) | `judgment` | 1M unified context at flat pricing for strong everyday summarisation. | [source](https://aistudio.google.com/docs/models/gemini-4-hydrogen) |
| Google | `gemini-3.5-flash-lite` | Tier 3 (Good-enough / Small) | `judgment` | High-volume low-cost summarisation across 1M input context. | [source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) |
| Mistral | `mistral-large-4-0` | Tier 2 (Strong) | `judgment` | 1M context flagship placed Tier 2 for long-document synthesis. | [source](https://docs.mistral.ai/models/mistral-large-4-0) |
| Mistral | `mistral-small-4-0-26-03` | Tier 3 (Good-enough / Small) | `judgment` | 256K context budget tier for standard document digests. | [source](https://docs.mistral.ai/models/mistral-small-4-0-26-03) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `judgment` | 3B small model suited only for short, low-stakes summaries. | [source](https://docs.mistral.ai/models/ministral-3-3b-25-12) |
| DeepSeek | `deepseek-v4-pro` | Tier 2 (Strong) | `judgment` | 1M context flagship placed Tier 2 for technical summarisation. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 3 (Good-enough / Small) | `judgment` | 1M context budget tier for high-volume summarisation. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 2 (Strong) | `judgment` | 1M context open-weight flagship placed Tier 2 for synthesis. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 3 (Good-enough / Small) | `judgment` | 128K context 30B model for lightweight summarisation. | [source](https://www.together.ai/models/muse-glimmer) |

## Code Generation

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `documentation` | OpenAI flagship for complex coding; TODO(verify) SWE-bench and LiveBench coding scores. | [source](https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| OpenAI | `gpt-6.2-sol` | Tier 2 (Strong) | `documentation` | OpenAI mid-tier coding balance below Astra. | [source](https://developers.openai.com/api/docs/models) |
| OpenAI | `gpt-6-luna` | Tier 3 (Good-enough / Small) | `documentation` | Small tier suited to simple boilerplate, autocomplete, and small scripts. | [source](https://developers.openai.com/api/docs/models) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `documentation` | Anthropic's most capable model for complex software engineering; TODO(verify) SWE-bench score. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `documentation` | Anthropic's default flagship workhorse for coding workloads. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-sonnet-5-5` | Tier 2 (Strong) | `documentation` | Strong mid-tier coding balance of speed and intelligence. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-haiku-5-5` | Tier 3 (Good-enough / Small) | `documentation` | Fast small tier for lightweight code edits and boilerplate. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `documentation` | Google deep-reasoning flagship for complex engineering and verification. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `documentation` | Explicitly positioned by Google for interactive coding and science. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-hydrogen` | Tier 2 (Strong) | `documentation` | Everyday fast coding tier below Carbon and Neon. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-3.5-flash-lite` | Tier 3 (Good-enough / Small) | `documentation` | Lowest-cost general tier for simple code generation tasks. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Mistral | `mistral-large-4-0` | Tier 2 (Strong) | `documentation` | Mistral top generalist coding tier; placed Tier 2 pending verified SWE-bench parity. | [source](https://docs.mistral.ai/inference/model-selection) |
| Mistral | `mistral-small-4-0-26-03` | Tier 3 (Good-enough / Small) | `documentation` | Smaller fast generalist tier for routine code snippets. | [source](https://docs.mistral.ai/inference/model-selection) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `documentation` | 3B edge model suited only for trivial autocomplete/scripts. | [source](https://docs.mistral.ai/inference/model-selection) |
| DeepSeek | `deepseek-v4-pro` | Tier 1 (Frontier) | `judgment` | DeepSeek flagship reasoning/coding tier; TODO(verify) direct SWE-bench leaderboard page. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 3 (Good-enough / Small) | `judgment` | Fast budget tier for simple code generation and diffs. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 2 (Strong) | `judgment` | Open-weight flagship MoE; placed Tier 2 pending direct SWE-bench leaderboard verification. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 3 (Good-enough / Small) | `judgment` | 30B small open-weight tier for simple scripting and completion. | [source](https://www.together.ai/models/muse-glimmer) |

## RAG / Q&A

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `judgment` | 922K max input tokens and flagship grounded synthesis; no universal RAG leaderboard verified. | [source](https://developers.openai.com/api/docs/models/gpt-6.3-astra) |
| OpenAI | `gpt-6.2-sol` | Tier 2 (Strong) | `judgment` | 922K max input tokens with strong mid-tier cost/accuracy balance for RAG. | [source](https://developers.openai.com/api/docs/models/gpt-6.2-sol) |
| OpenAI | `gpt-6-luna` | Tier 3 (Good-enough / Small) | `judgment` | High-volume low-cost Q&A over retrieved chunks; note 2x surcharge above 272K input. | [source](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `judgment` | 1M context without long-context surcharge and top faithfulness. | [source](https://platform.claude.com/docs/en/build-with-claude/context-windows) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `judgment` | 1M context without long-context surcharge for complex grounded Q&A. | [source](https://platform.claude.com/docs/en/build-with-claude/context-windows) |
| Anthropic | `claude-sonnet-5-5` | Tier 2 (Strong) | `judgment` | 1M context without long-context surcharge; strong mid-tier RAG. | [source](https://platform.claude.com/docs/en/build-with-claude/context-windows) |
| Anthropic | `claude-haiku-5-5` | Tier 3 (Good-enough / Small) | `judgment` | Fast low-cost RAG Q&A for short/medium retrieval; 5x surcharge above 100K input. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `judgment` | 1M unified context at flat pricing for complex multi-document RAG. | [source](https://aistudio.google.com/docs/models/gemini-4-carbon) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `judgment` | 1M unified context at flat pricing with low-latency frontier Q&A. | [source](https://aistudio.google.com/docs/models/gemini-4-neon) |
| Google | `gemini-4-hydrogen` | Tier 2 (Strong) | `judgment` | 1M unified context at flat pricing; strong cost-efficient RAG. | [source](https://aistudio.google.com/docs/models/gemini-4-hydrogen) |
| Google | `gemini-3.5-flash-lite` | Tier 3 (Good-enough / Small) | `judgment` | Budget high-volume RAG Q&A across 1M input context. | [source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) |
| Mistral | `mistral-large-4-0` | Tier 2 (Strong) | `judgment` | 1M context with prompt caching for grounded enterprise RAG. | [source](https://docs.mistral.ai/models/mistral-large-4-0) |
| Mistral | `mistral-small-4-0-26-03` | Tier 3 (Good-enough / Small) | `judgment` | 256K context budget RAG tier; lacks prompt caching. | [source](https://docs.mistral.ai/models/mistral-small-4-0-26-03) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `judgment` | 3B model for simple single-chunk Q&A; lacks prompt caching. | [source](https://docs.mistral.ai/models/ministral-3-3b-25-12) |
| DeepSeek | `deepseek-v4-pro` | Tier 2 (Strong) | `judgment` | 1M context with automatic disk KV cache for complex grounded Q&A. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 3 (Good-enough / Small) | `judgment` | 1M context with automatic KV cache for budget high-volume RAG. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 2 (Strong) | `judgment` | 1M context with automatic caching for open-weight RAG. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 3 (Good-enough / Small) | `judgment` | 128K context 30B model for lightweight chunk-level Q&A. | [source](https://www.together.ai/models/muse-glimmer) |

## Agentic / Multi-step

| Provider | Model | Tier | Basis | Rationale | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| OpenAI | `gpt-6.3-astra` | Tier 1 (Frontier) | `documentation` | OpenAI flagship tier for complex multi-step workflows; TODO(verify) BFCL score. | [source](https://developers.openai.com/api/docs/models) |
| OpenAI | `gpt-6.2-sol` | Tier 2 (Strong) | `documentation` | Strong mid-tier for standard multi-step tool-use pipelines. | [source](https://developers.openai.com/api/docs/models) |
| OpenAI | `gpt-6-luna` | Tier 3 (Good-enough / Small) | `documentation` | Small tier for simple single-tool routing and lightweight steps. | [source](https://developers.openai.com/api/docs/models) |
| Anthropic | `claude-fable-5-2` | Tier 1 (Frontier) | `documentation` | Highest-capability Anthropic tier for complex multi-step agents; TODO(verify) BFCL score. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-opus-5-5` | Tier 1 (Frontier) | `documentation` | Anthropic's default starting model for complex agentic workflows. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-sonnet-5-5` | Tier 2 (Strong) | `documentation` | Strong mid-tier balancing agent speed and tool reliability. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Anthropic | `claude-haiku-5-5` | Tier 3 (Good-enough / Small) | `documentation` | Fast low-cost tier for simple tool dispatch and subagent steps. | [source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model) |
| Google | `gemini-4-carbon` | Tier 1 (Frontier) | `documentation` | Deliberate deep verification for high-stakes multi-step workflows. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-neon` | Tier 1 (Frontier) | `documentation` | Fast frontier tier for interactive multi-step agent loops. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-4-hydrogen` | Tier 2 (Strong) | `documentation` | Mid-tier agentic execution balancing latency and cost. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Google | `gemini-3.5-flash-lite` | Tier 3 (Good-enough / Small) | `documentation` | High-volume tier for simple, bounded tool calls. | [source](https://aistudio.google.com/docs/choosing-a-model) |
| Mistral | `mistral-large-4-0` | Tier 2 (Strong) | `documentation` | Mistral top generalist tier; placed Tier 2 pending verified BFCL comparison. | [source](https://docs.mistral.ai/inference/model-selection) |
| Mistral | `mistral-small-4-0-26-03` | Tier 3 (Good-enough / Small) | `documentation` | Smaller generalist tier for basic function-calling flows. | [source](https://docs.mistral.ai/inference/model-selection) |
| Mistral | `ministral-3-3b-25-12` | Tier 3 (Good-enough / Small) | `documentation` | 3B edge model for minimal single-step tool routing. | [source](https://docs.mistral.ai/models/ministral-3-3b-25-12) |
| DeepSeek | `deepseek-v4-pro` | Tier 2 (Strong) | `judgment` | Strong reasoning flagship placed Tier 2 pending verified BFCL tool-use ranking. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| DeepSeek | `deepseek-flash` | Tier 3 (Good-enough / Small) | `judgment` | Budget tier for simple multi-step or high-volume tool dispatch. | [source](https://api-docs.deepseek.com/quick_start/pricing/) |
| Together AI (Meta open-weight) | `meta-models/Muse-Spark-Open-816B-A42B` | Tier 2 (Strong) | `judgment` | Open-weight flagship placed Tier 2 pending direct BFCL verification. | [source](https://www.together.ai/models/muse-spark-open) |
| Together AI (Meta open-weight) | `meta-models/Muse-Glimmer-30B` | Tier 3 (Good-enough / Small) | `judgment` | 30B budget tier for simple tool-calling steps. | [source](https://www.together.ai/models/muse-glimmer) |

## Where I used judgment

- **Public leaderboard access pending (`TODO(verify)`):** External leaderboard domains (`lmarena.ai`, `livebench.ai`, `artificialanalysis.ai`, `swebench.com`, `gorilla.cs.berkeley.edu`) were not loaded because Chrome `execute_url` permission prompts timed out after 60s. Rather than inventing benchmark URLs or scores, placements verified from official provider model/selection pages use `basis: 'documentation'`, and cross-provider comparisons or tasks without standard leaderboards use `basis: 'judgment'`.
- **Tasks without universal cross-provider benchmarks:** `Classification / Extraction`, `Summarisation`, and `RAG / Q&A` have no single canonical cross-provider leaderboard covering all 18 current models, so all placements for those three tasks are marked `judgment` based on documented context windows, pricing/tier positioning, and capability notes.
- **Mid-tier uplift on structured tasks:** `gpt-6.2-sol`, `claude-sonnet-5-5`, and `gemini-4-hydrogen` (plus large flagships `mistral-large-4-0`, `deepseek-v4-pro`, and `Muse-Spark-Open-816B-A42B`) are placed in Tier 1 for `Classification / Extraction` because strong mid-tier and flagship models reach practical accuracy parity on bounded schema/classification tasks, while `$0.10–$0.35` models (except 3B `ministral-3-3b-25-12`) are placed in Tier 2.
- **Non-US / open-weight tier positioning (`Mistral`, `DeepSeek`, `Together AI`):** `mistral-large-4-0`, `deepseek-v4-pro` (for chat/summarisation/RAG/agentic), and `meta-models/Muse-Spark-Open-816B-A42B` are placed Tier 2 pending verified LMArena, SWE-bench, and BFCL parity checks (`deepseek-v4-pro` is placed Tier 1 for `Code Generation` as DeepSeek's flagship coding/reasoning model, marked `TODO(verify)`).

### Judgment Placements Summary

Total `judgment` placements: 66 across 6 task types:

- **Chat** — `mistral-large-4-0` (Tier 2 (Strong)): Mistral GA flagship, placed Tier 2 pending verified LMArena parity with $3-$8 frontier models. ([source](https://docs.mistral.ai/models/mistral-large-4-0))
- **Chat** — `mistral-small-4-0-26-03` (Tier 3 (Good-enough / Small)): Mistral mid-tier priced at high-volume budget rates ($0.15/$0.60); placed Tier 3 for chat quality. ([source](https://docs.mistral.ai/models/mistral-small-4-0-26-03))
- **Chat** — `deepseek-v4-pro` (Tier 2 (Strong)): DeepSeek flagship reasoning tier, placed Tier 2 pending verified LMArena preference ranking. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Chat** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 2 (Strong)): Flagship open-weight Meta MoE on Together, placed Tier 2 pending verified LMArena ranking. ([source](https://www.together.ai/models/muse-spark-open))
- **Classification / Extraction** — `gpt-6.3-astra` (Tier 1 (Frontier)): Flagship handles ambiguous edge-case schemas; no universal cross-provider extraction benchmark verified. ([source](https://developers.openai.com/api/docs/models/gpt-6.3-astra))
- **Classification / Extraction** — `gpt-6.2-sol` (Tier 1 (Frontier)): Mid-tier reasoning reaches frontier parity on structured JSON extraction and classification. ([source](https://developers.openai.com/api/docs/models/gpt-6.2-sol))
- **Classification / Extraction** — `gpt-6-luna` (Tier 2 (Strong)): High-volume tier handles standard classification/extraction cleanly at $0.10/$0.50. ([source](https://developers.openai.com/api/docs/models/gpt-6-luna))
- **Classification / Extraction** — `claude-fable-5-2` (Tier 1 (Frontier)): Highest capability for subtle taxonomy edge cases; typically cost-overkill for simple classification. ([source](https://platform.claude.com/docs/en/models/overview))
- **Classification / Extraction** — `claude-opus-5-5` (Tier 1 (Frontier)): Flagship workhorse handles complex multi-label extraction reliably. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Classification / Extraction** — `claude-sonnet-5-5` (Tier 1 (Frontier)): Strong mid-tier achieves frontier parity on structured extraction tasks. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Classification / Extraction** — `claude-haiku-5-5` (Tier 2 (Strong)): Fast low-cost tier is strong on high-volume classification and schema extraction. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Classification / Extraction** — `gemini-4-carbon` (Tier 1 (Frontier)): Deep-reasoning flagship handles complex extraction; over-provisioned for simple tagging. ([source](https://aistudio.google.com/docs/choosing-a-model))
- **Classification / Extraction** — `gemini-4-neon` (Tier 1 (Frontier)): Fast frontier tier handles complex structured extraction with lower latency than Carbon. ([source](https://aistudio.google.com/docs/choosing-a-model))
- **Classification / Extraction** — `gemini-4-hydrogen` (Tier 1 (Frontier)): Gemini 4 mid-tier reaches frontier parity for structured classification/extraction. ([source](https://aistudio.google.com/docs/choosing-a-model))
- **Classification / Extraction** — `gemini-3.5-flash-lite` (Tier 2 (Strong)): Purpose-built for high-volume classification and extraction at low cost. ([source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite))
- **Classification / Extraction** — `mistral-large-4-0` (Tier 1 (Frontier)): Mistral flagship handles complex multi-field extraction reliably. ([source](https://docs.mistral.ai/models/mistral-large-4-0))
- **Classification / Extraction** — `mistral-small-4-0-26-03` (Tier 2 (Strong)): Strong cost-effective mid-tier for structured extraction and routing. ([source](https://docs.mistral.ai/models/mistral-small-4-0-26-03))
- **Classification / Extraction** — `ministral-3-3b-25-12` (Tier 3 (Good-enough / Small)): 3B edge model suitable for simple, well-defined classification labels. ([source](https://docs.mistral.ai/models/ministral-3-3b-25-12))
- **Classification / Extraction** — `deepseek-v4-pro` (Tier 1 (Frontier)): Flagship reasoning model handles complex schema validation and extraction. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Classification / Extraction** — `deepseek-flash` (Tier 2 (Strong)): Fast low-cost tier handles standard classification and extraction well. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Classification / Extraction** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 1 (Frontier)): 816B-A42B open-weight flagship handles complex extraction schemas. ([source](https://www.together.ai/models/muse-spark-open))
- **Classification / Extraction** — `meta-models/Muse-Glimmer-30B` (Tier 2 (Strong)): 30B model is strong on lightweight classification and entity extraction. ([source](https://www.together.ai/models/muse-glimmer))
- **Summarisation** — `gpt-6.3-astra` (Tier 1 (Frontier)): 1.05M context and flagship synthesis; no cross-provider summarisation leaderboard verified. ([source](https://developers.openai.com/api/docs/models/gpt-6.3-astra))
- **Summarisation** — `gpt-6.2-sol` (Tier 2 (Strong)): Strong mid-tier 1.05M context synthesis at 4x lower token price than Astra. ([source](https://developers.openai.com/api/docs/models/gpt-6.2-sol))
- **Summarisation** — `gpt-6-luna` (Tier 3 (Good-enough / Small)): Cost-first tier for short/medium-document high-volume summarisation. ([source](https://developers.openai.com/api/docs/models/gpt-6-luna))
- **Summarisation** — `claude-fable-5-2` (Tier 1 (Frontier)): 1M context at flat pricing with top-tier nuance preservation. ([source](https://platform.claude.com/docs/en/models/overview))
- **Summarisation** — `claude-opus-5-5` (Tier 1 (Frontier)): 1M context at flat pricing with flagship synthesis quality. ([source](https://platform.claude.com/docs/en/models/overview))
- **Summarisation** — `claude-sonnet-5-5` (Tier 2 (Strong)): Strong mid-tier 1M context summarisation with good speed/cost balance. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Summarisation** — `claude-haiku-5-5` (Tier 3 (Good-enough / Small)): Budget tier for concise summaries; note 5x surcharge above 100K input tokens. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **Summarisation** — `gemini-4-carbon` (Tier 1 (Frontier)): 1M unified context at flat pricing for dense technical summarisation. ([source](https://aistudio.google.com/docs/models/gemini-4-carbon))
- **Summarisation** — `gemini-4-neon` (Tier 1 (Frontier)): 1M unified context with fast frontier synthesis. ([source](https://aistudio.google.com/docs/models/gemini-4-neon))
- **Summarisation** — `gemini-4-hydrogen` (Tier 2 (Strong)): 1M unified context at flat pricing for strong everyday summarisation. ([source](https://aistudio.google.com/docs/models/gemini-4-hydrogen))
- **Summarisation** — `gemini-3.5-flash-lite` (Tier 3 (Good-enough / Small)): High-volume low-cost summarisation across 1M input context. ([source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite))
- **Summarisation** — `mistral-large-4-0` (Tier 2 (Strong)): 1M context flagship placed Tier 2 for long-document synthesis. ([source](https://docs.mistral.ai/models/mistral-large-4-0))
- **Summarisation** — `mistral-small-4-0-26-03` (Tier 3 (Good-enough / Small)): 256K context budget tier for standard document digests. ([source](https://docs.mistral.ai/models/mistral-small-4-0-26-03))
- **Summarisation** — `ministral-3-3b-25-12` (Tier 3 (Good-enough / Small)): 3B small model suited only for short, low-stakes summaries. ([source](https://docs.mistral.ai/models/ministral-3-3b-25-12))
- **Summarisation** — `deepseek-v4-pro` (Tier 2 (Strong)): 1M context flagship placed Tier 2 for technical summarisation. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Summarisation** — `deepseek-flash` (Tier 3 (Good-enough / Small)): 1M context budget tier for high-volume summarisation. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Summarisation** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 2 (Strong)): 1M context open-weight flagship placed Tier 2 for synthesis. ([source](https://www.together.ai/models/muse-spark-open))
- **Summarisation** — `meta-models/Muse-Glimmer-30B` (Tier 3 (Good-enough / Small)): 128K context 30B model for lightweight summarisation. ([source](https://www.together.ai/models/muse-glimmer))
- **Code Generation** — `deepseek-v4-pro` (Tier 1 (Frontier)): DeepSeek flagship reasoning/coding tier; TODO(verify) direct SWE-bench leaderboard page. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Code Generation** — `deepseek-flash` (Tier 3 (Good-enough / Small)): Fast budget tier for simple code generation and diffs. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Code Generation** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 2 (Strong)): Open-weight flagship MoE; placed Tier 2 pending direct SWE-bench leaderboard verification. ([source](https://www.together.ai/models/muse-spark-open))
- **Code Generation** — `meta-models/Muse-Glimmer-30B` (Tier 3 (Good-enough / Small)): 30B small open-weight tier for simple scripting and completion. ([source](https://www.together.ai/models/muse-glimmer))
- **RAG / Q&A** — `gpt-6.3-astra` (Tier 1 (Frontier)): 922K max input tokens and flagship grounded synthesis; no universal RAG leaderboard verified. ([source](https://developers.openai.com/api/docs/models/gpt-6.3-astra))
- **RAG / Q&A** — `gpt-6.2-sol` (Tier 2 (Strong)): 922K max input tokens with strong mid-tier cost/accuracy balance for RAG. ([source](https://developers.openai.com/api/docs/models/gpt-6.2-sol))
- **RAG / Q&A** — `gpt-6-luna` (Tier 3 (Good-enough / Small)): High-volume low-cost Q&A over retrieved chunks; note 2x surcharge above 272K input. ([source](https://developers.openai.com/api/docs/models/gpt-6-luna))
- **RAG / Q&A** — `claude-fable-5-2` (Tier 1 (Frontier)): 1M context without long-context surcharge and top faithfulness. ([source](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **RAG / Q&A** — `claude-opus-5-5` (Tier 1 (Frontier)): 1M context without long-context surcharge for complex grounded Q&A. ([source](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **RAG / Q&A** — `claude-sonnet-5-5` (Tier 2 (Strong)): 1M context without long-context surcharge; strong mid-tier RAG. ([source](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- **RAG / Q&A** — `claude-haiku-5-5` (Tier 3 (Good-enough / Small)): Fast low-cost RAG Q&A for short/medium retrieval; 5x surcharge above 100K input. ([source](https://platform.claude.com/docs/en/about-claude/models/choosing-a-model))
- **RAG / Q&A** — `gemini-4-carbon` (Tier 1 (Frontier)): 1M unified context at flat pricing for complex multi-document RAG. ([source](https://aistudio.google.com/docs/models/gemini-4-carbon))
- **RAG / Q&A** — `gemini-4-neon` (Tier 1 (Frontier)): 1M unified context at flat pricing with low-latency frontier Q&A. ([source](https://aistudio.google.com/docs/models/gemini-4-neon))
- **RAG / Q&A** — `gemini-4-hydrogen` (Tier 2 (Strong)): 1M unified context at flat pricing; strong cost-efficient RAG. ([source](https://aistudio.google.com/docs/models/gemini-4-hydrogen))
- **RAG / Q&A** — `gemini-3.5-flash-lite` (Tier 3 (Good-enough / Small)): Budget high-volume RAG Q&A across 1M input context. ([source](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite))
- **RAG / Q&A** — `mistral-large-4-0` (Tier 2 (Strong)): 1M context with prompt caching for grounded enterprise RAG. ([source](https://docs.mistral.ai/models/mistral-large-4-0))
- **RAG / Q&A** — `mistral-small-4-0-26-03` (Tier 3 (Good-enough / Small)): 256K context budget RAG tier; lacks prompt caching. ([source](https://docs.mistral.ai/models/mistral-small-4-0-26-03))
- **RAG / Q&A** — `ministral-3-3b-25-12` (Tier 3 (Good-enough / Small)): 3B model for simple single-chunk Q&A; lacks prompt caching. ([source](https://docs.mistral.ai/models/ministral-3-3b-25-12))
- **RAG / Q&A** — `deepseek-v4-pro` (Tier 2 (Strong)): 1M context with automatic disk KV cache for complex grounded Q&A. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **RAG / Q&A** — `deepseek-flash` (Tier 3 (Good-enough / Small)): 1M context with automatic KV cache for budget high-volume RAG. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **RAG / Q&A** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 2 (Strong)): 1M context with automatic caching for open-weight RAG. ([source](https://www.together.ai/models/muse-spark-open))
- **RAG / Q&A** — `meta-models/Muse-Glimmer-30B` (Tier 3 (Good-enough / Small)): 128K context 30B model for lightweight chunk-level Q&A. ([source](https://www.together.ai/models/muse-glimmer))
- **Agentic / Multi-step** — `deepseek-v4-pro` (Tier 2 (Strong)): Strong reasoning flagship placed Tier 2 pending verified BFCL tool-use ranking. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Agentic / Multi-step** — `deepseek-flash` (Tier 3 (Good-enough / Small)): Budget tier for simple multi-step or high-volume tool dispatch. ([source](https://api-docs.deepseek.com/quick_start/pricing/))
- **Agentic / Multi-step** — `meta-models/Muse-Spark-Open-816B-A42B` (Tier 2 (Strong)): Open-weight flagship placed Tier 2 pending direct BFCL verification. ([source](https://www.together.ai/models/muse-spark-open))
- **Agentic / Multi-step** — `meta-models/Muse-Glimmer-30B` (Tier 3 (Good-enough / Small)): 30B budget tier for simple tool-calling steps. ([source](https://www.together.ai/models/muse-glimmer))
