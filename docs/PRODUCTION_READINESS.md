# Production readiness — beta release

## Preview deployment configuration
- GitHub repository: `LSD9402/shresth-astro-reports-chat`
- Preview branch: `vercel-beta-hardening`
- Vercel project: link this branch for preview only. Do not promote to production.
- Root directory: `/`; framework: Other; output directory: `public`; build command: empty; install command: `npm install`.
- The static site and Node API functions are deployed separately by Vercel. No database is configured.

## Explicitly disabled
- Payments: `POST /api/payment/qr` returns `503 PAYMENTS_DISABLED`. No QR, collection or entitlement.
- Qwen: unavailable until a persistent, authenticated inference endpoint is configured.
- Persistent accounts, chart/report storage, email, recovery and deletion workflows are not implemented.
- Search indexing is disabled with `X-Robots-Tag: noindex, nofollow`.

## Required before public production launch
- [ ] Connect the Vercel project to GitHub and verify preview build.
- [ ] Configure a persistent GPU host permitted to serve inference; do not use a managed Colab runtime as a public API.
- [ ] Secure model origin with API key and Cloudflare Access service token.
- [ ] Configure Vercel environment variables and test real Qwen chat and report generation, timeouts, abuse limits and costs.
- [ ] Compare at least 30–50 diverse charts with a trusted reference calculator; record differences and accepted tolerances.
- [ ] Validate Ascendant, historical timezone/DST, ayanamsa, mean node, Navamsa and Vimshottari against reference data.
- [ ] Have a qualified Jyotish practitioner review all rule definitions, exceptions and cancellation logic.
- [ ] Implement authentication, persistent storage, consent, data minimisation, retention/deletion controls and support contact.
- [ ] Review and publish privacy notice, terms, consumer disclosures and applicable Indian data-protection obligations.
- [ ] Complete merchant onboarding, database-backed orders, signed PSP webhooks, amount matching, idempotency, refunds and entitlements.
- [ ] Add API rate limits, request validation, bot/abuse protection, concurrency limits, monitoring, alerting and load tests.
- [ ] Security review, dependency audit, accessibility and mobile/browser QA.
- [ ] Set repository visibility to private if the source is not intended to be public.
- [ ] Obtain explicit approval before production promotion, payment activation or customer onboarding.

This beta may be used for technical review only. Do not advertise calculation accuracy or collect customer payments.
