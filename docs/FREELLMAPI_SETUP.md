# AI hosting: Vercel AI Gateway

Shresth Astro now uses Vercel AI Gateway directly. A separate FreeLLMAPI Docker host is not required for the Vercel-hosted app.

## Architecture

- Vercel Functions run `/api/chat`, `/api/report` and `/api/llm-status`.
- Vercel AI Gateway provides a hosted OpenAI-compatible endpoint, model routing, provider failover and request-level usage/cost visibility.
- Vercel deployments authenticate with the short-lived project OIDC token supplied to functions as the `x-vercel-oidc-token` request header. This avoids storing a long-lived AI key in the project.
- Local development or a non-Vercel host may use `AI_GATEWAY_API_KEY` in a private environment file.

Official docs: https://vercel.com/docs/ai-gateway and https://vercel.com/docs/ai-gateway/authentication-and-byok/oidc

## Models

Default chat and report model: `google/gemini-2.5-flash`. This model is present in the Vercel AI Gateway catalogue. Model/provider availability, rates and regional availability may change; check the Gateway model catalogue before changing defaults.

Gateway default provider routing can select healthy providers and fail over where supported. Configure BYOK/provider credentials, provider order, data handling and team budgets in the Vercel AI Gateway dashboard. AI inference is metered; it is not unlimited free hosting.

## Environment variables

On Vercel, OIDC is preferred and no AI secret needs to be set. Optional local/external settings:

- `AI_GATEWAY_API_KEY` — AI Gateway key for local development or external hosting only.
- `AI_GATEWAY_CHAT_MODEL` — optional chat model override.
- `AI_GATEWAY_REPORT_MODEL` — optional report model override.

Never expose these credentials to browser code or commit them to Git.

## Verify

1. Deploy the project to Vercel with OIDC federation available to the project.
2. Open `/api/llm-status`. This checks authentication and model-list access; it does not prove inference succeeds.
3. Calculate a chart and test chat and report generation. This verifies an upstream provider can actually generate output.
4. Review AI Gateway request logs, provider attempts, latency, token usage and cost.
5. Configure a spend budget and alert thresholds in AI Gateway before enabling paid public usage.

## Data and safety

The AI receives the computed chart as context and is instructed not to invent or change chart facts. Birth details and chat content are not intended for product analytics. Use aggregate Vercel Web Analytics for page-level behaviour, and add explicit consent before collecting detailed interaction or sensitive birth/chart data.