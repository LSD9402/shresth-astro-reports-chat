# Production readiness — staging beta

## Current deployment boundary

- GitHub repository: `LSD9402/shresth-astro-reports-chat`.
- Working branch: `core-engine-integration`; keep the integration PR open until the user approves the reviewed result.
- Vercel is used for Preview/staging only. Do not promote to Production or activate payments without explicit approval.
- The CI workflow passes 54 Node tests, JavaScript syntax checks, Python compilation of the inference server, JSON validation of the Colab notebook, and Python compilation of every code cell in the notebook.
- Report generation uses a Colab in-memory asynchronous job queue and short status polls to avoid Cloudflare's default 125-second proxy read timeout. Jobs are not durable across a Colab runtime restart.
- The Colab GPU endpoint is not yet configured in Vercel. The Vercel project currently has no QWEN environment variables. Therefore, live AI chat and report generation are unavailable until the user completes the secure Colab/Cloudflare/Vercel connection.
- No customer database is configured.

## AI architecture — Google Colab GPU

- Qwen 3.8-27B runs in a Google Colab GPU runtime. It does not run on a Windows PC and is not hosted by Vercel.
- `colab/Shresth_Qwen_Colab_Runtime.ipynb` checks CUDA, installs AirLLM 4.0.1 and API dependencies, starts the loopback-only inference server, starts the named Cloudflare Tunnel, waits for model readiness, and tests a real completion through the public HTTPS endpoint.
- The Vercel API bridge uses `QWEN_API_BASE_URL`, `QWEN_MODEL`, `QWEN_API_KEY`, and both Cloudflare Access Service Token variables. The Colab server always requires the bearer key; Vercel must also pass both Access headers.
- Keep the inference server bound to `127.0.0.1:8000`. Publish it only through the named Cloudflare Tunnel protected by a Cloudflare Access Service Auth policy. Do not expose port 8000 directly or use an unauthenticated Quick Tunnel.
- Colab runtimes can disconnect or expire. When a runtime stops, both Qwen and the tunnel stop. Restart the notebook to reconnect. This design does not claim automatic recovery after Colab terminates a runtime.
- Do not add a paid inference provider or Vercel AI Gateway. The selected inference provider is the user's Colab GPU.
- A successful Vercel health response does not prove model readiness. Verify `GET /api/llm-status`, a real chart-grounded chat, and a complete report.

## Chart and report integrity

- Report and chat endpoints recalculate chart data on the server from the original birth input. Browser-supplied chart JSON is not authoritative.
- Qwen interprets the computed evidence. It must not invent or alter planetary longitudes, degrees, signs, houses, divisional placements, Nakshatra or Dasha dates.
- The report completeness gate requires all ten analytical sections, at least 1,500 words overall, at least 50 words under each required section, and chart-grounded evidence. Incomplete responses are rejected; they are not replaced with canned text.
- Yoga/Doṣa results are rule-library indicators. They are not a complete classical adjudication and must be qualified until rule definitions, exclusions and cancellations receive independent review.
- Regression coverage contains 33 D1 Swiss Ephemeris/Moshier fixtures. It checks ayanamsa, Ascendant and nine Graha longitudes within recorded tolerances. This is useful regression coverage, not a universal accuracy guarantee.
- Independent varga-boundary validation and qualified Jyotish practitioner review remain required.

## Product systems not yet complete

- Long report generation is queued through `POST /api/report` and short-poll `POST /api/report-status`; every job is bound to the server-calculated chart fingerprint.
- Server-generated PDF export is implemented at `POST /api/report-pdf`. It recalculates the chart server-side and rejects reports that fail the existing completeness/evidence checks. Live staging export and visual PDF QA remain pending.
- Persistent customer accounts, saved birth profiles, chart history, report history and customer database are not implemented.
- Server-side plan entitlements and usage ledger are not implemented.
- STAIR retrieval is not yet integrated. The current Unity Ontology module is a generic optional MCP client; a working Databricks Genie/Unity Ontology endpoint has not been configured or validated.
- The original UI report/chat flows require a real Colab runtime and live browser-to-API test before they can be accepted as complete.

## Payments — disabled

- `POST /api/payment/qr` returns `503 PAYMENTS_DISABLED`. No QR code is generated, no money is collected and no entitlement is created.
- Preserve the existing plan policy: Essentials ₹149, Complete Vedic ₹499, Premium + Chat ₹999.
- The referenced `upipay` SDK is not activated. Merchant onboarding, signed PSP webhook verification, order storage, amount matching, idempotency, refunds, reconciliation and server-side entitlement fulfilment must be implemented and tested first.
- Do not put payment secrets or customer financial identifiers in source code, logs, screenshots or this repository.

## Required before public production launch

- [x] Connect the GitHub repository to the staging workflow and verify the CI run.
- [x] Add the Google Colab runtime notebook and validate its JSON and code-cell syntax in CI.
- [ ] Run the Colab notebook in an actual GPU session and record the assigned GPU, available VRAM, peak memory, model-load result, latency and tokens/second.
- [ ] Configure a named Cloudflare Tunnel and Access Service Auth policy; verify that requests without both access credentials and the inference bearer token are rejected.
- [ ] Configure encrypted Vercel Preview environment variables and redeploy staging.
- [ ] Confirm `GET /api/llm-status` returns `ready: true`, then run a real chart-grounded chat and a complete report.
- [ ] Add independent D2–D60 varga-boundary, Panchanga and retrograde-station reference tests.
- [ ] Have a qualified Jyotish practitioner review the house-lord synthesis, Yoga/Doṣa definitions, conditions, exclusions and cancellations.
- [ ] Implement authentication, persistent storage, consent, data minimisation, retention/deletion controls and support contact.
- [ ] Implement server-side access control for the unchanged plans and an auditable usage ledger.
- [x] Implement server-side PDF generation after chart recalculation and report-evidence validation.
- [ ] Complete visual PDF QA, pagination checks and readable-download tests on mobile and desktop; multilingual Indic-script typography remains pending.
- [ ] Implement and test merchant onboarding, signed payment webhooks, order records, refunds, idempotency and entitlement fulfilment.
- [x] Add an in-memory Colab inference queue with a maximum of three active jobs and serialized GPU inference; each report job is bound to a stable SHA-256 fingerprint of the server-computed chart.
- [ ] Add API rate limits, abuse protection, durable job recovery, monitoring, alerting and load tests.
- [ ] Complete security review, dependency audit, accessibility and mobile/browser QA.
- [ ] Obtain explicit user approval before Production promotion, payment activation or customer onboarding.

This staging beta is for technical review only. Do not advertise calculation accuracy or collect customer payments.
