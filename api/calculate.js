'use strict';

const { calculateChartFromBirthInput, ChartInputError } = require('../src/chart-service');

module.exports = function (req, res) {
  if (req.method !== 'POST') {
    if (typeof res.setHeader === 'function') res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'POST required' });
  }

  try {
    const chart = calculateChartFromBirthInput(req.body || {});
    return res.status(200).json({ ok: true, chart });
  } catch (error) {
    if (error instanceof ChartInputError || error?.statusCode === 400) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    console.error('Chart calculation failed', error);
    return res.status(500).json({
      ok: false,
      error: 'Calculation failed. Confirm dependencies and birth details.'
    });
  }
};
