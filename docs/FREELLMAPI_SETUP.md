# FreeLLMAPI setup and key rotation

## Architecture

Vercel serves the frontend and Node APIs. FreeLLMAPI runs separately on a persistent Docker host because its provider-key store and SQLite database require persistence.

## Deployment

The official FreeLLMAPI repository and deployment instructions are at https://github.com/tashfeenahmed/freellmapi. Use its Docker Compose deployment on a persistent Linux host. Generate a stable encryption key once with:

```bash
openssl rand -hex 32
```

Keep the encryption key and persistent database volume through upgrades and restarts. Do not expose the admin dashboard publicly; use a VPN, Cloudflare Access or IP allowlist and HTTPS.

## Configure key rotation

1. Open the FreeLLMAPI dashboard privately.
2. Add at least two provider API keys on its Keys page.
3. Configure the fallback chain and routing strategy.
4. Copy the FreeLLMAPI unified API key (not an upstream provider key).
5. In Vercel project environment settings add:
   - FREELLMAPI_BASE_URL=https://your-private-ai-host.example (no /v1 suffix)
   - FREELLMAPI_API_KEY=the unified key
   - FREELLMAPI_MODEL=auto
6. Redeploy, then use Ask Astro → Test AI connection.
7. Use a harmless test question; disable the first provider temporarily to test failover, then restore it.

Never set the deployed base URL to localhost. Keep secrets out of Git and browser code. FreeLLMAPI describes itself as local-first/single-user; do not assume free upstream keys provide production uptime or multi-customer SLA.
