'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  REQUIRED_REPORT_HEADINGS,
  REQUIRED_CONSUMER_HEADINGS,
  MIN_REPORT_WORDS,
  buildReportPayload,
  validateChartForReport,
  validateGeneratedReport
} = require('../src/report-context');

function validChart() {
  return {
    profile: { name: 'Test', birthDate: '2000-01-01' },
    calculation: { ayanamsa: 'Lahiri' },
    ascendant: { sign: 'Mesha' },
    moon: { sign: 'Karka', nakshatra: 'Pushya' },
    positions: ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu']
      .map(planet => ({ planet, sign: 'Mesha' })),
    houses: [{ number: 1, sign: 'Mesha', lord: 'Mars', planets: ['Sun'] }],
    birthPanchanga: { tithi: { name: 'Shukla Pratipada' }, nakshatra: { name: 'Ashwini' }, provisional: false },
    vargas: { d9: { key: 'd9', name: 'D9 Navamsha', planets: { Sun: { sign: 'Simha' } } } },
    dasha: { system: 'Vimshottari', periods: [] },
    yogas: [],
    yogaAssessment: { status: 'evaluated', message: 'No rule-library matches were returned.' },
    limitations: []
  };
}

test('report context rejects incomplete charts before calling a model', () => {
  assert.equal(validateChartForReport({}).valid, false);
  assert.throws(() => buildReportPayload({}), /calculated chart/i);
  const chart = validChart();
  chart.positions = chart.positions.slice(0, 8);
  assert.match(validateChartForReport(chart).error, /nine required/i);
});

test('report context passes divisional, house and timing evidence to the report generator', () => {
  const payload = buildReportPayload(validChart());
  assert.equal(payload.reportType, 'Comprehensive Vedic Jyotisha birth-chart analysis');
  assert.equal(payload.birthChart.houses[0].lord, 'Mars');
  assert.equal(payload.birthChart.birthPanchanga.tithi.name, 'Shukla Pratipada');
  assert.equal(payload.interpretationEvidence.houseLordship[0].signLord,'Mars');
  assert.ok(payload.interpretationEvidence.grahaEvidence.find(item=>item.planet==='Sun'));
  assert.match(payload.interpretationEvidence.interpretationBoundary,/not a prediction/i);
  assert.ok(payload.divisionalCharts.d9);
  assert.equal(payload.vimshottari.system, 'Vimshottari');
  assert.equal(payload.requiredReportStructure.length, REQUIRED_REPORT_HEADINGS.length);
});

test('report quality gate rejects short reports and missing analytical sections', () => {
  const tooShort = validateGeneratedReport('## Executive Summary\nA short report.');
  assert.equal(tooShort.valid, false);
  assert.ok(tooShort.wordCount < MIN_REPORT_WORDS);
  assert.ok(tooShort.missingHeadings.length > 0);
});

test('report quality gate rejects empty or token sections even when total length passes', () => {
  const chart=validChart();
  const longBody='Detailed chart interpretation supported by the supplied placements, houses, lords and timing evidence. '.repeat(160);
  const markdown=REQUIRED_REPORT_HEADINGS.map((heading,index)=>
    '## '+heading+'\n\n'+(index===4?'Brief.':longBody)
  ).join('\n\n');
  const quality=validateGeneratedReport(markdown,chart);
  assert.equal(quality.wordCount>=MIN_REPORT_WORDS,true);
  assert.equal(quality.valid,false);
  assert.ok(quality.shortSections.some(item=>item.heading===REQUIRED_REPORT_HEADINGS[4]));
});

test('report quality gate rejects long generic content without chart evidence', () => {
  const body = 'Chart-specific analysis with general traditional symbolism, context and interpretation. '.repeat(140);
  const markdown = REQUIRED_REPORT_HEADINGS.map(heading => '## ' + heading + '\n\n' + body).join('\n\n');
  const quality = validateGeneratedReport(markdown, validChart());
  assert.equal(quality.valid, false);
  assert.equal(quality.evidenceCount, 0);
});

test('report quality gate accepts a complete report with section-specific chart evidence', () => {
  const chart = validChart();
  const evidence = chart.positions.map(item => item.planet + ' is placed in ' + item.sign + '.').join(' ');
  const markdown = REQUIRED_REPORT_HEADINGS.map((heading, index) => {
    const sectionFacts = [
      evidence,
      'The calculation basis uses Lahiri sidereal positions and whole-sign houses.',
      'Birth Panchanga records Shukla Pratipada and Ashwini as supplied observables.',
      'The Lagna and house lord analysis traces Mars to the supplied placement.',
      evidence,
      'D9 Navamsha places Sun in Simha; the divisional chart is read within its traditional scope.',
      'No rule-library yoga or dosha matches were returned for this test chart.',
      'The supplied Vimshottari timeline is discussed without inventing period dates.',
      evidence,
      'Uncertainty and limitations are stated; symbolic interpretation is not a guaranteed prediction.'
    ][index];
    const uniqueTerms = Array.from({length:180}, (_, term) => 'section' + index + 'concept' + term).join(' ');
    const consumerAnswers=heading==='Integrated Interpretation'
      ? '\n\n'+REQUIRED_CONSUMER_HEADINGS.map((consumer,consumerIndex)=>
        '### '+consumer+'\n\n'+evidence+' '+Array.from({length:95},(_,term)=>'consumer'+consumerIndex+'topic'+term).join(' ')+'.'
      ).join('\n\n')
      : '';
    return '## ' + heading + '\n\n' + sectionFacts + ' ' + uniqueTerms + consumerAnswers + '.';
  }).join('\n\n');
  const quality = validateGeneratedReport(markdown, chart);
  assert.equal(quality.valid, true, JSON.stringify(quality));
  assert.ok(quality.wordCount >= MIN_REPORT_WORDS);
  assert.ok(quality.evidenceCount >= 6);
  assert.deepEqual(quality.missingHeadings, []);
});

test('report quality gate rejects reports that omit chart-specific evidence by section', () => {
  const chart = validChart();
  const evidence = chart.positions.map(item => item.planet + ' is placed in ' + item.sign + '.').join(' ');
  const sections = REQUIRED_REPORT_HEADINGS.map((heading, index) => {
    const facts = index === 4 ? 'The planets are described in general terms without naming all supplied Grahas.' : evidence;
    return '## ' + heading + '\n\n' + facts + ' ' +
      Array.from({length:180}, (_, term) => 'section' + index + 'concept' + term).join(' ') + '.';
  });
  const quality = validateGeneratedReport(sections.join('\n\n'), chart);
  assert.equal(quality.valid, false);
  assert.ok(quality.missingSectionEvidence.some(item => item.includes('Graha-by-Graha Analysis')));
});



test('report quality gate rejects a long report without personal life-area answers', () => {
  const chart=validChart();
  const evidence=chart.positions.map(item=>item.planet+' is placed in '+item.sign+'.').join(' ');
  const body='specific chart reading evidence and interpretation '.repeat(190);
  const markdown=REQUIRED_REPORT_HEADINGS.map(heading=>'## '+heading+'\\n\\n'+evidence+' '+body).join('\\n\\n');
  const quality=validateGeneratedReport(markdown,chart);
  assert.equal(quality.valid,false);
  assert.equal(quality.missingConsumerHeadings.length,REQUIRED_CONSUMER_HEADINGS.length);
});

test('report chart fingerprint ignores calculation wall-clock time but changes for a different birth chart', () => {
  const { calculateChartFromBirthInput } = require('../src/chart-service');
  const { fingerprintReportChart } = require('../src/report-context');
  const birth = {
    name: 'Fingerprint fixture',
    birthDate: '2000-01-01',
    birthTime: '12:00',
    timeAccuracy: 'exact',
    place: 'New Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    timeZone: 'Asia/Kolkata'
  };
  const first = calculateChartFromBirthInput(birth, { asOf: new Date('2026-01-01T00:00:00.000Z') });
  const later = calculateChartFromBirthInput(birth, { asOf: new Date('2026-12-24T00:00:00.000Z') });
  const differentBirth = calculateChartFromBirthInput({ ...birth, birthTime: '12:01' }, { asOf: new Date('2026-12-24T00:00:00.000Z') });
  assert.equal(fingerprintReportChart(first), fingerprintReportChart(later));
  assert.notEqual(fingerprintReportChart(first), fingerprintReportChart(differentBirth));
});
