# Shresth Astro Reports & Chat

Independent Vedic-Jyotish calculator and AI interpretation beta. This release is a **preview deployment**, not a paid production service.

## Beta features
- Responsive birth-details form, D1 Rāśi visualisation, planetary positions, D9 placements, Vimshottari timeline, limited rule flags, factual chart summary and chart-fact Q&A.
- Calculation API uses Astronomy Engine tropical positions, an approximate Lahiri ayanamsa, mean lunar node and a limited set of independently implemented Jyotish rules.
- Unknown birth time is accepted. Lagna, houses and Yoga checks are withheld; Moon Nakshatra and Dasha can still vary with actual birth time.
- Optional AI report/chat routes are present but unavailable until a persistent, authenticated GPU inference endpoint is configured.
- Privacy and beta terms pages are included.

## Important limitations
- The astronomy and Ascendant calculations have not passed a 30–50 case reference comparison or practitioner review.
- The ayanamsa is a linear approximation, not a complete high-precision historical ephemeris.
- Yoga/Doṣa checks are partial. Full Panchanga, Shadbala, Ashtakavarga, Bhava cusps, complete divisional charts, transit engine, compatibility, user accounts and persistent report history are not implemented.
- Chart data is not saved as a user account or permanent report. Platform request logs may still process metadata; see the [beta privacy notice](/privacy).
- This is an experimental symbolic astrology tool, not a source of guaranteed predictions or professional advice.

## Payments are disabled
Pricing is indicative only. The payment QR API returns HTTP 503 with `PAYMENTS_DISABLED`. No QR is generated, no charge is collected and no entitlement is issued. Production payments require merchant onboarding, persistent orders, signed PSP webhook verification, idempotency, refunds and fulfilment.

## AI and Qwen
The prior Colab AirLLM run proved that Qwen inference can work on a temporary T4 session. A managed Colab notebook is not an always-on web-service host. Vercel hosts the frontend and lightweight Node functions, not the 27B model. Configure a persistent GPU provider or server, secure it with an API key and Cloudflare Access, then add the server-side environment variables listed in `.env.example`. Never expose credentials in browser code.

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
- Vercel: connect this repository and select root directory `/`, framework preset `Other`, build command empty, output directory `public`, install command `npm install`.
- API functions are under `api/`; static frontend is under `public/`.
- Use the beta branch for preview. Do not promote it to production or enable payments without completing the checklist in [production readiness](/docs/PRODUCTION_READINESS).

## Intellectual-property boundary
Independent implementation based on broad, publicly visible Vedic astrology product categories. No ClickAstro source, private API, paid report text or branding is copied.
