# Product test guide

## Local test

```bash
npm install
cp .env.example .env
npm run check
npm test
npm run dev
```

Open the local URL printed by Vercel CLI. The static birth form and report layout are visible immediately.

## Test chart

Use a non-customer test profile:

- Name: Test Profile
- Date: 1990-01-01
- Time: 06:30
- Place: New Delhi, India
- Latitude: 28.6139
- Longitude: 77.2090
- UTC offset: +330 minutes

Select Calculate my chart. Verify Lagna, Moon sign/Nakshatra, nine planetary positions, D9 signs, houses and Dasha periods are shown. Change time accuracy to Unknown and recalculate; Lagna, houses and Yoga output should be withheld.

## API checks

```bash
curl http://localhost:3000/api/health
curl http://localhost:3000/api/llm-status
```

The health endpoint lists dependency presence. The LLM status endpoint verifies the FreeLLMAPI unified key against /v1/models without revealing the key.

## FreeLLMAPI

Host FreeLLMAPI on a persistent Docker host, configure a stable encryption key and data volume, add at least two provider keys in its dashboard, and configure their fallback order. Set FREELLMAPI_BASE_URL to the secured HTTPS base URL and FREELLMAPI_API_KEY to the unified key in Vercel server-side environment settings. Redeploy and press Test AI connection. Then generate a report and ask a chart-specific question. Use a harmless test profile for the first failover test.

## Payments

The QR endpoint creates a fixed amount QR only. It does not confirm receipt, persist orders or unlock entitlements. Verify any transfer manually. Do not sell access based on a QR scan alone.
