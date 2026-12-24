# Customer accounts, persistence and plans

## PostgreSQL

Set DATABASE_URL to a private PostgreSQL connection string in Vercel Preview and Production. Use a provider with TLS, automated backups, private credentials and connection-pooling support. Do not place this value in Git or browser code.

The API creates its tables on first access. The same schema is available in db/migrations/001_initial_schema.sql. The tables store users, password hashes, hashed session tokens, birth profiles, server-calculated charts, report jobs/results, chat messages, payment orders, entitlements, refunds and usage events.

## Account security

- Passwords use Node.js scrypt with a unique random salt.
- Sessions use random opaque tokens. Only SHA-256 token hashes are stored in PostgreSQL.
- Session cookies are HttpOnly, SameSite=Lax and Secure in Vercel/production.
- Mutating browser requests must be same-origin.
- Profile and history queries are always scoped to the authenticated user.
- API responses never return password hashes or session token hashes.
- Add an email delivery service and verification workflow before production customer onboarding. This initial account layer does not verify email ownership or provide password-reset email.

## Plans and entitlements

The original plans are preserved:
- Essentials — INR 149: D1 and chart summary.
- Complete Vedic — INR 499: full chart, report and PDF.
- Premium + Chat — INR 999: Complete features plus Qwen chart chat.

Purchases create one-time entitlements. The API enforces report/chat feature access on the server. The Preview environment can allow test access only when BETA_ACCESS_ENABLED=true; Production does not inherit this flag.

## Data lifecycle

Customers can create, list, update and delete birth profiles. History endpoints are account-scoped. Before production launch, add an in-product profile deletion and export flow, data retention schedule, privacy contact, and backup/restore runbook.
