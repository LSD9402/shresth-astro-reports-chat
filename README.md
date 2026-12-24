# Shresth Astro Reports & Chat

Independent Vedic-Jyotish calculator and AI interpretation beta.

## Core workstreams

1. **Chart and report engine:** The API now uses `@prisri/jyotish@1.1.15` for Lahiri sidereal positions, whole-sign houses, Navamsa, mean nodes, and Vimshottari periods. The adapter normalises the library output for this application. It deliberately does not use the library's career, wealth, marriage, health, gemstone or life-event scores as calibrated predictions.
2. **AI astrologer:** Chat and report routes use a server-side OpenAI-compatible Qwen endpoint. The Qwen 27B model completed a short AirLLM inference in a temporary Colab T4 session, but a persistent authenticated GPU host has not yet been connected. The hosted AI route is therefore unavailable until that infrastructure is supplied.

## Calculation method and validation

- Default conventions: Lahiri/Chitrapaksha, mean Rahu/Ketu, whole-sign houses, Vimshottari with 365.2425 days per year.
- Birth input is converted to UTC using the explicitly supplied local UTC offset. The user must supply the historical offset applicable on the birth date; automatic IANA timezone and historical DST resolution are not currently enabled in the form.
- Unknown birth time uses a local-noon placeholder for time-sensitive sample positions, suppresses Ascendant/houses/Yoga checks and clearly marks the Moon Nakshatra and Dasha as provisional.
- The selected engine repository commits Swiss Ephemeris Moshier comparison fixtures and records three sample cases. This repository adds regression tests against those fixtures. This is bounded validation, not a universal accuracy guarantee.
- Practitioner review, wider year/location/boundary testing and historical-timezone tests remain required.

## AI and Qwen

Vercel hosts the frontend and lightweight Node functions, not the 27B model. The preferred hosted option is Vercel AI Gateway using `AI_GATEWAY_API_KEY` and model `alibaba/qwen3.8-27b`; a persistent self-hosted endpoint remains an alternative. Paid Qwen model usage requires AI Gateway credits. No key is currently configured, so chat/report remain unavailable. A managed Colab runtime is temporary and is not a public API origin.

Set server-side environment variables from `.env.example` only after a persistent GPU host is configured. Do not put model keys in browser code or source control.

## Explicitly disabled

- Paid checkout, UPI QR generation, payment verification and customer entitlements.
- Persistent user accounts, saved charts, report history and customer database.
- AI chat and AI report generation until Qwen is connected and end-to-end tested.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
npm run check
npm test
npm run dev
```

## Deployment

- GitHub: https://github.com/LSD9402/shresth-astro-reports-chat
- Branch for the core engine integration: `core-engine-integration`
- The Vercel preview must be redeployed after CI passes; do not promote it to production yet.
- Static frontend entrypoints are at repository root; serverless functions are in `api/`.

## Intellectual-property boundary

Independent implementation based on broad, publicly visible Vedic astrology product categories. No ClickAstro source, private API, paid report text or branding is copied.
