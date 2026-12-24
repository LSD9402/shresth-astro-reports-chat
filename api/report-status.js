'use strict';

const { createHash } = require('node:crypto');
const { getReportJob } = require('./_ai-engine');
const { calculateChartFromBirthInput, ChartInputError } = require('../src/chart-service');
const { buildReportPayload, validateGeneratedReport } = require('../src/report-context');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST required' });

  const jobId = typeof req.body?.jobId === 'string' ? req.body.jobId : '';
  if (!/^[a-f0-9]{48}$/.test(jobId)) {
    return res.status(400).json({ ok: false, code: 'INVALID_JOB_ID', error: 'A valid report job ID is required.' });
  }

  let chart;
  let payloadJson;
  try {
    chart = calculateChartFromBirthInput(req.body?.birth);
    payloadJson = JSON.stringify(buildReportPayload(chart));
  } catch (error) {
    const status = error instanceof ChartInputError || error?.statusCode === 400 ? 400 : 500;
    return res.status(status).json({
      ok: false,
      code: 'INVALID_BIRTH_DETAILS',
      error: status === 400 ? error.message : 'The server could not recalculate the supplied birth details.'
    });
  }

  const chartHash = createHash('sha256').update(payloadJson).digest('hex');
  try {
    const job = await getReportJob(jobId);
    if (job?.metadata?.chartHash !== chartHash) {
      return res.status(403).json({
        ok: false,
        code: 'REPORT_JOB_CHART_MISMATCH',
        error: 'This report job was created for different birth-chart data.'
      });
    }

    if (job.status === 'queued' || job.status === 'running') {
      return res.status(202).json({ ok: true, status: job.status, jobId });
    }
    if (job.status === 'failed') {
      return res.status(502).json({
        ok: false,
        status: 'failed',
        jobId,
        code: job.error?.code || 'QWEN_JOB_FAILED',
        error: job.error?.message || 'The Qwen report job failed inside the Colab runtime.'
      });
    }
    if (job.status !== 'completed' || typeof job.result?.answer !== 'string' || !job.result.answer.trim()) {
      return res.status(502).json({
        ok: false,
        code: 'INVALID_QWEN_JOB_RESULT',
        error: 'The Colab runtime returned an invalid report-job result.'
      });
    }

    const quality = validateGeneratedReport(job.result.answer, chart);
    if (!quality.valid) {
      return res.status(502).json({
        ok: false,
        code: 'INCOMPLETE_REPORT',
        error: 'Qwen returned an incomplete report. No partial or canned report was displayed.',
        quality
      });
    }

    return res.status(200).json({
      ok: true,
      status: 'completed',
      jobId,
      report: job.result.answer,
      engine: 'Google Colab GPU',
      model: job.result.model,
      usage: job.result.usage,
      quality
    });
  } catch (error) {
    console.error('Report job status failure', error?.code || 'QWEN_JOB_STATUS_ERROR');
    const status = error?.code === 'AI_NOT_CONFIGURED' ? 503 : error?.status === 404 ? 410 : error?.status === 429 ? 429 : 502;
    return res.status(status).json({
      ok: false,
      code: error?.code || 'QWEN_JOB_STATUS_ERROR',
      error: error?.status === 404
        ? 'The Colab runtime restarted or the report job expired. Start a new report after reconnecting Qwen.'
        : error?.message || 'The report job status could not be retrieved from Google Colab.'
    });
  }
};

module.exports.config = { maxDuration: 30 };
