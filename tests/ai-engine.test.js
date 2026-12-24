'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const ENV_KEYS = [
  'QWEN_API_BASE_URL', 'QWEN_API_KEY', 'QWEN_MODEL', 'QWEN_CHAT_MODEL',
  'QWEN_REPORT_MODEL', 'QWEN_CF_ACCESS_CLIENT_ID', 'QWEN_CF_ACCESS_CLIENT_SECRET',
  'VERCEL', 'VERCEL_ENV'
];

function withEnv(values, fn) {
  const previous = {};
  for (const key of ENV_KEYS) previous[key] = process.env[key];
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    Object.assign(process.env, values);
    return fn();
  } finally {
    for (const key of ENV_KEYS) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

test('Google Colab GPU endpoint accepts loopback development URL and configured model ID', () => {
  withEnv({
    QWEN_API_BASE_URL: 'http://127.0.0.1:8000/v1',
    QWEN_API_KEY: 'local-test-key',
    QWEN_MODEL: 'qwen-local:27b'
  }, () => {
    const { config, modelFor } = require('../server/api/_ai-engine');
    const c = config();
    assert.equal(c.configured, true);
    assert.equal(c.provider, 'Google Colab GPU (AirLLM OpenAI-compatible API)');
    assert.equal(c.base, 'http://127.0.0.1:8000/v1');
    assert.equal(modelFor('chat'), 'qwen-local:27b');
    assert.equal(modelFor('report'), 'qwen-local:27b');
  });
});

test('loopback development endpoint still requires the bearer key enforced by the Colab server', () => {
  withEnv({ QWEN_API_BASE_URL: 'http://127.0.0.1:11434/v1' }, () => {
    const { config } = require('../server/api/_ai-engine');
    assert.equal(config().localLoopback, true);
    assert.equal(config().configured, false);
  });
});

test('Vercel Colab endpoint sends both bearer authentication and Cloudflare Access service-token headers', () => {
  withEnv({
    VERCEL: '1',
    QWEN_API_BASE_URL: 'https://qwen.example.test/v1',
    QWEN_API_KEY: 'bearer-key',
    QWEN_CF_ACCESS_CLIENT_ID: 'client-id',
    QWEN_CF_ACCESS_CLIENT_SECRET: 'client-secret',
    QWEN_MODEL: 'qwen-prod'
  }, () => {
    const { config, authHeaders } = require('../server/api/_ai-engine');
    assert.equal(config().configured, true);
    const headers = authHeaders();
    assert.equal(headers['CF-Access-Client-Id'], 'client-id');
    assert.equal(headers['CF-Access-Client-Secret'], 'client-secret');
    assert.equal(headers.authorization, 'Bearer bearer-key');
  });
});

test('Vercel rejects an HTTP/private local URL and requires HTTPS for the GPU host', () => {
  withEnv({
    VERCEL: '1',
    QWEN_API_BASE_URL: 'http://127.0.0.1:8000/v1',
    QWEN_API_KEY: 'local-test-key'
  }, () => {
    const { config } = require('../server/api/_ai-engine');
    assert.equal(config().endpointValid, false);
    assert.equal(config().configured, false);
  });
});

test('remote endpoint without authentication is not marked configured', () => {
  withEnv({ QWEN_API_BASE_URL: 'https://qwen.example.test/v1' }, () => {
    const { config } = require('../server/api/_ai-engine');
    assert.equal(config().configured, false);
  });
});

test('chat and report can use different local model aliases', () => {
  withEnv({
    QWEN_API_BASE_URL: 'https://qwen.example.test/v1',
    QWEN_API_KEY: 'local-test-key',
    QWEN_MODEL: 'qwen-default',
    QWEN_CHAT_MODEL: 'qwen-chat',
    QWEN_REPORT_MODEL: 'qwen-report'
  }, () => {
    const { modelFor } = require('../server/api/_ai-engine');
    assert.equal(modelFor('chat'), 'qwen-chat');
    assert.equal(modelFor('report'), 'qwen-report');
  });
});


test('Vercel Preview accepts bearer-only Quick Tunnel while Production requires Cloudflare Access', () => {
  withEnv({
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    QWEN_API_BASE_URL: 'https://quick-tunnel.example.test/v1',
    QWEN_API_KEY: 'bearer-key'
  }, () => {
    const { config, authHeaders } = require('../server/api/_ai-engine');
    assert.equal(config().configured, true);
    assert.equal(authHeaders().authorization, 'Bearer bearer-key');
    assert.equal(config().hasCloudflareAccess, false);
  });

  withEnv({
    VERCEL: '1',
    VERCEL_ENV: 'production',
    QWEN_API_BASE_URL: 'https://qwen.example.test/v1',
    QWEN_API_KEY: 'bearer-key'
  }, () => {
    const { config } = require('../server/api/_ai-engine');
    assert.equal(config().configured, false);
  });
});

test('report job client creates and polls authenticated short requests', async () => {
  const previous = {};
  for (const key of ENV_KEYS) previous[key] = process.env[key];
  const originalFetch = global.fetch;
  const calls = [];
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    Object.assign(process.env, {
      QWEN_API_BASE_URL: 'http://127.0.0.1:8000/v1',
      QWEN_API_KEY: 'bearer-key',
      QWEN_REPORT_MODEL: 'qwen-report'
    });
    global.fetch = async (url, options = {}) => {
      calls.push({ url: String(url), options });
      if (String(url).endsWith('/jobs') && options.method === 'POST') {
        return { ok: true, status: 202, json: async () => ({ id: 'a'.repeat(48), status: 'queued' }) };
      }
      if (String(url).endsWith('/jobs/' + 'a'.repeat(48))) {
        return { ok: true, status: 200, json: async () => ({ id: 'a'.repeat(48), status: 'running', metadata: { chartHash: 'b'.repeat(64) } }) };
      }
      throw new Error('Unexpected job request URL: ' + url);
    };
    const { createReportJob, getReportJob } = require('../server/api/_ai-engine');
    const created = await createReportJob({
      messages: [{ role: 'user', content: 'Write this report.' }],
      metadata: { chartHash: 'b'.repeat(64) }
    });
    assert.equal(created.status, 'queued');
    assert.equal(calls[0].url, 'http://127.0.0.1:8000/v1/jobs');
    assert.equal(calls[0].options.headers.authorization, 'Bearer bearer-key');
    const status = await getReportJob(created.id);
    assert.equal(status.status, 'running');
    assert.equal(calls.length, 2);
    assert.equal(calls[1].options.method, 'GET');
  } finally {
    global.fetch = originalFetch;
    for (const key of ENV_KEYS) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});

test('report job client rejects malformed job IDs before network access', async () => {
  const previous = {};
  for (const key of ENV_KEYS) previous[key] = process.env[key];
  const originalFetch = global.fetch;
  let calls = 0;
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    Object.assign(process.env, { QWEN_API_BASE_URL: 'http://127.0.0.1:8000/v1', QWEN_API_KEY: 'bearer-key' });
    global.fetch = async () => { calls += 1; throw new Error('must not call network'); };
    const { getReportJob } = require('../server/api/_ai-engine');
    await assert.rejects(() => getReportJob('../invalid'), { code: 'QWEN_INVALID_JOB_ID' });
    assert.equal(calls, 0);
  } finally {
    global.fetch = originalFetch;
    for (const key of ENV_KEYS) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
