# Shresth Astro Reports & Chat

An original Vedic-Jyotisha calculation, reporting and chart-grounded chat product.

## Architecture

- Chart computation uses pinned @prisri/jyotish 1.1.15, Lahiri/Chitrapaksha sidereal positions, mean nodes, whole-sign D1 houses, divisional charts, Vimshottari and supporting observables.
- Reference validation includes 33 committed D1 Swiss Ephemeris/Moshier comparison fixtures with numerical tolerances. This is a bounded validation set, not a universal accuracy guarantee.
- Interpretation evidence is prepared deterministically on the server. Qwen explains supplied facts only. The model cannot change calculated planets, houses, degrees or Dasha dates.
- The model runs on Google Colab GPU using AirLLM 4.0.1 and Qwen/Qwen3.8-27B. It does not run on the user's PC or on Vercel. Vercel connects through a named Cloudflare Tunnel protected by Access Service Auth and a separate bearer key. No paid hosted inference service is used.
- Reports use queued generation, evidence/completeness checks, server-generated PDF and account history when PostgreSQL is configured.
- Retrieval implements deterministic table-of-contents-aware routing. It is labelled STAIR-style; a trained IBM STAIR generator has not been trained or deployed.
- Customer systems include PostgreSQL-backed accounts, email verification, password recovery, profiles, chart/report/chat history, entitlements and account export/deletion. PostgreSQL and Resend must be configured before accounts can be used.
- Payments use UPIPay 1.3.0 for PhonePe PG v2 or Paytm Business. Provider status and exact paid amount must be verified before entitlements are granted. Checkout is disabled until merchant onboarding and credentials are complete.

## Product plans

| Plan | Price | Features |
|---|---:|---|
| Essentials | ₹149 | D1 placements and chart summary |
| Complete Vedic | ₹499 | Full chart, report, PDF and saved history |
| Premium + Chat | ₹999 | Complete Vedic plus Qwen chart Q&A |

Prices are fixed server-side. Client-provided amounts are ignored.

## Google Colab setup

Open colab/Shresth_Qwen_Colab_Runtime.ipynb in Colab, select a GPU runtime, and run the notebook. It verifies CUDA, clones the product branch, installs AirLLM and the API, starts Qwen and the named tunnel together, waits for model readiness, tests the secured public model endpoint, and can test Vercel Preview.

Use checkpoint Qwen/Qwen3.8-27B and application alias shresth-qwen38-27b-q4km. The alias is not the checkpoint name. The long informal model suffix in the original brief is not treated as an official model identifier.

Colab runtimes can disconnect. If the notebook stops, the model and tunnel stop too. Restart the notebook to reconnect. No hosted inference fallback is used.

## Environment

See .env.example and docs/QWEN_GPU_SETUP.md, docs/ACCOUNT_AND_STORAGE.md, docs/PAYMENTS.md and docs/STAIR_RETRIEVAL.md.

Minimum external services:
1. Private TLS PostgreSQL and DATABASE_URL.
2. Verified email sender in Resend and RESEND_API_KEY, MAIL_FROM, APP_BASE_URL.
3. Google Colab GPU runtime, named Cloudflare Tunnel, Access Service Auth policy and Vercel Preview Qwen variables.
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
