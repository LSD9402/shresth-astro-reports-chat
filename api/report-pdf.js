'use strict';

const { calculateChartFromBirthInput, ChartInputError } = require('../src/chart-service');
const { validateGeneratedReport } = require('../src/report-context');
const { generateReportPdf } = require('../src/pdf-report');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST required' });

  const report = typeof req.body?.report === 'string' ? req.body.report.trim() : '';
  if (!req.body?.birth || !report) {
    return res.status(400).json({
      ok: false,
      code: 'BIRTH_AND_REPORT_REQUIRED',
      error: 'Original birth details and a completed report are required.'
    });
  }
  if (Buffer.byteLength(report, 'utf8') > 120000) {
    return res.status(413).json({
      ok: false,
      code: 'REPORT_TOO_LARGE',
      error: 'The report exceeds the PDF export limit.'
    });
  }

  let chart;
  try {
    chart = calculateChartFromBirthInput(req.body.birth);
  } catch (error) {
    const status = error instanceof ChartInputError || error?.statusCode === 400 ? 400 : 500;
    return res.status(status).json({
      ok: false,
      code: 'INVALID_BIRTH_DETAILS',
      error: status === 400 ? error.message : 'The server could not recalculate the supplied birth details.'
    });
  }

  const quality = validateGeneratedReport(report, chart);
  if (!quality.valid) {
    return res.status(422).json({
      ok: false,
      code: 'REPORT_FAILED_VALIDATION',
      error: 'The report does not pass the required chart-evidence and completeness checks. No PDF was generated.',
      quality
    });
  }

  try {
    const pdf = await generateReportPdf({ chart, report });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="shresth-astro-report.pdf"');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', String(pdf.length));
    return res.status(200).send(pdf);
  } catch (error) {
    console.error('PDF generation failed', error?.name || 'PDF_ERROR');
    return res.status(500).json({
      ok: false,
      code: 'PDF_GENERATION_FAILED',
      error: 'The report passed validation, but PDF generation failed. Retry after checking the export service.'
    });
  }
};

module.exports.config = { maxDuration: 30 };
