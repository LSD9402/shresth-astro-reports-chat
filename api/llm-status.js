'use strict';

const { config, modelFor, listModels } = require('./_ai-engine');
const { inspectOntology } = require('./_unity-ontology');

module.exports = async function (req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET required' });

  const ai = config();
  const ontology = await inspectOntology();

  if (!ai.configured) {
    return res.status(503).json({
      ok: false,
      configured: false,
      ready: false,
      code: 'AI_NOT_CONFIGURED',
      message: 'Add AI_GATEWAY_API_KEY as an encrypted Vercel project environment variable, or configure QWEN_API_BASE_URL and QWEN_API_KEY for a self-hosted GPU endpoint.',
      engine: 'Qwen 3.8 27B',
      provider: ai.provider,
      ontology
    });
  }

  try {
    const data = await listModels();
    const models = Array.isArray(data?.data) ? data.data : [];
    return res.status(200).json({
      ok: true,
      configured: true,
      ready: true,
      engine: 'Qwen 3.8 27B via ' + ai.provider,
      provider: ai.provider,
      chatModel: modelFor('chat'),
      reportModel: modelFor('report'),
      modelsAvailable: models.length,
      ontology,
      promptNormalization: 'ASD-STE100-inspired two-stage translation is enabled for each new chat prompt.',
      message: 'The model endpoint is reachable. A real chat and report request are still required to verify generation.'
    });
  } catch (error) {
    return res.status(error?.code === 'QWEN_TIMEOUT' ? 504 : 502).json({
      ok: false,
      configured: true,
      ready: false,
      code: error?.code || 'QWEN_STATUS_ERROR',
      message: error?.message || 'Could not reach the configured Qwen model server.',
      provider: ai.provider,
      ontology
    });
  }
};
