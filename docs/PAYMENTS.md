# UPI payment preview

The prototype generates fixed-amount QR codes for these plans: Essentials ₹149, Complete ₹499, Premium ₹999. The destination is 9953580047@ybl.

QR generation is not payment confirmation. This prototype does not persist orders, verify a provider webhook or unlock report entitlements. A QR scan may not result in payment. Verify receipts manually before any beta access is granted.

A paid production flow requires PhonePe Business or Paytm Business merchant onboarding, a database-backed order, signed webhook verification, amount/order matching, idempotency, refunds and entitlement records. Keep merchant secrets on the server. Do not trust browser redirects or client-supplied payment status.
