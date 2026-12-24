# Local NVIDIA GPU inference for Qwen 3.8 27B

## Intended deployment

The owner runs Qwen locally on an NVIDIA GPU. Vercel hosts only the public frontend and thin API functions. The Vercel API calls the local model through a secured, externally reachable HTTPS endpoint. There is no hosted model provider configured.

There is no per-token model-provider bill in this architecture. Hardware, electricity, internet and any tunnel/hosting plan costs remain the owner's infrastructure costs.

## Inference server contract

The application expects an OpenAI-compatible chat-completions endpoint:
- Base URL: `https://<secured-hostname>/v1`
- Chat path: `/chat/completions`
- Models path: `/models`
- Authentication: bearer token in `QWEN_API_KEY`
- Model alias: the exact alias returned by the local server's `/v1/models`

The application environment variables are:
- `QWEN_API_BASE_URL`: externally reachable HTTPS base URL, ending in `/v1`.
- `QWEN_API_KEY`: strong secret token accepted by the inference gateway.
- `QWEN_MODEL`: model alias served by the GPU host.
- `QWEN_CHAT_MODEL`: optional chat-specific alias.
- `QWEN_REPORT_MODEL`: optional report-specific alias.
- `QWEN_CF_ACCESS_CLIENT_ID` and `QWEN_CF_ACCESS_CLIENT_SECRET`: optional Cloudflare Access service-token credentials when using Cloudflare Access.

Store these as encrypted/sensitive Vercel environment variables. Never put them in frontend JavaScript or Git.

## Network security

Recommended topology:

```text
Browser
  -> Vercel frontend/API
  -> authenticated HTTPS / Cloudflare Access
  -> Cloudflare Tunnel
  -> local NVIDIA GPU host
  -> local OpenAI-compatible inference server
  -> Qwen 3.8 27B
```

- Do not port-forward an unauthenticated model server to the internet.
- Keep a strong bearer token and TLS.
- Prefer Cloudflare Access service tokens for machine-to-machine access.
- Restrict inbound access at the local firewall to the tunnel agent.
- Add request timeouts, concurrency limits, rate limits, queueing and usage logging.
- Do not expose model management or shell/admin endpoints.

## Model and runtime

Use the aligned official Qwen 3.8 27B checkpoint, not a Heretic/abliterated variant. Select the serving runtime based on the actual GPU model, VRAM, system RAM and quantisation. The previous AirLLM/T4 Colab run was a short inference proof, not a persistent production server. The intended runtime is the owner's NVIDIA GPU machine.

Do not assume a quantised 27B model fits wholly in VRAM. Measure model load, peak VRAM/RAM, prompt processing speed, generation tokens/sec and concurrent request capacity on the actual local machine.

## Activation checklist

1. Confirm the NVIDIA GPU model, VRAM, driver and available system RAM.
2. Choose and install a compatible local inference server.
3. Start the model and verify local `/v1/models` and `/v1/chat/completions`.
4. Run `QWEN_API_BASE_URL=http://127.0.0.1:8000/v1 QWEN_MODEL=<exact-model-id> npm run qwen:smoke` (set `QWEN_API_KEY` if the local server requires it). The command checks the model IDs and performs both a live chat completion and a report completion. It prints response latency and size without printing credentials.
5. Create a Cloudflare Tunnel and protect it with Cloudflare Access or equivalent machine authentication.
6. Set the Vercel encrypted environment variables above.
7. Redeploy the staging API.
8. Verify `GET /api/llm-status` reports the endpoint and both model aliases ready.
9. Run a real chart-grounded chat request and a report request; verify output, latency, error handling and usage controls.
10. Keep the service unavailable to customers until the tests pass.

## Inference provider policy

Local NVIDIA GPU inference is the selected architecture. Do not add a managed inference provider or paid gateway to the deployment configuration.


## Existing customer plans — preserve unchanged

- **Essentials — ₹149:** Core D1 placements and chart summary.
- **Complete Vedic — ₹499:** D1, D9, Daśā timeline and report.
- **Premium + Chat — ₹999:** Complete report and AI Q&A when enabled.

These existing plan definitions are independent of local inference. Do not change tier access as part of model hosting work. Payment and entitlement enforcement remain gated until the account/payment implementation is approved.

## Product grounding and access

- The calculation engine remains authoritative for placements, degrees, houses, Nakshatra and Daśā dates.
- Qwen interprets supplied chart facts; it must not recalculate or override them.
- Existing plan tiers, report entitlements and chat-credit limits remain separate application policy.
- No guaranteed predictions or medical, legal or investment advice.
