# Production readiness

## Current architecture

- GitHub: source and CI.
- Vercel: frontend and serverless Node APIs.
- FreeLLMAPI: separate persistent Docker host, secured by TLS and private dashboard access.
- Cloudflare: DNS/WAF and Access controls for the FreeLLMAPI admin UI.

## Before launch

- [ ] Deploy Vercel preview and test all API routes.
- [ ] Deploy FreeLLMAPI with persistent SQLite volume and stable encryption key.
- [ ] Configure two or more provider keys and verify fallback routing.
- [ ] Set Vercel environment variables server-side and verify AI connectivity.
- [ ] Compare 30–50 charts with a trusted reference calculator.
- [ ] Have a qualified Jyotish practitioner review rule definitions and interpretation.
- [ ] Add authentication, persistent storage, retention/deletion controls and privacy policy.
- [ ] Add database-backed payment orders, signed provider webhooks, idempotency and refunds.
- [ ] Run security, rate-limit, load and end-to-end tests.
- [ ] Verify hosted application and API behaviour.
- [ ] After hosting is verified, change GitHub repository visibility to Private and confirm the setting.

The current UPI QR is manual verification only. No persistent orders or entitlements exist. Do not treat QR generation as payment confirmation. Do not market the current chart engine as commercially accurate.
