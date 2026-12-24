'use strict';

const base = String(process.env.QWEN_API_BASE_URL || '').trim().replace(/\/+$/, '');
const token = String(process.env.QWEN_API_KEY || '').trim();
const accessId = String(process.env.QWEN_CF_ACCESS_CLIENT_ID || '').trim();
const accessSecret = String(process.env.QWEN_CF_ACCESS_CLIENT_SECRET || '').trim();
const defaultModel = String(process.env.QWEN_MODEL || 'shresth-qwen38-27b-q4km').trim();
const chatModel = String(process.env.QWEN_CHAT_MODEL || defaultModel).trim();
const reportModel = String(process.env.QWEN_REPORT_MODEL || defaultModel).trim();

function endpoint(path) {
  if (!base) throw new Error('Set QWEN_API_BASE_URL to the local OpenAI-compatible /v1 endpoint.');
  return (base.endsWith('/v1') ? base : base + '/v1') + path;
}

function headers() {
  const value = { 'content-type': 'application/json' };
  if (token) value.authorization = 'Bearer ' + token;
  if (accessId && accessSecret) {
    value['CF-Access-Client-Id'] = accessId;
    value['CF-Access-Client-Secret'] = accessSecret;
  }
  return value;
}

async function request(path, options = {}, timeoutMs = 120000) {
  let response;
  try {
    response = await fetch(endpoint(path), {
      ...options,
      headers: { ...headers(), ...(options.headers || {}) },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    throw new Error('GPU endpoint request failed: ' + (error?.message || 'network error'));
  }
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; }
  catch (_) { throw new Error('GPU endpoint returned non-JSON output at ' + path); }
  if (!response.ok) {
    const detail = data?.error?.message || data?.error || data?.message || ('HTTP ' + response.status);
    throw new Error('GPU endpoint ' + path + ' failed: ' + String(detail).slice(0, 500));
  }
  return data;
}

async function completion(model, messages, maxTokens, timeoutMs = 180000) {
  const started = Date.now();
  const data = await request('/chat/completions', {
    method: 'POST',
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.1,
      max_tokens: maxTokens,
      stream: false
    })
  }, timeoutMs);
  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    throw new Error('Model ' + model + ' returned an empty chat-completions response.');
  }
  return {
    answer: answer.trim(),
    model: data.model || model,
    elapsedMs: Date.now() - started,
    usage: data.usage || null
  };
}

async function main() {
  if (!base) throw new Error('QWEN_API_BASE_URL is required.');
  if (!token && !(accessId && accessSecret) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\\d+)?(\/|$)/i.test(base)) {
    throw new Error('For a non-loopback endpoint, set QWEN_API_KEY or both Cloudflare Access service-token variables.');
  }

  console.log('Checking local NVIDIA GPU OpenAI-compatible endpoint…');
  const started = Date.now();
  const modelResponse = await request('/models', { method: 'GET' });
  const models = Array.isArray(modelResponse.data) ? modelResponse.data : [];
  const ids = models.map(item => item && item.id).filter(Boolean);
  if (!ids.includes(chatModel) || !ids.includes(reportModel)) {
    throw new Error(
      'Configured model alias not found. Missing: ' +
      [chatModel, reportModel].filter((id, index, all) => !ids.includes(id) && all.indexOf(id) === index).join(', ') +
      '. Available model IDs: ' + (ids.join(', ') || '(none)')
    );
  }
  console.log('PASS /v1/models (' + ids.length + ' model(s), ' + (Date.now() - started) + ' ms)');
  console.log('Chat model: ' + chatModel);
  console.log('Report model: ' + reportModel);

  const chat = await completion(chatModel, [
    { role: 'system', content: 'Return exactly the token QWEN_CHAT_READY. Do not add any other text.' },
    { role: 'user', content: 'Confirm that chat generation is available.' }
  ], 32);
  console.log('PASS chat completion (' + chat.elapsedMs + ' ms, ' + chat.answer.length + ' chars)');

  const chartFixture = {
    calculation: { zodiac: 'Sidereal', ayanamsa: 'Lahiri (Chitrapaksha)', houseSystem: 'Whole-sign' },
    ascendant: { sign: 'Karka', degreeFormatted: '10° 00\' 00"' },
    moon: { sign: 'Mesha', nakshatra: 'Ashwini', pada: 2, nakshatraLord: 'Ketu' },
    positions: [
      { planet: 'Sun', sign: 'Meena', degreeFormatted: '12° 00\' 00"', house: 9, navamsaSign: 'Vrishabha' },
      { planet: 'Moon', sign: 'Mesha', degreeFormatted: '5° 00\' 00"', house: 10, navamsaSign: 'Simha' }
    ],
    dasha: { system: 'Vimshottari', birthMahadashaLord: 'Ketu', balanceAtBirthYears: 5.2, current: null, periods: [] },
    yogas: [],
    timeWarnings: [],
    limitations: ['Smoke-test fixture only.']
  };
  const report = await completion(reportModel, [
    { role: 'system', content: 'Write a short chart report using only the supplied JSON. State that Moon is in Mesha and Ashwini Nakshatra. Do not invent additional placements.' },
    { role: 'user', content: 'AUTHORITATIVE CHART JSON: ' + JSON.stringify(chartFixture) }
  ], 280, 240000);
  console.log('PASS report completion (' + report.elapsedMs + ' ms, ' + report.answer.length + ' chars)');
  console.log('PASS local Qwen API smoke test. No credentials were printed.');
}

main().catch(error => {
  console.error('FAIL local Qwen API smoke test:', error.message);
  process.exitCode = 1;
});
