# Pricing Sources

<!-- Auto-generated from /data/pricing.ts via `npm run gen:pricing`. Do not edit manually. -->

## OpenAI
- gpt-6.3-astra: input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6.2-sol: input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- gpt-6-luna: input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-18
- Caching: Automatic implicit caching (1,024 visible input tokens min); 30m default write is 1.25x input ($10.00 / $2.50 / $0.125 per 1M), opt-in 12h TTL write is 2.5x; cache reads are $0.40 (astra), $0.10 (sol), $0.01 (luna) per 1M; >272K input triggers 2x input/cache and 1.5x output surcharges.

## Anthropic
- claude-fable-5-2: input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-18
- Caching: Opt-in via cache_control (512 tokens min; auto in Managed Agents); 5m write is 1.25x input, 1h write is 2x input; cache reads are $0.20 (fable/opus), $0.10 (sonnet), $0.01 (haiku <=100K) per 1M; Haiku >100K input triggers a 5x surcharge.

## Google
- gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-18
- gemini-4-neon: input $3.00 / output $15.00 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-18
- gemini-4-hydrogen: input $1.50 / output $7.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-18
- gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-18
- Caching: Gemini 4 models use automatic implicit caching (4,096 tokens min; $0 write surcharge now, 1.25x write scheduled 2027-01-12; reads 0.05x input). Gemini 3.5 Flash-Lite supports automatic implicit ($0 write surcharge) and opt-in explicit caching ($1.00/1M tokens/hr storage; read $0.03/1M; TODO(verify): min cacheable tokens).

## Mistral
- mistral-large-4-0: input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- mistral-small-4-0-26-03: input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- ministral-3-3b-25-12: input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-18
- Caching: Mistral Large 4 supports opt-in/guided caching via prompt_cache_key (64 tokens min; $0 write surcharge / $0.70 base, read $0.07/1M). Mistral Small 4 and Ministral 3 3B do not support prompt caching.

## DeepSeek
- deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-18
- deepseek-flash: input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-18
- Caching: Only 2 current tiers. Automatic disk-backed KV caching ($0 write surcharge / billed at cache-miss rate; Peak read $0.044 pro / $0.006 flash, Off-Peak read $0.022 / $0.003 per 1M; TODO(verify): exact numeric min tokens not published, uses cache prefix units). Off-peak discount is 50% outside 01:00-04:00 and 06:00-10:00 UTC Mon-Fri (excl. Chinese public holidays).

## Together AI (Meta open-weight)
- meta-models/Muse-Spark-Open-816B-A42B: input $1.25 / output $4.25 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-18
- meta-models/Muse-Glimmer-30B: input $0.35 / output $1.50 per 1M tokens — https://docs.together.ai/docs/serverless/models — checked 2026-12-18
- Caching: Only 2 current Meta open-weight serverless tiers with public per-token pricing (Llama 3.x/4 are dedicated GPU-hour only; Groq Llama models are Contact Sales). Automatic caching ($0 write surcharge; reads $0.15 Spark / $0.04 Glimmer per 1M; TODO(verify): min cacheable tokens vary by model and are not published). Batch runs at standard rates (0% discount).
