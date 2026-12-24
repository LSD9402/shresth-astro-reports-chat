# Local NVIDIA GPU inference setup

## Goal

Run the Qwen 3.8 27B model on the owner's NVIDIA GPU. The product API sends chart-grounded prompts to that local model. There is no managed AI gateway or per-token inference provider in this architecture.

## Service contract

The inference server must expose an OpenAI-compatible API:
- `GET /v1/models`
- `POST /v1/chat/completions`

The completion response must contain `choices[0].message.content`. Set the exact model identifier returned/accepted by the local server in `QWEN_MODEL`. Optional separate identifiers are `QWEN_CHAT_MODEL` and `QWEN_REPORT_MODEL`.

Suitable serving layers include vLLM, llama.cpp server, Ollama's OpenAI-compatible endpoint or another compatible server. AirLLM was previously validated for short inference but the notebook experiment itself is not a persistent HTTP inference service. The exact NVIDIA GPU, VRAM, quantisation and serving layer must be benchmarked on the user's machine before choosing production parameters.

## Two networking modes

### A. App and model run on the same PC

Set the local Node app environment:
```dotenv
QWEN_API_BASE_URL=http://127.0.0.1:8000/v1
QWEN_API_KEY=<optional-local-bearer-key-if-your-server-requires-one>
QWEN_MODEL=<exact-model-id-from-local-server>
```
Use the same machine for `npm run dev` and the model service. A loopback endpoint can omit the Bearer key because it is not reachable off-device. Do not bind the model server to a public interface or expose its port to the Internet.

### B. Vercel frontend/API, local GPU model

A Vercel function cannot reach the PC's `localhost` or private LAN address. Publish the model API through a **named Cloudflare Tunnel**, and secure the hostname with a Cloudflare Access application and a Service Auth policy. Cloudflare Tunnel uses an outbound connection from `cloudflared`; it does not require a public IP or inbound firewall ports. Tunnel is available on all Cloudflare plans. See the Cloudflare documentation:
- https://developers.cloudflare.com/tunnel/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/

Do not use an ephemeral Quick Tunnel for production: its hostname is temporary and changes when recreated. Prefer a named tunnel and stable DNS hostname. Place the Access application in front of the hostname before publishing the route; Cloudflare warns that a published hostname without an Access policy is publicly accessible.

In Vercel Project Settings → Environment Variables, set the following for Preview first:
```dotenv
QWEN_API_BASE_URL=https://<your-secured-gpu-hostname>/v1
QWEN_MODEL=<exact-model-id-from-local-server>
QWEN_CF_ACCESS_CLIENT_ID=<Cloudflare-Service-Token-Client-ID>
QWEN_CF_ACCESS_CLIENT_SECRET=<Cloudflare-Service-Token-Client-Secret>
```
The API bridge sends the Cloudflare Access headers. You may additionally set `QWEN_API_KEY` when your local inference gateway also checks a Bearer key. Keep every credential encrypted in Vercel and out of Git/browser code.

## Readiness test

1. Start the local inference server and verify `/v1/models` from the GPU PC.
2. Verify the model ID and one direct chat completion locally.
3. Start the named tunnel and confirm Cloudflare Access rejects requests without the service token.
4. Set the Vercel Preview environment variables and redeploy the preview.
5. Check `GET /api/llm-status`; it should report `ready: true` and the expected model ID.
6. Submit a real chart-grounded chat question and generate a full report. Check latency, output grounding and timeout handling.
7. Test inference while the PC is asleep/offline; the service should return an explicit unavailable response, not fabricate an AI answer.

## Runtime and availability

Your GPU does the inference work. The website/API does not send prompts to a paid model provider. Remote chat works only while the GPU PC, model server, network connection and tunnel are running. For 24/7 availability, the PC must remain powered on and online. Electricity, hardware wear, internet and any tunnel/domain options are separate from paid model-token charges.

## Product safeguards

- The calculation engine remains authoritative for planetary positions, houses and Daśā dates.
- Qwen interprets supplied chart facts only. It must not invent, calculate or alter them.
- Keep the existing customer plan prices, feature entitlements and access rules unchanged.
- Do not enable payment collection until merchant identity, payment verification, refund and customer entitlement flows are complete.
- Add rate limits, request queueing and GPU telemetry before inviting public traffic.
