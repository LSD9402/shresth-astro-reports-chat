# Production readiness — beta release

## Preview deployment configuration
- GitHub repository: `LSD9402/shresth-astro-reports-chat`
- Working branch: `core-engine-integration`
- Vercel project: preview/staging only. Do not promote to production.
- Static site and Node API functions are deployed separately by Vercel. Latest CI validates 42 unit/integration tests, syntax-checks the local AirLLM server and compiles its Python entry point; end-to-end browser smoke test passed exact-time and unknown-time chart flows. No customer database is configured.

## AI architecture — local NVIDIA GPU
- The model is intended to run on the owner's local NVIDIA GPU; do not configure a paid model gateway.
- A loopback-only OpenAI-compatible AirLLM 4.0.1 adapter for Qwen 3.8-27B is now included under `local-inference/`; its Python syntax is checked in CI. It is not yet live-tested against the owner's PC/GPU.
- The Vercel API bridge uses `QWEN_API_BASE_URL`, `QWEN_MODEL`, optional `QWEN_API_KEY`, and optional Cloudflare Access service-token variables.
- When Vercel calls the PC, expose only the inference API through a named Cloudflare Tunnel protected by an Access Service Auth policy. No public GPU port or Quick Tunnel.
- Keep the PC, model server and tunnel online while remote AI features are expected to work.
- Validate `GET /v1/models`, a direct local completion, `GET /api/llm-status`, a real chart-grounded chat and a full report.
- No Vercel AI Gateway or per-token inference provider is part of this design. Hardware, electricity, connectivity and availability remain operational considerations.

## Explicitly disabled
- Payments: `POST /api/payment/qr` returns `503 PAYMENTS_DISABLED`. No QR, collection or entitlement fulfilment.
- AI chat/report: fail closed and unavailable until the local NVIDIA endpoint is connected and live generation tests pass. The report API requires ten analytical sections, a 1,500-word minimum, and evidence of at least six supplied Graha/sign placements; short or generic outputs are rejected.
- Report/chat calculate chart facts on the server from original birth details. Browser-supplied chart JSON is not authoritative.
- Deterministic interpretation evidence is generated for house lordship, graha significations, sign attributes, varga placements, and computed aspects. It is labelled as traditional reference material, not a prediction or score.
- Persistent accounts, chart/report storage, email, recovery and deletion workflows are not implemented.
- Search indexing is disabled with `X-Robots-Tag: noindex, nofollow`.

## Required before public production launch
- [ ] Connect the Vercel project to GitHub and verify the preview build.
- [ ] Confirm the exact local NVIDIA GPU, VRAM, quantisation, serving runtime and context limits; start `local-inference/server.py` and pass its live `/v1/models` and completion smoke tests.
- [ ] Configure a named Cloudflare Tunnel and Access Service Auth policy; verify unauthenticated requests are rejected.
- [ ] Configure encrypted Vercel Preview environment variables and test real Qwen chat/report generation, latency, offline handling and timeouts.
- [x] Establish 33 Swiss Ephemeris/Moshier reference fixtures for D1 ayanamsa, Ascendant and nine Graha longitudes across 1925–2050, multiple continents and high latitudes.
- [ ] Extend reference coverage to at least 50 charts and add independent D2–D60 varga-boundary, Panchanga and retrograde-station validation.
- [ ] Independently validate every supported Varga boundary, Panchanga observables, Ascendant, historical timezone/DST, ayanamsa, mean node and Vimshottari against a second reference implementation.
- [ ] Have a qualified Jyotish practitioner review house-lord synthesis, all Yoga/Doṣa definitions, exceptions, cancellations and interpretive rules.
- [ ] Implement authentication, persistent storage, consent, data minimisation, retention/deletion controls and support contact.
- [ ] Implement the previously defined plan entitlements in server-side authorization and an auditable usage ledger. Do not change plan access rules during the model-hosting change.
- [ ] Review and publish privacy notice, terms, consumer disclosures and applicable Indian data-protection obligations.
- [ ] Complete merchant onboarding, database-backed orders, signed PSP webhooks, amount matching, idempotency, refunds and entitlement fulfilment.
- [ ] Add API rate limits, request validation, bot/abuse protection, GPU queue/concurrency limits, monitoring, alerting and load tests.
- [ ] Security review, dependency audit, accessibility and mobile/browser QA.
- [ ] Obtain explicit approval before production promotion, payment activation or customer onboarding.

This beta may be used for technical review only. Do not advertise calculation accuracy or collect customer payments.
