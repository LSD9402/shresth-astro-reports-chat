'use strict';

const REQUIRED_REPORT_HEADINGS = [
  'Executive Summary',
  'Calculation Basis and Chart Overview',
  'Lagna, Houses and House Lords',
  'Graha-by-Graha Analysis',
  'Divisional Chart Analysis',
  'Yoga and Dosha Assessment',
  'Vimshottari Dasha Analysis',
  'Integrated Interpretation',
  'Uncertainty, Method and Limitations'
];

const MIN_REPORT_WORDS = 1100;

function wordCount(value) {
  return String(value || '').trim().split(/\s+/).filter(Boolean).length;
}

function validateChartForReport(chart) {
  if (!chart || !Array.isArray(chart.positions) || !chart.moon || !chart.dasha) {
    return { valid: false, error: 'A calculated chart with planetary positions, Moon data and Vimshottari periods is required.' };
  }
  if (chart.positions.length < 9) {
    return { valid: false, error: 'The chart is missing one or more of the nine required Graha positions.' };
  }
  const names = new Set(chart.positions.map(item => item && item.planet));
  const missing = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']
    .filter(name => !names.has(name));
  if (missing.length) {
    return { valid: false, error: 'The chart is missing positions for: ' + missing.join(', ') + '.' };
  }
  return { valid: true };
}

function buildReportPayload(chart) {
  const validation = validateChartForReport(chart);
  if (!validation.valid) throw new Error(validation.error);

  return {
    reportType: 'Comprehensive Vedic Jyotisha birth-chart analysis',
    profile: chart.profile || {},
    calculation: chart.calculation || {},
    birthChart: {
      ascendant: chart.ascendant || null,
      moon: chart.moon,
      houses: Array.isArray(chart.houses) ? chart.houses : [],
      grahas: chart.positions,
      grahaDrishti: chart.grahaDrishti || null,
      yogasAndDoshas: Array.isArray(chart.yogas) ? chart.yogas : []
    },
    divisionalCharts: chart.vargas || {},
    strengthAndSupportingSystems: {
      ashtakavarga: chart.ashtakavarga || null,
      bhavaChalit: chart.chalit || null,
      specialLagnas: chart.specialLagnas || null,
      arudhaPadas: chart.arudhaPadas || null
    },
    vimshottari: chart.dasha,
    uncertainty: {
      timeWarnings: Array.isArray(chart.timeWarnings) ? chart.timeWarnings : [],
      limitations: Array.isArray(chart.limitations) ? chart.limitations : []
    },
    requiredReportStructure: REQUIRED_REPORT_HEADINGS
  };
}

function validateGeneratedReport(markdown, chart = null) {
  const text = String(markdown || '').trim();
  const words = wordCount(text);
  const missingHeadings = REQUIRED_REPORT_HEADINGS.filter(heading =>
    !text.toLowerCase().includes(heading.toLowerCase())
  );
  const placements = Array.isArray(chart?.positions) ? chart.positions : [];
  const evidencedPlacements = placements.filter(item => {
    if (!item?.planet || !item?.sign) return false;
    const planet = String(item.planet).replace(/[.*+?^{}()|[\]\\]/g, '\\  const valid = words >= MIN_REPORT_WORDS && missingHeadings.length === 0;
  return {
    valid,
    wordCount: words,
    minimumWords: MIN_REPORT_WORDS,
    missingHeadings
  };');
    const sign = String(item.sign).replace(/[.*+?^{}()|[\]\\]/g, '\\  const valid = words >= MIN_REPORT_WORDS && missingHeadings.length === 0;
  return {
    valid,
    wordCount: words,
    minimumWords: MIN_REPORT_WORDS,
    missingHeadings
  };');
    const pattern = new RegExp('(?:\\\\b' + planet + '\\\\b.{0,160}\\\\b' + sign +
      '\\\\b|\\\\b' + sign + '\\\\b.{0,160}\\\\b' + planet + '\\\\b)', 'i');
    return pattern.test(text);
  });
  const requiredPlacementEvidence = placements.length ? Math.min(6, placements.length) : 0;
  const evidenceValid = evidencedPlacements.length >= requiredPlacementEvidence;
  const valid = words >= MIN_REPORT_WORDS && missingHeadings.length === 0 && evidenceValid;
  return {
    valid,
    wordCount: words,
    minimumWords: MIN_REPORT_WORDS,
    missingHeadings,
    evidencedPlacements: evidencedPlacements.map(item => item.planet + ' ' + item.sign),
    evidenceCount: evidencedPlacements.length,
    requiredPlacementEvidence
  };
}

module.exports = {
  REQUIRED_REPORT_HEADINGS,
  MIN_REPORT_WORDS,
  wordCount,
  validateChartForReport,
  buildReportPayload,
  validateGeneratedReport
};
