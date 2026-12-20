'use strict';

const { config, modelFor, listModels } = require('./_ai-engine');
const { inspectOntology } = require('./_unity-ontology');

module.exports = async function (req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET required' });

  const qwen = config();
  const ontology = await inspectOntology();

  if (!qwen.base) {
    return res.status(503).json({
      ok: false,
      configured: false,
      ready: false,
      code: 'AI_NOT_CONFIGURED',
      message: 'Set QWEN_API_BASE_URL to the secured OpenAI-compatible GPU endpoint.',
      engine: 'Qwen 3.8 27B GGUF',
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
      engine: 'Self-hosted Qwen via OpenAI-compatible API',
      chatModel: modelFor('chat'),
      reportModel: modelFor('report'),
      modelsAvailable: models.length,
      ontology,
      promptNormalization: 'ASD-STE100-inspired two-stage translation is enabled for each new chat prompt.',
      message: 'The GPU endpoint is reachable. Run a chat and report request to verify full generation.'
    });
  } catch (error) {
    return res.status(error?.code === 'QWEN_TIMEOUT' ? 504 : 502).json({
      ok: false,
      configured: true,
      ready: false,
      code: error?.code || 'QWEN_STATUS_ERROR',
      message: error?.message || 'Could not reach the configured Qwen model server.',
      ontology
    });
  }
};
