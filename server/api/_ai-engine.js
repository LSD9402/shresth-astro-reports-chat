'use strict';

const DEFAULT_MODEL = 'shresth-qwen38-27b-q4km';

function config() {
  const base = String(process.env.QWEN_API_BASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.QWEN_API_KEY || '').trim();
  const accessId = String(process.env.QWEN_CF_ACCESS_CLIENT_ID || '').trim();
  const accessSecret = String(process.env.QWEN_CF_ACCESS_CLIENT_SECRET || '').trim();
  const model = String(process.env.QWEN_MODEL || DEFAULT_MODEL).trim();
  const chatModel = String(process.env.QWEN_CHAT_MODEL || model).trim();
  const reportModel = String(process.env.QWEN_REPORT_MODEL || model).trim();

  let endpointValid = false;
  let localLoopback = false;
  try {
    const parsed = new URL(base);
    endpointValid = parsed.protocol === 'https:' ||
      (!process.env.VERCEL && parsed.protocol === 'http:');
    localLoopback = !process.env.VERCEL &&
      parsed.protocol === 'http:' &&
      ['localhost', '127.0.0.1'].includes(parsed.hostname);
  } catch (_) {
    endpointValid = false;
    localLoopback = false;
  }

  const hasBearerKey = Boolean(key);
  const hasCloudflareAccess = Boolean(accessId && accessSecret);
  const previewQuickTunnel = process.env.VERCEL_ENV === 'preview';
  // Preview can use a bearer-protected Cloudflare Quick Tunnel without a custom domain.
  // Production requires the additional Cloudflare Access Service Auth pair.
  const hasAuthentication = hasBearerKey && (!process.env.VERCEL || hasCloudflareAccess || previewQuickTunnel);
  return {
    base,
    key,
    model,
    chatModel,
    reportModel,
    provider: 'Google Colab GPU (AirLLM OpenAI-compatible API)',
    endpointValid,
    localLoopback,
    hasAuthentication,
    hasCloudflareAccess,
    configured: Boolean(base && endpointValid && hasAuthentication)
  };
}

function modelFor(kind) {
  const c = config();
  if (kind === 'report') return c.reportModel;
  return c.chatModel;
}

function authHeaders() {
  const c = config();
  const headers = { 'content-type': 'application/json' };
  if (c.key) headers.authorization = 'Bearer ' + c.key;
  if (process.env.QWEN_CF_ACCESS_CLIENT_ID) {
    headers['CF-Access-Client-Id'] = process.env.QWEN_CF_ACCESS_CLIENT_ID;
  }
  if (process.env.QWEN_CF_ACCESS_CLIENT_SECRET) {
    headers['CF-Access-Client-Secret'] = process.env.QWEN_CF_ACCESS_CLIENT_SECRET;
  }
  return headers;
}

async function requestJson(url, options, timeoutMs) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const e = new Error('The Google Colab Qwen inference endpoint could not be reached.');
    e.code = error?.name === 'TimeoutError' ? 'QWEN_TIMEOUT' : 'QWEN_UNREACHABLE';
    throw e;
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const e = new Error('The local Qwen endpoint returned HTTP ' + response.status + '.');
    e.code = 'QWEN_UPSTREAM_ERROR';
    e.status = response.status;
    throw e;
  }
  return data;
}

function notConfiguredError() {
  const e = new Error(
    'The Google Colab Qwen endpoint is not configured. Set QWEN_API_BASE_URL and QWEN_API_KEY. Preview supports bearer-protected Quick Tunnels; Production also requires QWEN_CF_ACCESS_CLIENT_ID and QWEN_CF_ACCESS_CLIENT_SECRET.'
  );
  e.code = 'AI_NOT_CONFIGURED';
  return e;
}

async function complete(req, { kind = 'chat', messages, maxTokens = 1200, temperature = 0.2, topP = 0.95, topK = 20, timeoutMs } = {}) {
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
      top_p: topP,
      top_k: topK,
      max_tokens: maxTokens,
      stream: false
    })
  }, timeoutMs || (kind === 'report' ? 54000 : kind === 'normalizer' ? 10000 : 40000));

  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    const e = new Error('The local Qwen endpoint returned an empty response.');
    e.code = 'QWEN_EMPTY_RESPONSE';
    throw e;
  }
  return { answer: answer.trim(), model: data?.model || modelFor(kind), usage: data?.usage || null };
}



async function createReportJob({ messages, maxTokens = 6500, temperature = 1.0, topP = 0.95, topK = 20, metadata } = {}) {
  const c = config();
  if (!c.configured) throw notConfiguredError();
  const url = c.base.endsWith('/v1') ? c.base + '/jobs' : c.base + '/v1/jobs';
  return requestJson(url, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      model: c.reportModel,
      messages,
      max_tokens: maxTokens,
      temperature,
      top_p: topP,
      top_k: topK,
      stream: false,
      metadata
    })
  }, 15000);
}

async function getReportJob(jobId) {
  const c = config();
  if (!c.configured) throw notConfiguredError();
  if (typeof jobId !== 'string' || !/^[a-f0-9]{48}$/.test(jobId)) {
    const e = new Error('The report job ID is invalid.');
    e.code = 'QWEN_INVALID_JOB_ID';
    throw e;
  }
  const url = c.base.endsWith('/v1')
    ? c.base + '/jobs/' + jobId
    : c.base + '/v1/jobs/' + jobId;
  return requestJson(url, { method: 'GET', headers: authHeaders() }, 12000);
}

async function listModels() {
  const c = config();
  if (!c.configured) throw notConfiguredError();
  const url = c.base.endsWith('/v1') ? c.base + '/models' : c.base + '/v1/models';
  return requestJson(url, { method: 'GET', headers: authHeaders() }, 12000);
}

module.exports = { DEFAULT_MODEL, config, modelFor, authHeaders, complete, createReportJob, getReportJob, listModels };
