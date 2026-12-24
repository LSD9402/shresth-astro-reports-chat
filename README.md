# Shresth Astro Reports & Chat

Independent Vedic-Jyotish calculator and AI interpretation beta.

## Two core workstreams

1. **Calculation engine:** The API uses `@prisri/jyotish@1.1.15` for Lahiri sidereal positions, whole-sign houses, Navamsa, mean nodes and Vimshottari periods. The adapter normalises outputs for this application. Third-party career, wealth, marriage, health, gemstone and life-event scores are deliberately not treated as calibrated predictions.
2. **AI astrologer:** Chat and report routes call a Qwen model served by the owner's local NVIDIA GPU through an OpenAI-compatible API. No managed model gateway or paid inference provider is required. The prior AirLLM/T4 experiment proved a short Qwen 27B inference; the live local GPU endpoint still needs to be connected and tested.

## Calculation method and validation

- Default conventions: Lahiri/Chitrapaksha, mean Rahu/Ketu, whole-sign houses, Vimshottari with 365.2425 days per year.
- Birth input is converted to UTC using the explicitly supplied local UTC offset. Historical IANA timezone and daylight-saving resolution are not currently enabled in the form.
- Unknown birth time uses a local-noon placeholder for sample positions, suppresses Ascendant/houses/Yoga checks and marks Moon Nakshatra and Dasha provisional.
- Three Swiss Ephemeris Moshier reference fixtures are covered by regression tests. This is bounded validation, not a universal accuracy guarantee.
- Wider date/location/boundary testing, historical timezone testing and practitioner review remain required.

## Local NVIDIA inference architecture

- Local inference server: Qwen 3.8 27B on the owner's NVIDIA GPU.
- API: OpenAI-compatible `/v1/chat/completions` and `/v1/models`.
- The Vercel functions are a thin authenticated bridge. They do not run the model and do not buy tokens.
- Use a named Cloudflare Tunnel plus an Access Service Auth policy to reach the private local server without opening inbound ports. Use HTTPS for the Vercel-to-GPU connection. A local-only setup can use `http://127.0.0.1:8000/v1` when both the app and inference server run on the same PC.
- A Vercel function cannot call `localhost` on your PC. Keep the PC powered on and the model server/tunnel running whenever remote users need AI chat or reports.
- See [docs/QWEN_GPU_SETUP.md](docs/QWEN_GPU_SETUP.md) for the endpoint contract and setup.

## Existing customer plans

The existing Essentials, Complete and Premium + Chat plan cards, their previously defined prices and feature descriptions are retained. This change does not revise pricing, tier access or entitlements. Payment collection remains separately disabled until merchant/payment verification is approved.

## Explicitly not activated

- Live UPI checkout, payment verification or entitlement fulfilment.
- Persistent user accounts, saved chart library or report history.
- AI chat/report until the secured local GPU endpoint passes live generation tests.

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
- Work branch: `core-engine-integration`
- Do not promote to production until chart validation and live local-GPU chat/report tests pass.
- Static frontend entrypoints are at repository root; serverless functions are in `api/`.

## Intellectual-property boundary

Independent implementation based on broad, publicly visible Vedic astrology product categories. No ClickAstro source, private API, paid report text or branding is copied.
