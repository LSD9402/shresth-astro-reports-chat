'use strict';

const DEFAULT_MODEL = 'shresth-qwen38-27b-q4km';
const AI_GATEWAY_BASE_URL = 'https://ai-gateway.vercel.sh/v1';
const AI_GATEWAY_MODEL = 'alibaba/qwen3.8-27b';

function config() {
  const gatewayKey = String(process.env.AI_GATEWAY_API_KEY || '').trim();
  const selfHostedBase = String(process.env.QWEN_API_BASE_URL || '').trim();
  const gatewayEnabled = Boolean(gatewayKey && !selfHostedBase);
  const base = String(selfHostedBase || (gatewayEnabled ? AI_GATEWAY_BASE_URL : '')).trim().replace(/\/+$/, '');
  const modelDefault = gatewayEnabled
    ? String(process.env.AI_GATEWAY_MODEL || AI_GATEWAY_MODEL).trim()
    : String(process.env.QWEN_MODEL || DEFAULT_MODEL).trim();
  const chatModel = String(process.env.QWEN_CHAT_MODEL || modelDefault).trim();
  const reportModel = String(process.env.QWEN_REPORT_MODEL || modelDefault).trim();
  const key = String(selfHostedBase ? process.env.QWEN_API_KEY || '' : gatewayKey).trim();

  return {
    base,
    key,
    model: modelDefault,
    chatModel,
    reportModel,
    provider: gatewayEnabled && !process.env.QWEN_API_BASE_URL
      ? 'Vercel AI Gateway'
      : 'OpenAI-compatible Qwen endpoint',
    gatewayEnabled,
    configured: Boolean(base && key)
  };
}

function modelFor(kind) {
  const c = config();
  return kind === 'report' ? c.reportModel : c.chatModel;
}

function authHeaders() {
  const c = config();
  const headers = { 'content-type': 'application/json' };
  if (c.key) headers.authorization = 'Bearer ' + c.key;
  if (process.env.QWEN_CF_ACCESS_CLIENT_ID) headers['CF-Access-Client-Id'] = process.env.QWEN_CF_ACCESS_CLIENT_ID;
  if (process.env.QWEN_CF_ACCESS_CLIENT_SECRET) headers['CF-Access-Client-Secret'] = process.env.QWEN_CF_ACCESS_CLIENT_SECRET;
  return headers;
}

async function requestJson(url, options, timeoutMs) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const e = new Error('The Qwen inference endpoint could not be reached.');
    e.code = error?.name === 'TimeoutError' ? 'QWEN_TIMEOUT' : 'QWEN_UNREACHABLE';
    throw e;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const e = new Error('Qwen inference endpoint returned HTTP ' + response.status + '.');
    e.code = 'QWEN_UPSTREAM_ERROR';
    e.status = response.status;
    throw e;
  }
  return data;
}

function notConfiguredError() {
  const e = new Error(
    'AI_GATEWAY_API_KEY is not configured. Create a Vercel AI Gateway key, add it as an encrypted project environment variable, and redeploy. A persistent self-hosted endpoint can instead use QWEN_API_BASE_URL and QWEN_API_KEY.'
  );
  e.code = 'AI_NOT_CONFIGURED';
  return e;
}

async function complete(req, { kind = 'chat', messages, maxTokens = 1200, temperature = 0.2, timeoutMs } = {}) {
  const c = config();
  if (!c.configured) throw notConfiguredError();
  const url = c.base.endsWith('/v1') ? c.base + '/chat/completions' : c.base + '/v1/chat/completions';
  const data = await requestJson(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      model: modelFor(kind),
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: false
    })
  }, timeoutMs || (kind === 'report' ? 54000 : kind === 'normalizer' ? 10000 : 40000));

  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    const e = new Error('The Qwen endpoint returned an empty response.');
    e.code = 'QWEN_EMPTY_RESPONSE';
    throw e;
  }
  return { answer: answer.trim(), model: data?.model || modelFor(kind), usage: data?.usage || null };
}

async function listModels() {
  const c = config();
  if (!c.configured) throw notConfiguredError();
  const url = c.base.endsWith('/v1') ? c.base + '/models' : c.base + '/v1/models';
  return requestJson(url, { method: 'GET', headers: authHeaders() }, 12000);
}

module.exports = { DEFAULT_MODEL, AI_GATEWAY_BASE_URL, AI_GATEWAY_MODEL, config, modelFor, complete, listModels };
