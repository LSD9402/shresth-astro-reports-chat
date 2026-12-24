# Shresth Astro Reports & Chat

A chart-calculation and Vedic Jyotisha interpretation application being developed around a Google Colab GPU running Qwen 27B.

## Core architecture

- **Calculation authority:** `@prisri/jyotish@1.1.15` with Lahiri/Chitrapaksha sidereal positions, mean Rahu/Ketu and whole-sign D1 houses.
- **Chart structures:** D1, the 20 available divisional charts, house lordship, Graha Drishti, Ashtakavarga, Chalit, special Lagnas, Arudha Padas and Vimshottari periods when returned by the engine.
- **AI interpretation:** Qwen 3.8-27B runs in the Google Colab GPU runtime using AirLLM 4.0.1. Vercel hosts only the frontend and lightweight API. A named Cloudflare Tunnel and Access Service Auth policy connect Vercel to Colab over HTTPS. No paid inference gateway is part of the intended architecture.
- **Interpretation boundary:** AI interprets the computed chart payload. It must not recalculate or alter planetary positions, degrees, houses or period dates.

## Calculation method and accuracy status

- Lahiri/Chitrapaksha ayanamsa; mean lunar nodes; whole-sign D1 houses.
- Birth time accepts IANA time zones, including date-specific historical offsets. Nonexistent and ambiguous daylight-saving wall times are rejected instead of guessed. Fixed UTC offset is a fallback.
- Unknown birth time uses a local-noon placeholder for time-sensitive values and withholds time-dependent Ascendant, house and strength systems. Moon Nakshatra and Dasha are marked provisional.
- Current regression coverage contains 33 numeric fixtures: three original engine-project reference cases plus 30 additional Swiss Ephemeris 2.10.03 / pyswisseph Moshier cases spanning 1925–2050 and diverse global coordinates. Tests cover Lahiri ayanamsa, Ascendant and nine Graha longitudes to recorded tolerances. This is not a universal accuracy guarantee; divisional-boundary-specific reference coverage and qualified practitioner review remain required.
- D30 and D60 are highly sensitive to birth-time precision; approximate-time results must be qualified.

See [Calculation model and validation](docs/ALGORITHM.md).

## Chart-data integrity

The browser submits the original birth details to report and chat APIs. Those APIs recalculate the chart on the server for every request; browser-supplied chart JSON is not accepted as authoritative. Qwen receives only the server-computed chart payload. The chart calculation route and report/chat routes share the same validation and time-zone resolver.

## Report-generation contract

The report API receives the chart's planetary positions, house lords, divisional charts, aspects, Ashtakavarga, rule-library indicators and Vimshottari timeline.

A full AI report must contain all ten required analytical sections and pass a minimum 1,500-word completeness gate with at least 50 substantive words under each required heading. The generation prompt targets 1,800–2,600 words. An incomplete Qwen response is rejected; no canned local summary is presented as an AI report. Long reports use a Colab job queue and short status polls to avoid a single request exceeding Cloudflare's default proxy read timeout; each job is tied to a SHA-256 fingerprint of the server-calculated chart. The `POST /api/report-pdf` endpoint generates a server-side PDF only after recalculating the chart from the original birth input and rechecking report completeness and chart evidence.

The report is currently generated only when the Colab Qwen service is available. Live model quality and end-to-end report generation still require GPU-host testing.

## Google Colab Qwen setup

The supported model runtime is Google Colab, not a Windows/local-PC host. Open and run the Colab runtime notebook at colab/Shresth_Qwen_Colab_Runtime.ipynb. It checks the GPU, installs the AirLLM adapter dependencies, starts the OpenAI-compatible inference server, starts the named Cloudflare Tunnel, verifies a real model completion through the public endpoint, and checks Vercel staging.

One-time Cloudflare setup and Vercel Preview environment variables are documented in docs/QWEN_GPU_SETUP.md. The Vercel server-side variables are:
- QWEN_API_BASE_URL=https://qwen.<YOUR_DOMAIN>/v1
- QWEN_API_KEY=<the same bearer key entered in Colab>
- QWEN_MODEL=shresth-qwen38-27b-q4km
- QWEN_CF_ACCESS_CLIENT_ID=<Cloudflare Access service-token ID>
- QWEN_CF_ACCESS_CLIENT_SECRET=<Cloudflare Access service-token secret>

Keep the Colab runtime connected while using AI chat and reports. A Colab disconnect stops the model and tunnel; rerun the notebook after reconnecting. Do not expose port 8000 directly, use a temporary Quick Tunnel for the stable Vercel endpoint, or add a paid inference provider.

## Existing plan definitions — preserve unchanged

- **Essentials — ₹149:** Core D1 placements and chart summary.
- **Complete Vedic — ₹499:** D1, D9, Daśā timeline and report.
- **Premium + Chat — ₹999:** Complete report and AI Q&A when enabled.

Checkout, persistent accounts and server-side entitlement enforcement are not active. These plan definitions are product policy and must not be changed during the calculation/model integration.

## Current release status

This repository and Vercel staging deployment are not production-ready. The Colab GPU endpoint is not configured in Vercel, so live AI chat/report generation is unavailable. Persistent accounts, saved charts, report history, customer storage, subscription enforcement and payment processing are not implemented. Payments remain hard-disabled.

Do not advertise calculation accuracy, collect customer payments or onboard paying customers until the production-readiness checklist is satisfied.

## Local development

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
npm run check
npm test
npm run dev
```

## Deployment

- GitHub: https://github.com/LSD9402/shresth-astro-reports-chat
- Working branch: `core-engine-integration`
- Vercel is for staging/frontend/API only. Do not promote to production or activate payments without approval.

## Intellectual-property boundary

Independent implementation based on broad, publicly visible Vedic astrology product categories. No ClickAstro source, private API, paid report text or branding is copied.
