'use strict';

// Payments remain hard-disabled until merchant onboarding, persistent orders,
// signed PSP webhooks, idempotency, refunds and entitlement fulfilment exist.
module.exports = function (req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'POST required' });
  }

  return res.status(503).json({
    ok: false,
    code: 'PAYMENTS_DISABLED',
    error: 'Payments are not enabled in this beta. No payment QR can be generated and no charge will be collected.'
  });
};
