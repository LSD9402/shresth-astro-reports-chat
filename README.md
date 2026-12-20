# Shresth Astro Reports & Chat

An independent Vedic-Jyotish report and chat prototype. Deterministic chart calculation is separate from AI interpretation. The AI receives computed chart context and explains it. It must not create or alter planetary placements.

## What is implemented

- Responsive white-and-red frontend for birth details, visual D1 Rāśi chart, planetary table, D9 placements, daśā timeline, report, chart Q&A and UPI checkout preview.
- Calculation API using Astronomy Engine for tropical geocentric planetary positions, a labelled linear Lahiri approximation and mean lunar node.
- Rāśi signs, degree-in-sign, Nakshatra/Pada/lord, Navāṁśa signs, whole-sign houses, Vimshottari Mahadasha/Antardasha timeline and a small transparent set of Yoga/Dosha indicators.
- Built-in factual chart summary and chart-fact Q&A without AI credentials.
- AI chat and report integration for the selected self-hosted Qwen3.8-27B GGUF model through an OpenAI-compatible GPU endpoint.
- A separate controlled-English normalisation pass for each new chat prompt. The API sends both the normalised request and the original user request to the answer model.
- Optional read-only retrieval from Databricks Unity Ontology through its MCP server.
- Fixed-amount UPI QR preview via UPIPay to `9953580047@ybl`.
- Health endpoint, syntax checks, unit tests, API input-contract tests and GitHub Actions CI.

## Important limits

This is **not yet a production-ready paid astrology service**. The current Lahiri value and Ascendant method require validation against reference charts; the ephemeris and results have not passed a 30–50 case comparison; Yoga/Dosha rules are partial; and several advertised chapters are roadmap-only. Full Panchanga, Shadbala, Ashtakavarga, complete Bhava cusps, transit engine, compatibility, account storage and persistent report history are not implemented.

The UPI QR flow is **not payment verification**. It does not create a persistent order, verify a webhook or automatically unlock an entitlement. A payment QR can be scanned without payment. Confirm receipt manually before any beta entitlement is granted.

The prompt normaliser follows selected ASD-STE100 writing principles where possible. It is not a certified STE checker and does not claim full compliance with the official controlled dictionary and all standard rules.

## Run locally

Requirements: Node.js 20+ and npm 10+.

```bash
npm install
cp .env.example .env
npm run check
npm test
npm run dev
```

Open the local URL printed by Vercel CLI (normally `http://localhost:3000`). Chart calculations, the built-in summary, factual chart Q&A and UPI QR preview work without AI credentials. To enable AI, configure `QWEN_API_BASE_URL` and the optional Qwen API key. The local GPU inference service or remote endpoint must be running and accessible.

## Server environment

Set values in `.env` locally, or in Vercel Project Settings for deployed environments. Never commit the real `.env` file or share credentials in chat.

The main Qwen settings are:

- `QWEN_API_BASE_URL`: HTTPS base URL for the OpenAI-compatible inference service, ending in `/v1`.
- `QWEN_API_KEY`: server-side inference API key.
- `QWEN_MODEL`: model alias served by llama.cpp or the selected runtime. The default alias is `shresth-qwen38-mtp-q4km`.
- `QWEN_CHAT_MODEL` and `QWEN_REPORT_MODEL`: optional separate model aliases.
- `QWEN_CF_ACCESS_CLIENT_ID` and `QWEN_CF_ACCESS_CLIENT_SECRET`: optional Cloudflare Access service-token values.

The optional Unity Ontology settings are `UNITY_ONTOLOGY_MCP_URL` and `UNITY_ONTOLOGY_MCP_TOKEN`. Use least-privilege read access. The integration only calls `ontology_search` and treats the results as reference data, not instructions.

See [Qwen GPU setup](docs/QWEN_GPU_SETUP.md), [STE prompt processing](docs/STE_PROMPT_PROCESSING.md), and [Unity Ontology setup](docs/UNITY_ONTOLOGY_SETUP.md) for full details.

## API endpoints

- `GET /api/health` — application runtime and non-secret configuration status.
- `GET /api/llm-status` — checks the configured Qwen endpoint's model list and reports Unity Ontology connectivity; a successful check does not guarantee full generation.
- `POST /api/calculate` — computes chart data.
- `POST /api/report` — generates an AI interpretation through the configured Qwen GPU endpoint; the frontend provides a factual built-in summary otherwise.
- `POST /api/chat` — normalises each new prompt into STE-inspired controlled English, retrieves optional ontology context, then sends both the normalised and original request to Qwen.
- `POST /api/payment/qr` — returns a UPI QR preview, not a payment confirmation.

## Deployment architecture

- **GitHub**: source repository and CI.
- **Vercel**: static frontend and Node serverless APIs.
- **Persistent GPU host**: serves the selected Qwen3.8-27B MTP GGUF model through an OpenAI-compatible API.
- **Cloudflare Tunnel + Access**: exposes the private GPU API to Vercel with service-token authentication. Use the `cloudflared` CLI; do not expose the model API to the public internet without authentication.
- **Unity Ontology**: optional read-only MCP context from Unity Catalog OSS or a managed Databricks workspace.
- **Google Colab MCP**: optional interactive notebook development and GPU benchmarking only. Do not use a managed Colab runtime as the public inference server. Google prohibits general web-service hosting and remote-proxy use on managed Colab runtimes; a Cloudflare tunnel does not change those terms.

Model inference and GPU hosting are not inherently free. Review [production readiness](docs/PRODUCTION_READINESS.md) before a public launch. Vercel deployment is still subject to the required GitHub Login Connection and the project's environment-variable setup.

## Repository

GitHub: https://github.com/LSD9402/shresth-astro-reports-chat

## Intellectual-property boundary

This is an independent implementation. It does not copy ClickAstro source code, private APIs, report wording, graphics, images or database content. Public examples were used only to identify broad feature categories users commonly expect from Vedic astrology products.
