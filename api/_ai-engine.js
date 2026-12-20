'use strict';

const DEFAULT_MODEL = 'DavidAU/Qwen3.8-27B-TURBO-Fable-Cold-Fusion-735-882-Heretic-Uncensored-NEO-CODER-MAX-MTP-GGUF:Q4_K_M';

function config() {
  const base = String(process.env.QWEN_API_BASE_URL || '').trim().replace(/\/+$/, '');
  return {
    base,
    key: String(process.env.QWEN_API_KEY || '').trim(),
    model: String(process.env.QWEN_MODEL || DEFAULT_MODEL).trim(),
    chatModel: String(process.env.QWEN_CHAT_MODEL || process.env.QWEN_MODEL || DEFAULT_MODEL).trim(),
    reportModel: String(process.env.QWEN_REPORT_MODEL || process.env.QWEN_MODEL || DEFAULT_MODEL).trim()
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

async function complete(req, { kind = 'chat', messages, maxTokens = 1200, temperature = 0.2, timeoutMs } = {}) {
  const c = config();
  if (!c.base) {
    const e = new Error('QWEN_API_BASE_URL is not configured. Start the authorised GPU inference host and set its OpenAI-compatible /v1 URL in Vercel.');
    e.code = 'AI_NOT_CONFIGURED';
    throw e;
  }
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
  if (!c.base) {
    const e = new Error('QWEN_API_BASE_URL is not configured.');
    e.code = 'AI_NOT_CONFIGURED';
    throw e;
  }
  const url = c.base.endsWith('/v1') ? c.base + '/models' : c.base + '/v1/models';
  return requestJson(url, { method: 'GET', headers: authHeaders() }, 12000);
}

module.exports = { DEFAULT_MODEL, config, modelFor, complete, listModels };
