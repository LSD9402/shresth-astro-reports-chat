'use strict';

const ROUTES = Object.freeze({
  account: () => require('../server/api/account'),
  auth: () => require('../server/api/auth'),
  'auth/recovery': () => require('../server/api/auth/recovery'),
  'auth/verify': () => require('../server/api/auth/verify'),
  calculate: () => require('../server/api/calculate'),
  chat: () => require('../server/api/chat'),
  entitlements: () => require('../server/api/entitlements'),
  health: () => require('../server/api/health'),
  history: () => require('../server/api/history'),
  'llm-status': () => require('../server/api/llm-status'),
  'payment/create': () => require('../server/api/payment/create'),
  'payment/orders': () => require('../server/api/payment/orders'),
  'payment/qr': () => require('../server/api/payment/qr'),
  'payment/refund': () => require('../server/api/payment/refund'),
  'payment/webhook': () => require('../server/api/payment/webhook'),
  'personal-reading-pdf': () => require('../server/api/personal-reading-pdf'),
  profiles: () => require('../server/api/profiles'),
  'report-pdf': () => require('../server/api/report-pdf'),
  'report-status': () => require('../server/api/report-status'),
  report: () => require('../server/api/report'),
  'save-chart': () => require('../server/api/save-chart'),
  'system-status': () => require('../server/api/system-status'),
  'three-day': () => require('../server/api/three-day')
});

const MAX_BODY_BYTES = 1024 * 1024;

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body);
  if (req.body && typeof req.body === 'object') return Buffer.from(JSON.stringify(req.body));
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function routeKey(req) {
  const pathname = new URL(req.url || '/', 'http://vercel.internal').pathname;
  return decodeURIComponent(pathname)
    .replace(/^\/api\/?/, '')
    .replace(/\/+$/, '')
    .replace(/\.js$/, '');
}

module.exports = async function apiRouter(req, res) {
  const key = routeKey(req);
  const load = ROUTES[key];
  if (!load) return res.status(404).json({ ok: false, code: 'API_ROUTE_NOT_FOUND', error: 'API route not found.' });

  try {
    const raw = await readRawBody(req);
    if (key === 'payment/webhook') {
      req.body = raw;
    } else if (raw.length) {
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (contentType.includes('application/json')) {
        try {
          req.body = JSON.parse(raw.toString('utf8'));
        } catch (_) {
          return res.status(400).json({ ok: false, code: 'INVALID_JSON', error: 'Request body must be valid JSON.' });
        }
      } else {
        req.body = raw.toString('utf8');
      }
    } else {
      req.body = {};
    }

    const handler = load();
    return await handler(req, res);
  } catch (error) {
    const status = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode <= 599
      ? error.statusCode
      : 500;
    if (status >= 500) console.error('API router failure', key, error.code || error.name || 'INTERNAL_ERROR');
    return res.status(status).json({
      ok: false,
      code: status === 413 ? 'REQUEST_TOO_LARGE' : 'API_ROUTER_ERROR',
      error: status === 413 ? 'Request body is too large.' : 'The API request could not be completed.'
    });
  }
};

module.exports.config = { api: { bodyParser: false }, maxDuration: 300 };
