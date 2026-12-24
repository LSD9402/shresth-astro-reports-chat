# Production readiness and release gates

## Implemented in this branch

- Vedic calculation adapter and 20 divisional-chart representations from the pinned engine.
- 33 D1 independent ephemeris fixtures with numerical tolerance checks.
- Historical IANA timezone resolution and rejection of ambiguous/nonexistent DST birth times.
- Server-side chart recalculation for report and chat; browser chart JSON is not authoritative.
- Chart evidence preparation and deterministic interpretation helpers.
- Ten-section report-generation prompt, completeness/evidence gate, asynchronous report jobs and PDF generation.
- Colab Qwen inference server and notebook startup for model plus Cloudflare Tunnel.
- PostgreSQL schema and account APIs for hashed-password accounts, verified email, password recovery, profiles, charts, report jobs, chat history, payment orders, entitlements, refunds and usage.
- Server-side feature/plan catalogue preserving ₹149 / ₹499 / ₹999.
- UPIPay adapter with merchant-gated payment creation, webhook verification, provider status confirmation, amount match and idempotent entitlement grant.
- Account export and password-confirmed deletion.
- Preview-only beta access switch. It is non-persistent and is never enabled in production.

## External activation checklist

- [ ] Provision private TLS PostgreSQL. Set DATABASE_URL in Vercel Preview and Production.
- [ ] Verify db/migrations/001_initial_schema.sql and database backup/restore.
- [ ] Verify email sender domain in Resend. Set RESEND_API_KEY, MAIL_FROM and APP_BASE_URL.
- [ ] Test email verification, sign-in, recovery, session expiry, export and account deletion.
- [ ] Configure named Cloudflare Tunnel hostname and Access Service Auth. Do not expose port 8000 directly or use a Quick Tunnel.
- [ ] Start the Colab notebook with a GPU. Verify model load, /v1/models and real completion through the public tunnel.
- [ ] Set Vercel Preview Qwen variables and redeploy. Verify /api/llm-status reports both aliases ready.
- [ ] Test one real chart, full report, incomplete-report rejection, PDF download and chart-grounded conversation.
- [ ] Complete Varga-boundary, historical-time tests and qualified Jyotish practitioner review.
- [ ] Complete UPIPay merchant onboarding and sandbox order, webhook signature, mismatch, retry/idempotency, status, refund and reconciliation tests.
- [ ] Add a global distributed rate limiter and WAF. The beta in-process limiter is per function instance, not a global production limit.
- [ ] Review privacy notice, retention, support, security, abuse prevention, load tests, and backup/restore.
- [ ] Approve and deploy Production separately.

## Current external blockers

This branch cannot activate accounts, Qwen, or payments without external services. It requires PostgreSQL, email delivery, a live Colab GPU runtime, secure Cloudflare tunnel and payment merchant credentials. The connected GitHub/Vercel tools do not grant access to the user's Colab session or those private provider credentials.

A Vercel build marked READY is not proof that Qwen, database, payments or customer journeys work. The /api/system-status endpoint reports dependency readiness. Keep production promotion and customer payments disabled until every external activation and acceptance test passes.
