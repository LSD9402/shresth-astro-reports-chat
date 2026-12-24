'use strict';

const { PLANS, accountEntitlements } = require('./_plans');

module.exports = async function (req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok:false, error:'GET required' });
  try {
    const account = await accountEntitlements(req);
    return res.status(200).json({
      ok:true, storageConfigured:account.configured, authenticated:account.authenticated,
      user:account.user||null, planId:account.planId, features:account.features,
      betaAccess:account.betaAccess, plans:Object.values(PLANS)
    });
  } catch (_) {
    return res.status(503).json({ ok:false, code:'ACCOUNT_STORAGE_UNAVAILABLE', error:'Plan access could not be checked.' });
  }
};
