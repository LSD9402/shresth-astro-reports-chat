'use strict';

const { buildInterpretationEvidence } = require('./interpretation-engine');

const REQUIRED_REPORT_HEADINGS = [
  'Executive Summary',
  'Calculation Basis and Chart Overview',
  'Birth Panchanga and Calendar Observables',
  'Lagna, Houses and House Lords',
  'Graha-by-Graha Analysis',
  'Divisional Chart Analysis',
  'Yoga and Dosha Assessment',
  'Vimshottari Dasha Analysis',
  'Integrated Interpretation',
  'Uncertainty, Method and Limitations'
];

const MIN_REPORT_WORDS = 1500;
const MIN_SECTION_WORDS = 50;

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
      birthPanchanga: chart.birthPanchanga || null,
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
    interpretationEvidence: buildInterpretationEvidence(chart),
    uncertainty: {
      timeWarnings: Array.isArray(chart.timeWarnings) ? chart.timeWarnings : [],
      limitations: Array.isArray(chart.limitations) ? chart.limitations : []
    },
    requiredReportStructure: REQUIRED_REPORT_HEADINGS
  };
}

function validateGeneratedReport(markdown, chart = null) {
  const text = String(markdown || '').trim();
  const lower = text.toLowerCase();
  const words = wordCount(text);
  const lines = text.split(/\\r?\\n/);
  const headingLines = lines.map((line, index) => ({
    index,
    normalized: line.trim()
      .replace(/^#{1,3}\\s*/, '')
      .replace(/^\\d+[.)]\\s*/, '')
      .replace(/[*_]/g, '')
      .trim()
      .toLowerCase()
  }));
  const headingPositions = REQUIRED_REPORT_HEADINGS.map(heading =>
    headingLines.find(item => item.normalized === heading.toLowerCase())
  );
  const missingHeadings = REQUIRED_REPORT_HEADINGS.filter((_, index) => !headingPositions[index]);
  const sectionWordCounts = {};
  const shortSections = [];
  REQUIRED_REPORT_HEADINGS.forEach((heading, index) => {
    const current = headingPositions[index];
    if (!current) return;
    const next = headingPositions.slice(index + 1).find(Boolean);
    const sectionText = lines.slice(current.index + 1, next ? next.index : lines.length).join(' ');
    const count = wordCount(sectionText);
    sectionWordCounts[heading] = count;
    if (count < MIN_SECTION_WORDS) shortSections.push({ heading, wordCount: count });
  });

  const placements = Array.isArray(chart?.positions) ? chart.positions : [];
  const evidencedPlacements = placements.filter(item => {
    if (!item?.planet || !item?.sign) return false;
    const planet = String(item.planet).toLowerCase();
    const sign = String(item.sign).toLowerCase();
    let from = 0;
    while (from < lower.length) {
      const index = lower.indexOf(planet, from);
      if (index < 0) return false;
      const start = Math.max(0, index - 150);
      const end = Math.min(lower.length, index + planet.length + 150);
      if (lower.slice(start, end).includes(sign)) return true;
      from = index + planet.length;
    }
    return false;
  });
  const requiredPlacementEvidence = placements.length ? Math.min(6, placements.length) : 0;
  const evidenceValid = evidencedPlacements.length >= requiredPlacementEvidence;
  const valid = words >= MIN_REPORT_WORDS &&
    missingHeadings.length === 0 &&
    shortSections.length === 0 &&
    evidenceValid;
  return {
    valid,
    wordCount: words,
    minimumWords: MIN_REPORT_WORDS,
    minimumWordsPerSection: MIN_SECTION_WORDS,
    missingHeadings,
    sectionWordCounts,
    shortSections,
    evidencedPlacements: evidencedPlacements.map(item => item.planet + ' ' + item.sign),
    evidenceCount: evidencedPlacements.length,
    requiredPlacementEvidence
  };
}

module.exports = {
  REQUIRED_REPORT_HEADINGS,
  MIN_REPORT_WORDS,
  MIN_SECTION_WORDS,
  wordCount,
  validateChartForReport,
  buildReportPayload,
  validateGeneratedReport
};
