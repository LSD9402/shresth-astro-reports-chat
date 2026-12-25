'use strict';
const { config } = require('./_ai-engine');
module.exports = function (req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET required' });
  const ai = config();
  return res.status(200).json({
    ok: true,
    service: 'Shresth Astro Reports & Chat',
    runtime: process.version,
    checks: { staticFrontend: 'served', apiFunctions: 'active' },
    configuration: {
      deepseekEndpointConfigured: Boolean(ai.configured),
      aiProvider: ai.provider,
      model: ai.model,
      unityOntologyConfigured: Boolean(process.env.UNITY_ONTOLOGY_MCP_URL),
      promptNormalizer: 'ASD-STE100-inspired'
    }
  });
};
