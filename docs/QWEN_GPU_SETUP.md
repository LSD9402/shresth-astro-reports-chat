# Local NVIDIA GPU inference for Qwen 3.8 27B

## Intended deployment

The repository now includes a local AirLLM adapter in `local-inference/server.py`. It exposes the exact OpenAI-compatible endpoints required by the Vercel bridge and can load the Qwen 3.8-27B architecture through AirLLM 4.0.1. See [local-inference/README.md](../local-inference/README.md) for installation and Windows launch instructions. The adapter has syntax validation in CI; it still requires a real GPU-host smoke test.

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

## Windows Cloudflare Tunnel and Access setup

Use a locally-managed named tunnel. Do not use a temporary Quick Tunnel for a production-like model endpoint.

1. Install `cloudflared` on the NVIDIA GPU PC and sign in:
   ```powershell
   cloudflared tunnel login
   cloudflared tunnel create shresth-qwen
   ```
   Save the tunnel UUID shown by the command. The credentials JSON is created under `%USERPROFILE%\.cloudflared\`; keep it on the GPU host and out of Git.

2. Add the public DNS route for a hostname on a domain in the Cloudflare account:
   ```powershell
   cloudflared tunnel route dns shresth-qwen qwen.<YOUR_DOMAIN>
   ```

3. Copy `deploy/cloudflared/config.yml.example` to `%USERPROFILE%\.cloudflared\config.yml`. Replace the tunnel UUID, Windows username, credentials path and hostname. Keep the origin service as `http://127.0.0.1:8000`; the model server must listen on loopback, not on a public network interface.

4. Start and verify the tunnel:
   ```powershell
   cloudflared tunnel run shresth-qwen
   cloudflared tunnel info shresth-qwen
   ```
   Keep this process running, or install it as a Windows service after interactive testing passes.

5. Protect the hostname with Cloudflare Access:
   - In Zero Trust, create a Service Token under **Access controls → Service credentials → Service Tokens**.
   - Create a **Self-hosted** Access application for `qwen.<YOUR_DOMAIN>`.
   - Add a policy whose action is **Service Auth**, with an Include rule selecting only the service token created above. Do not use a normal interactive Allow policy for this machine-to-machine API.
   - Save the Client ID and Client Secret once. Store them as Vercel Preview environment variables `QWEN_CF_ACCESS_CLIENT_ID` and `QWEN_CF_ACCESS_CLIENT_SECRET`. Never commit or paste them into chat.

6. Configure Vercel Preview variables:
   - `QWEN_API_BASE_URL=https://qwen.<YOUR_DOMAIN>/v1`
   - `QWEN_MODEL=<exact model id from /v1/models>`
   - `QWEN_CF_ACCESS_CLIENT_ID=<service-token client id>`
   - `QWEN_CF_ACCESS_CLIENT_SECRET=<service-token client secret>`
   - Optional `QWEN_CHAT_MODEL` and `QWEN_REPORT_MODEL` if the server exposes distinct model aliases.
   - Use `QWEN_API_KEY` only when the local inference gateway also requires a bearer token.

7. From the GPU PC, verify `https://qwen.<YOUR_DOMAIN>/v1/models` with both Access service-token headers, then run `npm run qwen:smoke` using the secured base URL and the service-token variables. Redeploy staging and verify `/api/llm-status`, a real chart-grounded chat and a full report.

Important: a Cloudflare Tunnel publishes the hostname to the Internet. Access must be configured with the Service Auth policy before the route is exposed. Keep the local inference service bound to loopback, and do not expose Ollama/vLLM/llama.cpp admin or management APIs through this hostname.

Official Cloudflare references:
- [Create and publish a named Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/get-started/)
- [Locally-managed tunnel configuration](https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/create-local-tunnel/)
- [Cloudflare Access service tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/)
- [Service Auth policy for machine-to-machine calls](https://developers.cloudflare.com/cloudflare-one/access-controls/authenticate-agents/)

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
