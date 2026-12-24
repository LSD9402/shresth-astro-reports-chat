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
      message: 'Connect the Google Colab Qwen model server using QWEN_API_BASE_URL and either QWEN_API_KEY or a Cloudflare Access service token. Vercel-hosted APIs require an HTTPS endpoint.',
      engine: 'Qwen 3.8 27B on Google Colab',
      provider: ai.provider,
      endpointValid: ai.endpointValid,
      authenticationConfigured: ai.hasAuthentication,
      ontology
    });
  }

  try {
    const data = await listModels();
    const models = Array.isArray(data?.data) ? data.data : [];
    const available = new Set(models.map(model => model && model.id).filter(id => typeof id === 'string'));
    const chatModel = modelFor('chat');
    const reportModel = modelFor('report');
    const missingModels = [...new Set([chatModel, reportModel])].filter(id => !available.has(id));
    if (missingModels.length) {
      return res.status(503).json({
        ok: false,
        configured: true,
        ready: false,
        code: 'QWEN_MODEL_NOT_FOUND',
        engine: 'Qwen 3.8 27B on Google Colab GPU',
        provider: ai.provider,
        chatModel,
        reportModel,
        modelsAvailable: models.length,
        missingModels,
        availableModels: [...available],
        ontology,
        message: 'The GPU endpoint is reachable, but the configured chat/report model alias is not listed by /v1/models. Set QWEN_MODEL or the chat/report aliases to an exact returned model ID.'
      });
    }
    return res.status(200).json({
      ok: true,
      configured: true,
      ready: true,
      engine: 'Qwen 3.8 27B on Google Colab GPU',
      provider: ai.provider,
      chatModel,
      reportModel,
      modelsAvailable: models.length,
      ontology,
      promptNormalization: 'Optional best-effort prompt normalisation is enabled for chat.',
      message: 'The Colab GPU endpoint and configured model aliases are reachable. A real chat and report request are still required to verify generation.'
    });
  } catch (error) {
    return res.status(error?.code === 'QWEN_TIMEOUT' ? 504 : 502).json({
      ok: false,
      configured: true,
      ready: false,
      code: error?.code || 'QWEN_STATUS_ERROR',
      message: error?.message || 'Could not reach the Google Colab Qwen model server.',
      ontology
    });
  }
};
