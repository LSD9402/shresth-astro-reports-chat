# Payments and plan entitlements

Payments are hard-disabled. The API endpoint `POST /api/payment/qr` returns `503 PAYMENTS_DISABLED`. No QR code is generated, no money is collected and no entitlement is created.

The product plan definitions remain unchanged:
- Essentials — ₹149.
- Complete Vedic — ₹499.
- Premium + Chat — ₹999.

These prices do not imply that checkout or customer entitlement enforcement is operational.

Before payment activation, implement and test:
1. Merchant onboarding with a supported PSP (PhonePe Business, Paytm Business or another approved provider).
2. Database-backed orders with immutable order IDs, expected amount and customer reference.
3. Signed webhook verification, replay protection and amount/order matching.
4. Idempotent payment state transitions and auditable event history.
5. Entitlement fulfilment only after verified payment confirmation.
6. Refunds, cancellations, disputes and reconciliation.
7. Server-side enforcement of the existing tier access rules.
8. Customer receipts, support and privacy/deletion workflows.

Do not trust browser redirects, QR scans, screenshots or client-supplied payment status. Keep merchant secrets on the server. Payment activation and production release require explicit approval.
