'use strict';

const { createHash } = require('node:crypto');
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

const REQUIRED_CONSUMER_HEADINGS = [
  'Career, Profession and Education',
  'Wealth, Assets and Business',
  'Relationships, Marriage and Family',
  'Learning and Personal Growth',
  'Current Dasha and Period Themes',
  'Practical Takeaways'
];
const MIN_REPORT_WORDS = 1800;
const MIN_SECTION_WORDS = 50;
const MIN_CONSUMER_SECTION_WORDS = 80;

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
      yogasAndDoshas: Array.isArray(chart.yogas) ? chart.yogas : [],
      yogaAssessment: chart.yogaAssessment || { status: 'unavailable', message: 'Assessment status was not supplied.' }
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
    requiredReportStructure: REQUIRED_REPORT_HEADINGS,
    requiredConsumerAnswers: REQUIRED_CONSUMER_HEADINGS
  };
}



/**
 * Stable fingerprint for a server-computed chart used to bind asynchronous
 * report jobs to the birth profile that created them. Excludes calculation
 * wall-clock time and the active Dasha pointer, which can change while the
 * same report job is running.
 */
function fingerprintReportChart(chart) {
  const payload = buildReportPayload(chart);
  payload.calculation.calculationAsOf = null;
  if (payload.vimshottari && typeof payload.vimshottari === 'object') {
    payload.vimshottari.current = null;
    const removeProgress = period => {
      if (!period || typeof period !== 'object') return;
      delete period.progressPercent;
      if (Array.isArray(period.subPeriods)) period.subPeriods.forEach(removeProgress);
    };
    if (Array.isArray(payload.vimshottari.periods)) {
      payload.vimshottari.periods.forEach(removeProgress);
    }
  }
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function validateGeneratedReport(markdown, chart = null) {
  const text = String(markdown || '').trim();
  const lower = text.toLowerCase();
  const words = wordCount(text);
  const lines = text.split(/\r?\n/);
  const headingLines = lines.map((line, index) => ({
    index,
    normalized: line.trim()
      .replace(/^#{1,3}\s*/, '')
      .replace(/^\d+[.)]\s*/, '')
      .replace(/[*_]/g, '')
      .trim()
      .toLowerCase()
  }));
  const headingPositions = REQUIRED_REPORT_HEADINGS.map(heading =>
    headingLines.find(item => item.normalized === heading.toLowerCase())
  );
  const missingHeadings = REQUIRED_REPORT_HEADINGS.filter((_, index) => !headingPositions[index]);
  const integratedIndex = REQUIRED_REPORT_HEADINGS.indexOf('Integrated Interpretation');
  const integratedPosition = headingPositions[integratedIndex];
  const limitationsPosition = headingPositions[REQUIRED_REPORT_HEADINGS.indexOf('Uncertainty, Method and Limitations')];
  const consumerPositions = REQUIRED_CONSUMER_HEADINGS.map(heading => {
    if (!integratedPosition || !limitationsPosition) return null;
    return headingLines.find(item => item.normalized === heading.toLowerCase() &&
      item.index > integratedPosition.index && item.index < limitationsPosition.index) || null;
  });
  const missingConsumerHeadings = REQUIRED_CONSUMER_HEADINGS.filter((_, index) => !consumerPositions[index]);
  const consumerSectionWordCounts = {};
  const shortConsumerSections = [];
  REQUIRED_CONSUMER_HEADINGS.forEach((heading,index) => {
    const current=consumerPositions[index];
    if(!current)return;
    const next=consumerPositions.slice(index+1).find(item=>item&&item.index>current.index) || limitationsPosition;
    const section=lines.slice(current.index+1,next?next.index:lines.length).join('\\n');
    const count=wordCount(section);
    consumerSectionWordCounts[heading]=count;
    if(count<MIN_CONSUMER_SECTION_WORDS)shortConsumerSections.push({heading,wordCount:count});
  });
  const sectionTexts = {};
  const sectionWordCounts = {};
  const shortSections = [];
  const repetitiveSections = [];
  const sectionEvidence = {};
  const missingSectionEvidence = [];

  REQUIRED_REPORT_HEADINGS.forEach((heading, index) => {
    const current = headingPositions[index];
    if (!current) return;
    const next = headingPositions.slice(index + 1).find(Boolean);
    const section = lines.slice(current.index + 1, next ? next.index : lines.length).join('\n');
    sectionTexts[heading] = section;
    const count = wordCount(section);
    sectionWordCounts[heading] = count;
    if (count < MIN_SECTION_WORDS) shortSections.push({ heading, wordCount: count });

    const sentences = section.split(/[.!?]+/).map(value => value.trim().toLowerCase())
      .filter(value => wordCount(value) >= 12);
    const seen = new Set();
    const repeated = sentences.filter(sentence => {
      if (seen.has(sentence)) return true;
      seen.add(sentence);
      return false;
    });
    const lexical = section.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .match(/[a-z0-9]{3,}/g) || [];
    const uniqueRatio = lexical.length ? new Set(lexical).size / lexical.length : 0;
    if (repeated.length || (count >= MIN_SECTION_WORDS && uniqueRatio < 0.28)) {
      repetitiveSections.push({ heading, repeatedSentences: repeated.length, uniqueWordRatio: Number(uniqueRatio.toFixed(3)) });
    }
  });

  const placements = Array.isArray(chart?.positions) ? chart.positions : [];
  const grahaSection = sectionTexts['Graha-by-Graha Analysis'] || '';
  const grahaLower = grahaSection.toLowerCase();
  const missingGrahas = placements
    .filter(item => item?.planet && !grahaLower.includes(String(item.planet).toLowerCase()))
    .map(item => item.planet);
  if (placements.length && missingGrahas.length) {
    sectionEvidence['Graha-by-Graha Analysis'] = { valid: false, missingGrahas };
    missingSectionEvidence.push('Graha-by-Graha Analysis: ' + missingGrahas.join(', '));
  } else if (headingPositions[REQUIRED_REPORT_HEADINGS.indexOf('Graha-by-Graha Analysis')]) {
    sectionEvidence['Graha-by-Graha Analysis'] = { valid: true, grahasCovered: placements.length };
  }

  const panchanga = chart?.birthPanchanga;
  if (panchanga) {
    const panchangaSection = (sectionTexts['Birth Panchanga and Calendar Observables'] || '').toLowerCase();
    const observables = [
      panchanga.tithi?.name, panchanga.nakshatra?.name, panchanga.yoga?.name,
      panchanga.karana, panchanga.vara?.name, panchanga.paksha, panchanga.masa?.name
    ].filter(value => typeof value === 'string' && value.trim());
    const covered = observables.filter(value => panchangaSection.includes(value.toLowerCase()));
    const required = Math.min(2, observables.length);
    if (covered.length < required) {
      sectionEvidence['Birth Panchanga and Calendar Observables'] = { valid: false, covered: covered.length, required };
      missingSectionEvidence.push('Birth Panchanga: only ' + covered.length + ' of ' + required + ' supplied observables cited');
    } else {
      sectionEvidence['Birth Panchanga and Calendar Observables'] = { valid: true, covered: covered.length };
    }
  }

  const vargaSection = (sectionTexts['Divisional Chart Analysis'] || '').toLowerCase();
  const requiredVargas = ['d9', 'd10'].filter(key => chart?.vargas?.[key]);
  const missingVargas = requiredVargas.filter(key => {
    const aliases = key === 'd9' ? ['d9', 'navamsha', 'navamsa'] : ['d10', 'dashamsha', 'dasamsa'];
    return !aliases.some(alias => vargaSection.includes(alias));
  });
  if (missingVargas.length) {
    sectionEvidence['Divisional Chart Analysis'] = { valid: false, missingVargas };
    missingSectionEvidence.push('Divisional Chart Analysis: missing ' + missingVargas.join(', '));
  } else if (requiredVargas.length) {
    sectionEvidence['Divisional Chart Analysis'] = { valid: true, vargasCovered: requiredVargas };
  }

  const dashaSection = (sectionTexts['Vimshottari Dasha Analysis'] || '').toLowerCase();
  const dashaFacts = [
    chart?.dasha?.birthMahadashaLord,
    chart?.dasha?.current?.maha,
    chart?.dasha?.current?.antara,
    chart?.dasha?.current?.pratyantara
  ].filter(Boolean).map(value => String(value).toLowerCase());
  const missingDashaFacts = [...new Set(dashaFacts)].filter(value => !dashaSection.includes(value));
  if (missingDashaFacts.length) {
    sectionEvidence['Vimshottari Dasha Analysis'] = { valid: false, missingLords: missingDashaFacts };
    missingSectionEvidence.push('Vimshottari Dasha Analysis: missing supplied lords ' + missingDashaFacts.join(', '));
  } else if (dashaFacts.length) {
    sectionEvidence['Vimshottari Dasha Analysis'] = { valid: true, lordsCovered: dashaFacts };
  }

  const yogaSection = (sectionTexts['Yoga and Dosha Assessment'] || '').toLowerCase();
  const yogas = Array.isArray(chart?.yogas) ? chart.yogas : [];
  const yogaStatus = chart?.yogaAssessment?.status || 'unavailable';
  const missingYogas = yogas.filter(item => item?.name && !yogaSection.includes(String(item.name).toLowerCase()));
  const explicitNoMatches = /no (?:rule-library )?(?:yoga|dosha|rule-based)|none (?:were|was) returned|no matches (?:were|was) returned|not returned by the calculation/i.test(yogaSection);
  const explicitUnavailable = /withheld|unavailable|could not be completed|not evaluated|not assessed/i.test(yogaSection);
  const yogaStatusExplained = yogaStatus === 'evaluated'
    ? (yogas.length ? missingYogas.length === 0 : explicitNoMatches)
    : explicitUnavailable;
  if (missingYogas.length || !yogaStatusExplained) {
    sectionEvidence['Yoga and Dosha Assessment'] = {
      valid: false,
      status: yogaStatus,
      missingYogas: missingYogas.map(item => item.name),
      explicitNoMatches,
      explicitUnavailable
    };
    missingSectionEvidence.push('Yoga and Dosha Assessment: explain each supplied indicator or accurately state whether the assessment was withheld or unavailable');
  } else {
    sectionEvidence['Yoga and Dosha Assessment'] = { valid: true, status: yogaStatus, indicatorsCovered: yogas.length };
  }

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
    repetitiveSections.length === 0 &&
    missingSectionEvidence.length === 0 &&
    missingConsumerHeadings.length === 0 &&
    shortConsumerSections.length === 0 &&
    evidenceValid;
  return {
    valid,
    wordCount: words,
    minimumWords: MIN_REPORT_WORDS,
    minimumWordsPerSection: MIN_SECTION_WORDS,
    minimumConsumerSectionWords: MIN_CONSUMER_SECTION_WORDS,
    missingHeadings,
    missingConsumerHeadings,
    consumerSectionWordCounts,
    shortConsumerSections,
    sectionWordCounts,
    shortSections,
    repetitiveSections,
    sectionEvidence,
    missingSectionEvidence,
    evidencedPlacements: evidencedPlacements.map(item => item.planet + ' ' + item.sign),
    evidenceCount: evidencedPlacements.length,
    requiredPlacementEvidence
  };
}

module.exports = {
  REQUIRED_REPORT_HEADINGS,
  REQUIRED_CONSUMER_HEADINGS,
  MIN_REPORT_WORDS,
  MIN_SECTION_WORDS,
  MIN_CONSUMER_SECTION_WORDS,
  wordCount,
  validateChartForReport,
  buildReportPayload,
  fingerprintReportChart,
  validateGeneratedReport
};
