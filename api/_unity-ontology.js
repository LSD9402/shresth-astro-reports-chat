'use strict';

const PROTOCOL_VERSION = '2025-03-26';

function settings() {
  return {
    url: String(process.env.UNITY_ONTOLOGY_MCP_URL || '').trim(),
    token: String(process.env.UNITY_ONTOLOGY_MCP_TOKEN || '').trim()
  };
}

function parseBody(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try { return JSON.parse(trimmed); } catch (_) {}
  const events = trimmed.split(/\r?\n/).filter(line => line.startsWith('data:'));
  for (const event of events.reverse()) {
    const payload = event.slice(5).trim();
    if (payload && payload !== '[DONE]') {
      try { return JSON.parse(payload); } catch (_) {}
    }
  }
  return null;
}

async function mcpRequest(url, token, sessionId, id, method, params) {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
    'mcp-protocol-version': PROTOCOL_VERSION
  };
  if (token) headers.authorization = 'Bearer ' + token;
  if (sessionId) headers['mcp-session-id'] = sessionId;

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params === undefined ? {} : { params }) }),
    signal: AbortSignal.timeout(3000)
  });
  const session = response.headers.get('mcp-session-id') || sessionId;
  if (!response.ok) throw new Error('Unity Ontology MCP returned HTTP ' + response.status + '.');
  const text = await response.text();
  return { session, payload: parseBody(text) };
}

async function openSession(url, token) {
  const init = await mcpRequest(url, token, '', 1, 'initialize', {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: 'shresth-astro', version: '0.2.0' }
  });
  if (init.payload?.error) throw new Error('Unity Ontology MCP initialization failed.');
  await mcpRequest(url, token, init.session, undefined, 'notifications/initialized');
  const listed = await mcpRequest(url, token, init.session, 3, 'tools/list', {});
  if (listed.payload?.error) throw new Error('Unity Ontology MCP could not list tools.');
  return { session: listed.session, tools: listed.payload?.result?.tools || [] };
}

async function inspectOntology() {
  const { url, token } = settings();
  if (!url) return { configured: false, ready: false, toolCount: 0 };
  try {
    const state = await openSession(url, token);
    const names = state.tools.map(tool => tool.name);
    return {
      configured: true,
      ready: names.includes('ontology_search'),
      toolCount: names.length,
      tools: names
    };
  } catch (_) {
    return { configured: true, ready: false, toolCount: 0 };
  }
}

function textFromToolResult(result) {
  if (Array.isArray(result?.content)) {
    return result.content
      .filter(item => item && (item.type === 'text' || typeof item.text === 'string'))
      .map(item => String(item.text || ''))
      .join('\n');
  }
  if (result?.structuredContent) return JSON.stringify(result.structuredContent);
  return typeof result === 'string' ? result : JSON.stringify(result || {});
}

async function searchOntology(query) {
  const { url, token } = settings();
  if (!url || !String(query || '').trim()) return null;
  try {
    const state = await openSession(url, token);
    const tool = state.tools.find(item => item.name === 'ontology_search');
    if (!tool) return null;
    const properties = tool.inputSchema?.properties || {};
    const queryKey = Object.keys(properties).find(key => /query|question|search/i.test(key)) || 'query';
    const args = { [queryKey]: String(query).slice(0, 2000) };
    for (const key of Object.keys(properties)) {
      if (/limit|top.?k|max.?results|num.?results/i.test(key) && !Object.prototype.hasOwnProperty.call(args, key)) args[key] = 5;
    }
    const called = await mcpRequest(url, token, state.session, 4, 'tools/call', { name: 'ontology_search', arguments: args });
    if (called.payload?.error || called.payload?.result?.isError) return null;
    const content = textFromToolResult(called.payload?.result);
    return content ? content.slice(0, 12000) : null;
  } catch (error) {
    console.warn('Unity Ontology lookup unavailable:', error?.message || 'MCP error');
    return null;
  }
}

module.exports = { settings, inspectOntology, searchOntology };
