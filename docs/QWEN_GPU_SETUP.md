# Qwen GPU inference setup

## Model selection

Use the official aligned checkpoint:

`Qwen/Qwen3.8-27B`

Do not use the Heretic/abliterated variant for the product. It deliberately removes refusal behaviour and is not an acceptable production default.

The earlier Google Colab experiment loaded the official Qwen3.8-27B checkpoint with AirLLM 4-bit layer-wise loading on a Tesla T4. It completed one short inference successfully. This demonstrates technical feasibility for experimentation, not production throughput or uptime.

## Important Colab boundary

The successful Colab runtime is temporary. Do not expose a managed Colab runtime as the public website inference API or use a tunnel to turn it into a persistent web service. Preserve the downloaded model shards in approved persistent storage if needed, then move inference to a dedicated GPU server/provider whose terms permit persistent model serving.

## Production serving architecture

- Vercel hosts the static frontend and short Node.js API functions.
- A separate persistent GPU host serves Qwen through an authenticated OpenAI-compatible endpoint.
- The GPU origin must use TLS, an API key, and preferably Cloudflare Access service authentication.
- Vercel stores endpoint credentials only as encrypted server-side environment variables.
- Add queueing, concurrency caps, request/token budgets, health checks, GPU telemetry and alerts.

## Environment variables

Set these only in Vercel Project Settings, never in browser JavaScript or Git:

- `QWEN_API_BASE_URL`: HTTPS OpenAI-compatible API base, ending in `/v1`.
- `QWEN_API_KEY`: server-side bearer token.
- `QWEN_MODEL`: exact model alias reported by the serving host.
- `QWEN_CHAT_MODEL` and `QWEN_REPORT_MODEL`: optional separate aliases.
- `QWEN_CF_ACCESS_CLIENT_ID` and `QWEN_CF_ACCESS_CLIENT_SECRET`: optional Cloudflare Access service token.

After configuration, verify `GET /api/llm-status`, then test real `POST /api/chat` and `POST /api/report` generation. A successful model-list request alone does not prove generation works.

## Operational validation

- Benchmark warm and cold starts, time-to-first-token, tokens/second, maximum prompt length and peak host/GPU memory.
- Test concurrency and timeout behaviour at the Vercel API duration limit.
- Test prompt injection, chart-context boundaries, cost controls and error handling.
- Keep calculation facts authoritative: the model may interpret supplied chart output but must never calculate or modify placements, degrees, houses or dasha dates.
- The Colab T4 experiment is not a production availability or throughput benchmark.

## Launch blocker

No persistent GPU host is currently connected. AI routes therefore remain unavailable in the beta. Do not advertise AI chat/report as active until the inference host is secured and end-to-end tested.
