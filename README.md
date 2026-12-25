# Shresth Astro Reports & Chat

An original Vedic-Jyotisha calculation, reporting and chart-grounded chat product.

## Architecture

- Chart computation uses pinned @prisri/jyotish 1.1.15, Lahiri/Chitrapaksha sidereal positions, mean nodes, whole-sign D1 houses, divisional charts, Vimshottari and supporting observables.
- Reference validation includes 33 committed D1 Swiss Ephemeris/Moshier comparison fixtures with numerical tolerances. This is a bounded validation set, not a universal accuracy guarantee.
- Interpretation evidence is prepared deterministically on the server. DeepSeek explains supplied facts only and cannot rewrite calculated positions, degrees, houses or Dasha dates.
- The model runs on Google Colab T4 using Strata v0.2.41 and DeepSeek-V4.1-Flash-1214 (ISTA-DASLab GSQ-RCO-IQ1_S). v0.2.41 is pinned because it fixes the DeepSeek CLI argument regression in upstream issues #11110/#11095. v0.2.42 is newer and still lists the DeepSeek family, but a DSpark argument-order issue has been reported for tight-memory plans (#11479), so this T4 setup keeps v0.2.41 until the newer path is validated. Strata uses a hot expert pool in VRAM, host RAM overflow and SSD-backed expert reads. Vercel connects through an authenticated bridge and HTTPS tunnel. No Qwen fallback or hosted inference fallback is used.
- Reports use queued generation, evidence/completeness checks, server-generated PDF and account history when PostgreSQL is configured.
- Retrieval implements deterministic table-of-contents-aware routing. It is labelled STAIR-style; a trained IBM STAIR generator has not been trained or deployed.
- Customer systems include PostgreSQL-backed accounts, email verification, password recovery, profiles, chart/report/chat history, entitlements and account export/deletion. PostgreSQL and Resend must be configured before accounts can be used.
- Payments use UPIPay 1.3.0 for PhonePe PG v2 or Paytm Business. Provider status and exact paid amount must be verified before entitlements are granted. Checkout is disabled until merchant onboarding and credentials are complete.

## Product plans

| Plan | Price | Features |
|---|---:|---|
| Essentials | ₹149 | D1 placements and chart summary |
| Complete Vedic | ₹499 | Full chart, report, PDF and saved history |
| Premium + Chat | ₹999 | Complete Vedic plus DeepSeek/Strata chart Q&A |

Prices are fixed server-side. Client-provided amounts are ignored.

## Google Colab setup

Open `colab/Shresth_Strata_DeepSeek_Colab_Runtime.ipynb` in Google Colab and select a T4 GPU runtime. The notebook mounts Drive, checks available capacity and I/O, installs the pinned Strata v0.2.41 release with an installer SHA-256 check, runs `strata launch --plan` for the exact DeepSeek-V4.1-Flash-1214 GSQ-RCO-IQ1_S build, and waits for explicit download confirmation before launching. It then starts the authenticated OpenAI-compatible bridge and a Cloudflare HTTPS tunnel, and runs a real inference smoke test.

The Quick Tunnel URL is temporary and changes when Colab restarts. Use it only for Vercel Preview. Production requires a named Cloudflare Tunnel and Access Service Auth. Colab disconnections stop Strata and the bridge; model files persist only if the Drive mount remains available.

Vercel Preview variables: `STRATA_API_BASE_URL` (the Quick Tunnel URL with `/v1`), `STRATA_API_KEY`, and `STRATA_MODEL=deepseek-v4-flash`. Production also requires `STRATA_CF_ACCESS_CLIENT_ID` and `STRATA_CF_ACCESS_CLIENT_SECRET`.

## Environment

See .env.example and docs/STRATA_GPU_SETUP.md, docs/ACCOUNT_AND_STORAGE.md, docs/PAYMENTS.md and docs/STAIR_RETRIEVAL.md.

Minimum external services:
1. Private TLS PostgreSQL and DATABASE_URL.
2. Verified email sender in Resend and RESEND_API_KEY, MAIL_FROM, APP_BASE_URL.
3. Google Colab GPU runtime, named Cloudflare Tunnel, Access Service Auth policy and Vercel Preview STRATA variables.
4. PhonePe or Paytm merchant KYC and API credentials before PAYMENTS_ENABLED=true.

Keep secrets in encrypted Vercel variables or hidden Colab inputs. Never commit credentials or paste them in chat.

## Preview vs production

- Preview can expose the Essentials D1 calculator without a database.
- Set BETA_ACCESS_ENABLED=true only in Vercel Preview to test full chart/report/chat routes without accounts or persistence. This is a shared, non-persistent beta mode and must not be used for production.
- With a database configured, account creation requires email verification. Saved profiles, reports, chats and entitlements are account-scoped.
- Production does not inherit preview beta access. Paid features require an active server-side entitlement.
- Payments remain disabled until sandbox, signed webhook, provider status, refund and reconciliation tests pass.
- Do not promote production until calculation boundary testing, practitioner review, security review and real Colab tests pass.

## Run checks

    npm install
    npm run check
    npm test

## Repository

https://github.com/LSD9402/shresth-astro-reports-chat
