# Product test guide

## Local application

```bash
npm install
cp .env.example .env
npm run check
npm test
npm run dev
```

Open the local URL printed by Vercel CLI. The frontend should calculate a chart through `POST /api/calculate`; it must not display sample data as a real customer's calculated chart.

## Non-customer calculation profile

- Name: Test Profile
- Date: 2000-01-01
- Time: 12:00
- Place: New Delhi, India
- Latitude: 28.6139
- Longitude: 77.2090
- Time zone: Asia/Kolkata

Verify:
1. D1 Lagna, all nine Graha longitudes, sign, house, Nakshatra and Pada.
2. D1 house signs, house lords and occupied planets.
3. The available divisional charts, including D9 and D10.
4. Graha Drishti, Ashtakavarga and nested Vimshottari periods.
5. Current Mahadasha, Antardasha and Pratyantardasha when available.
6. The report context includes these same computed values without recalculating them.

Switch time accuracy to Unknown and recalculate. Ascendant, houses, varga Ascendants, Chalit, special Lagnas, Arudha Padas, Ashtakavarga and Yoga/Doṣa checks must be withheld. Moon Nakshatra and Vimshottari must be marked provisional.

## API checks

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/llm-status
```

The health endpoint reports API availability and whether the local GPU endpoint is configured. The LLM status endpoint checks the exact configured model IDs returned by the GPU endpoint's `/v1/models`. A 503 response means AI is not ready; it must not be represented as a successful AI session.

## Live local Qwen test

On the machine that can reach the local NVIDIA model server:

```powershell
$env:QWEN_API_BASE_URL="http://127.0.0.1:8000/v1"
$env:QWEN_MODEL="YOUR_ACTUAL_MODEL_ID"
npm run qwen:smoke
```

Set `QWEN_API_KEY` if the local service requires it. The smoke test checks the model list, performs an actual chat completion and an actual report completion. It does not print credentials.

For Vercel staging, expose the inference API through a named Cloudflare Tunnel with an Access Service Auth policy. Configure the HTTPS base URL and service-token credentials in encrypted Vercel environment variables, then redeploy. Test `GET /api/llm-status`, one real chart-grounded chat request and a full report. The GPU PC and tunnel must remain online while remote inference is expected to work.

A report counts as successful only if the API returns the requested model's response and the report passes all ten required sections, at least 50 words per section, chart-placement evidence, and the 1,500-word minimum. Do not replace a failed or short response with scripted chart text.

## Payments

Payments are disabled. `POST /api/payment/qr` returns `503 PAYMENTS_DISABLED`. Do not test customer collection or treat a transfer/QR scan as payment verification.
