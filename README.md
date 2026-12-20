# Shresth Astro Reports & Chat

An independent Vedic-Jyotish report and chat prototype. Deterministic chart calculation is separated from AI interpretation: the AI receives computed chart context and explains it; it must not create or alter planetary placements.

## What is implemented

- Responsive white-and-red frontend for birth details, visual D1 Rāśi chart, planetary table, D9 placements, daśā timeline, report, chart Q&A and UPI checkout preview.
- Calculation API using Astronomy Engine for tropical geocentric planetary positions, a labelled linear Lahiri approximation and mean lunar node.
- Rāśi signs, degree-in-sign, Nakshatra/Pada/lord, Navāṁśa signs, whole-sign houses, Vimshottari Mahadasha/Antardasha timeline and a small transparent set of Yoga/Dosha indicators.
- Built-in factual chart summary and chart-fact Q&A work without AI credentials; AI chat/report use the selected self-hosted Qwen3.8-27B GGUF model through an OpenAI-compatible GPU endpoint.
- Fixed-amount UPI QR preview via UPIPay to `9953580047@ybl`.
- Health endpoint, syntax checks, unit tests, API input-contract tests and GitHub Actions CI.

## Important limits

This is **not yet a production-ready paid astrology service**. The current Lahiri value and Ascendant method require validation against reference charts; the ephemeris and results have not passed a 30–50 case comparison; Yoga/Dosha rules are partial; and several advertised chapters are roadmap-only. Full Panchanga, Shadbala, Ashtakavarga, complete Bhava cusps, transit engine, compatibility, account storage and persistent report history are not implemented.

The UPI QR flow is **not payment verification**. It does not create a persistent order, verify a webhook or automatically unlock an entitlement. A payment QR can be scanned without payment. Confirm receipt manually before any beta entitlement is granted.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
cp .env.example .env
npm run check
npm test
npm run dev
```

Open the local URL printed by Vercel CLI (normally `http://localhost:3000`). Chart calculations, built-in summary, factual chart Q&A and UPI QR previews work without AI credentials. AI-assisted interpretations use Vercel AI Gateway. Vercel deployments use OIDC; local or external deployments may set `AI_GATEWAY_API_KEY`. Model usage is metered and depends on provider availability and billing.

## Server environment

Set values in `.env` locally, or in Vercel Project Settings for deployed environments. Never commit the real `.env` file.

```dotenv
FREELLMAPI_BASE_URL=https://your-private-ai-host.example
FREELLMAPI_API_KEY=your_freellmapi_unified_key
FREELLMAPI_MODEL=auto:balanced
FREELLMAPI_REPORT_MODEL=auto:smart:balanced
FREELLMAPI_REPORT_MODEL=auto:smart
PAYMENT_VPA=9953580047@ybl
PAYMENT_NAME=Shresth Astro
```

`FREELLMAPI_BASE_URL` is the base host without `/v1`. Do not use `localhost` in Vercel environment variables. On Vercel, the application authenticates with its rotating project OIDC token; no long-lived AI key needs to be stored in the project.

## Test the product

Follow [docs/TEST_GUIDE.md](docs/TEST_GUIDE.md) for a repeatable test profile and smoke-test sequence. Useful endpoints after starting the app:

- `GET /api/health` — application runtime and dependency/configuration presence; never returns secret values.
- `GET /api/llm-status` — checks the configured Qwen endpoint's model list; a successful check does not guarantee full generation.
- `POST /api/calculate` — computes chart data.
- `POST /api/report` — generates an AI interpretation through the configured Qwen GPU endpoint; the frontend provides a factual built-in summary otherwise.
- `POST /api/chat` — normalizes each new prompt into STE-inspired controlled English, then sends both the normalized and original request to Qwen. The frontend falls back to factual chart lookups otherwise.
- `POST /api/payment/qr` — returns a UPI QR preview, not a payment confirmation.

## Deployment architecture

- **GitHub**: source repository and CI.
- **Vercel**: static frontend and Node serverless APIs.
- **FreeLLMAPI**: separate persistent Docker host with SQLite volume, provider keys and a configured fallback chain; it is a router, not a free model by itself.
- **Cloudflare**: use the `cf` / `cloudflared` CLI for the tunnel and DNS setup; protect the admin dashboard with Access.

Vercel and Railway connections are needed to deploy and operate these services from the connected accounts. The application uses Vercel AI Gateway; add provider credentials or enable eligible Vercel model credits in the AI Gateway dashboard. Model inference is not unlimited free usage. See [FreeLLMAPI setup](docs/FREELLMAPI_SETUP.md) for the current CLI-based deployment sequence. See [FreeLLMAPI setup](docs/FREELLMAPI_SETUP.md) for the current CLI-based deployment sequence. Review [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md) before making a public paid launch.

## Repository

GitHub: https://github.com/LSD9402/shresth-astro-reports-chat

## Intellectual-property boundary

This is an independent implementation. It does not copy ClickAstro source code, private APIs, report wording, graphics, images or database content. Public examples were used only to identify broad feature categories users commonly expect from Vedic astrology products.
