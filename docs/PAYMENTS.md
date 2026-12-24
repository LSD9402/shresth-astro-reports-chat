# UPIPay payment integration

## Merchant configuration

The application uses UPIPay 1.3.0. For new integrations, PhonePe PG v2 is the selected provider. Paytm Business is supported as an alternative.

PhonePe PG v2:
- UPIPAY_PROVIDER=phonepe-v2
- PAYMENT_ENV=sandbox
- PHONEPE_CLIENT_ID
- PHONEPE_CLIENT_SECRET
- PHONEPE_CLIENT_VERSION=1
- PHONEPE_WEBHOOK_USERNAME
- PHONEPE_WEBHOOK_PASSWORD

Paytm:
- UPIPAY_PROVIDER=paytm
- PAYMENT_ENV=sandbox
- PAYTM_MERCHANT_ID
- PAYTM_MERCHANT_KEY
- PAYTM_WEBSITE=WEBSTAGING

Common settings:
- PAYMENTS_ENABLED=true, only after sandbox acceptance
- APP_BASE_URL=https://your-preview-domain

## Payment controls

- Plan prices come from the server catalogue. Client-supplied amounts are ignored.
- An order is recorded before the provider checkout session is created.
- Webhook signatures are verified using the raw provider body and authorization data.
- The server loads the stored order and calls the provider status API. It confirms the exact amount in paise before creating an entitlement.
- Order transaction IDs and one-entitlement-per-order constraints prevent duplicate fulfilment.
- A signed browser redirect is not payment proof.
- QR-only UPI transfers cannot automatically grant an entitlement because they do not provide verified payment status.
- Only an administrator email listed in PAYMENT_ADMIN_EMAILS can initiate a refund. A partial refund does not revoke an entitlement; a fully successful refund does.

## Not activated

The current Vercel project has no payment credentials and no database variables. Keep PAYMENTS_ENABLED absent or false until merchant KYC, sandbox orders, signed callbacks, provider status checks, idempotency, refunds and reconciliation have passed. Do not collect customer payments in the current beta.
