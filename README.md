# Shresth Astro Reports & Chat

Independent Vedic-Jyotish calculator and AI interpretation beta.

## Core workstreams

1. **Chart and report engine:** The API uses `@prisri/jyotish@1.1.15` for Lahiri sidereal positions, whole-sign houses, Navamsa, mean nodes, and Vimshottari periods. The adapter normalises the library output for this application. It deliberately does not use the library's career, wealth, marriage, health, gemstone or life-event scores as calibrated predictions.
2. **AI astrologer:** Qwen 3.8 27B is intended to run on the owner's local NVIDIA GPU. Vercel hosts only the frontend and lightweight API functions. The API connects to the local inference server through a secured HTTPS endpoint (recommended: Cloudflare Tunnel + authentication). No paid inference provider is required for the intended setup.

## Calculation method and validation

- Default conventions: Lahiri/Chitrapaksha, mean Rahu/Ketu, whole-sign houses, Vimshottari with 365.2425 days per year.
- Birth input accepts an IANA timezone (for example, `Asia/Kolkata` or `America/New_York`) and resolves the historical offset for the birth date. Nonexistent and ambiguous daylight-saving wall times are rejected rather than guessed. A fixed UTC offset remains available as a fallback when no IANA timezone is supplied.
- Unknown birth time uses a local-noon placeholder for time-sensitive sample positions, suppresses Ascendant/houses/Yoga checks and clearly marks the Moon Nakshatra and Dasha provisional.
- The selected engine repository commits Swiss Ephemeris Moshier comparison fixtures and records three sample cases. This repository adds regression tests against those fixtures. This is bounded validation, not a universal accuracy guarantee.
- Practitioner review, wider year/location/boundary testing and historical-timezone tests remain required.

## Local Qwen deployment

Configure `QWEN_API_BASE_URL` and `QWEN_API_KEY` in Vercel as encrypted server-side environment variables. The URL must be the externally reachable, authenticated HTTPS OpenAI-compatible `/v1` endpoint exposed by the owner's local NVIDIA GPU host. Set `QWEN_MODEL` to the actual model alias served by the inference server; optionally set separate chat/report aliases.

The local GPU host must remain online for chat and AI reports to work. Use a persistent service, not a temporary Colab runtime. Do not expose an unauthenticated inference port directly to the public internet. See `docs/QWEN_GPU_SETUP.md`.

Paid inference gateway configuration is not part of the selected architecture. The application uses the owner's local NVIDIA GPU endpoint only.

## Existing customer plans — preserve unchanged

The three existing plan definitions remain the product policy:
- **Essentials — ₹149:** Core D1 placements and chart summary.
- **Complete Vedic — ₹499:** D1, D9, Daśā timeline and report.
- **Premium + Chat — ₹999:** Complete report and AI Q&A when enabled.

These are the current beta plan definitions. Their access rules must not be altered as part of the local-GPU integration. Checkout and entitlement enforcement remain disabled until the payment and account layer is explicitly activated.

## Plan access and payments

The tiers are independent of the inference provider. Payment collection remains disabled until the owner approves merchant onboarding and payment verification.

## Explicitly incomplete

- Persistent user accounts, saved charts, report history and customer database.
- Local GPU endpoint authentication and end-to-end Qwen generation test.
- Final subscription enforcement against a persistent user/entitlement database.
- Wider calculation reference testing, historical timezone resolution and practitioner review.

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
- Vercel is used for staging/frontend/API only. Do not promote to production without approval.

## Intellectual-property boundary

Independent implementation based on broad, publicly visible Vedic astrology product categories. No ClickAstro source, private API, paid report text or branding is copied.
