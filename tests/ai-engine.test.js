'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

const ENV_KEYS = [
  'QWEN_API_BASE_URL', 'QWEN_API_KEY', 'QWEN_MODEL', 'QWEN_CHAT_MODEL',
  'QWEN_REPORT_MODEL', 'QWEN_CF_ACCESS_CLIENT_ID', 'QWEN_CF_ACCESS_CLIENT_SECRET',
  'VERCEL'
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
    const { config, modelFor } = require('../api/_ai-engine');
    const c = config();
    assert.equal(c.configured, true);
    assert.equal(c.provider, 'Google Colab GPU (AirLLM OpenAI-compatible API)');
    assert.equal(c.base, 'http://127.0.0.1:8000/v1');
    assert.equal(modelFor('chat'), 'qwen-local:27b');
    assert.equal(modelFor('report'), 'qwen-local:27b');
  });
});

test('loopback development endpoint can be used without a bearer key', () => {
  withEnv({ QWEN_API_BASE_URL: 'http://127.0.0.1:11434/v1' }, () => {
    const { config } = require('../api/_ai-engine');
    assert.equal(config().configured, true);
    assert.equal(config().localLoopback, true);
  });
});

test('local endpoint can authenticate with Cloudflare Access service token without a second bearer key', () => {
  withEnv({
    VERCEL: '1',
    QWEN_API_BASE_URL: 'https://qwen.example.test/v1',
    QWEN_CF_ACCESS_CLIENT_ID: 'client-id',
    QWEN_CF_ACCESS_CLIENT_SECRET: 'client-secret',
    QWEN_MODEL: 'qwen-prod'
  }, () => {
    const { config, authHeaders } = require('../api/_ai-engine');
    assert.equal(config().configured, true);
    const headers = authHeaders();
    assert.equal(headers['CF-Access-Client-Id'], 'client-id');
    assert.equal(headers['CF-Access-Client-Secret'], 'client-secret');
    assert.equal(headers.authorization, undefined);
  });
});

test('Vercel rejects an HTTP/private local URL and requires HTTPS for the GPU host', () => {
  withEnv({
    VERCEL: '1',
    QWEN_API_BASE_URL: 'http://127.0.0.1:8000/v1',
    QWEN_API_KEY: 'local-test-key'
  }, () => {
    const { config } = require('../api/_ai-engine');
    assert.equal(config().endpointValid, false);
    assert.equal(config().configured, false);
  });
});

test('remote endpoint without authentication is not marked configured', () => {
  withEnv({ QWEN_API_BASE_URL: 'https://qwen.example.test/v1' }, () => {
    const { config } = require('../api/_ai-engine');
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
    const { modelFor } = require('../api/_ai-engine');
    assert.equal(modelFor('chat'), 'qwen-chat');
    assert.equal(modelFor('report'), 'qwen-report');
  });
});
