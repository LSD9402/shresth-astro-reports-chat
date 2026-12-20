# FreeLLMAPI setup and key rotation

## Architecture and limits

FreeLLMAPI is an OpenAI-compatible router with model selection and fallback across provider keys and custom endpoints. It is not itself a free inference provider. At least one working provider API key or reachable local/custom model endpoint must be added in its dashboard. Free tiers have provider-specific quotas and terms; never promise unlimited or SLA-backed free AI.

Run FreeLLMAPI on a persistent Linux Docker host. Vercel serves the Shresth Astro frontend/API. Use a Cloudflare Tunnel for HTTPS ingress. Keep its SQLite volume and generated encryption key persistent.

Official project: https://github.com/tashfeenahmed/freellmapi

## Install

Prerequisites: Docker Engine, Docker Compose plugin and OpenSSL.

```bash
git clone https://github.com/tashfeenahmed/freellmapi.git
cd freellmapi
ENCRYPTION_KEY="$(openssl rand -hex 32)"
printf "ENCRYPTION_KEY=%s\nPORT=3001\n" "$ENCRYPTION_KEY" > .env
docker compose up -d
docker compose logs -f freellmapi
```

Dashboard: http://127.0.0.1:3001 on the host. Do not expose the admin dashboard directly to the public internet. Back up the SQLite volume and `.env` encryption key together.

## Configure the model router

1. Open the dashboard through a trusted private connection.
2. Add one or more upstream provider keys on the Keys page, or add a reachable local/custom endpoint.
3. Enable models and configure a non-empty active fallback chain.
4. Test a harmless request in the FreeLLMAPI playground.
5. Copy the FreeLLMAPI unified API key. Do not use an upstream provider key in the app.

Shresth Astro defaults to `auto:balanced` for chat and `auto:smart` for reports. These are FreeLLMAPI routing selectors; they only route among models enabled in the configured chain.

## Cloudflare CLI tunnel

Use Cloudflare's `cf` CLI or `cloudflared` directly, as requested; no Cloudflare MCP is needed. Sign in to the Cloudflare account controlling your domain. Create a tunnel:

```bash
cf tunnels create --name shresth-freellmapi --config-source cloudflare
```

Configure a hostname such as `ai-api.yourdomain.com` to reach the local FreeLLMAPI service on port 3001. Run the tunnel with the token retrieved through the CLI. Ensure the ingress rules end with a catch-all 404. Protect the admin dashboard separately with Cloudflare Access or a VPN; do not put an interactive Access login in front of the server-to-server inference hostname.

Official Cloudflare guides:
- https://developers.cloudflare.com/tunnel/get-started/
- https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/create-local-tunnel/

Do not commit tunnel tokens or use temporary Quick Tunnel URLs for production.

## Vercel environment variables

Add the following as encrypted Preview and Production environment variables, then redeploy:

- `FREELLMAPI_BASE_URL`: `https://ai-api.yourdomain.com` (hostname only, no `/v1`)
- `FREELLMAPI_API_KEY`: the unified FreeLLMAPI key
- `FREELLMAPI_MODEL`: `auto:balanced`
- `FREELLMAPI_REPORT_MODEL`: `auto:smart`

Credentials remain server-side. The app calls `/v1/chat/completions` and does not send the unified key to the browser.

## Verification

1. Visit `/api/llm-status` on the deployed app. Success proves that the gateway and unified key can list models; it does not prove an upstream provider key or fallback model can complete inference.
2. Calculate a sample chart, ask a chart-specific question and generate a report.
3. If the gateway check succeeds but inference fails, inspect provider key validity, enabled models, active fallback chain, quotas and FreeLLMAPI logs.
4. Test failover by temporarily disabling the first provider, then restore it.

## Security and product notes

- Never commit `.env`, unified keys, provider keys, encryption keys or tunnel tokens.
- Restrict the admin dashboard; use HTTPS and rate limiting on the public inference route.
- Monitor quotas and provider terms. Free tier does not mean unlimited or permanent.
- FreeLLMAPI describes itself as local-first/single-user. Review its current license and security model before using it as a multi-customer commercial inference service.