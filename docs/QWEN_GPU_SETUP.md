# Qwen 3.8 27B inference

## Preferred activation path: Vercel AI Gateway

The application now supports Vercel AI Gateway's OpenAI Chat Completions interface.

- Base URL: `https://ai-gateway.vercel.sh/v1`
- Model: `alibaba/qwen3.8-27b`
- Credential: `AI_GATEWAY_API_KEY` (encrypted/sensitive Vercel project environment variable)
- Optional overrides: `AI_GATEWAY_MODEL`, `QWEN_CHAT_MODEL`, `QWEN_REPORT_MODEL`

Vercel currently lists Qwen 3.8 27B through six providers, including Cerebras, DeepInfra, Alibaba Cloud, Parasail, Novita AI and Wafer. One listed route is $0.99 per 1M input tokens and $1.49 per 1M output tokens; rates vary by provider. This model is not part of the free-model tier: paid AI Gateway credits are required for this model. The team can set an AI Gateway spending budget before activating it. (See the Vercel AI Gateway model and pricing pages.)

### Key setup
1. Open the Vercel dashboard for the Power Sense team.
2. Open AI Gateway → API Keys and create a key with an expiry and a modest spend budget.
3. Open project Settings → Environment Variables.
4. Add `AI_GATEWAY_API_KEY` as an encrypted or sensitive variable for Preview. Keep the key out of Git and browser JavaScript.
5. Optionally add `AI_GATEWAY_MODEL=alibaba/qwen3.8-27b`.
6. Redeploy the preview.
7. Check `GET /api/llm-status`, then test an actual chat and report request. A models-list response only verifies endpoint access; it does not prove generation, prompt quality or latency.

A newly created key is a spend-capable secret. Do not activate paid inference until the team has set a suitable budget and approved the ongoing usage cost.

## Alternative: dedicated self-hosted Qwen

Use the official aligned checkpoint `Qwen/Qwen3.8-27B`, not the Heretic/abliterated variant. Serve it through a persistent OpenAI-compatible endpoint with TLS, API key and preferably Cloudflare Access service authentication. Set:
- `QWEN_API_BASE_URL`
- `QWEN_API_KEY`
- `QWEN_MODEL`
- optional `QWEN_CHAT_MODEL`, `QWEN_REPORT_MODEL`
- optional `QWEN_CF_ACCESS_CLIENT_ID`, `QWEN_CF_ACCESS_CLIENT_SECRET`

Do not use a managed Colab runtime as a public API. The previous AirLLM/T4 run is a short inference proof, not a production serving deployment.

## Product safety and grounding
- The calculation engine is authoritative for placements, degrees, houses, Nakshatra and Daśā dates.
- Qwen must interpret supplied chart data only. It must not change or calculate chart facts.
- The report and chat prompts require source-supported chart facts, explicit uncertainty and symbolic framing.
- Do not use deterministic or fear-based predictions; no health, legal or investment advice.
- Add rate limits, request budgets, queueing, concurrency caps, telemetry and error monitoring before public onboarding.

## Current status
The application can route to either a managed AI Gateway key or a dedicated self-hosted endpoint. No AI Gateway key or persistent GPU endpoint is currently configured in the Vercel project. Chat/report therefore stay unavailable until credentials are added and end-to-end tests pass.
