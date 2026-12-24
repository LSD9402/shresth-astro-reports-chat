'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateChartFromBirthInput } = require('../src/chart-service');
const { generateReportPdf, pdfSafeText } = require('../src/pdf-report');
const reportPdf = require('../server/api/report-pdf');

const TEST_BIRTH = {
  name: 'PDF Test Profile',
  birthDate: '2000-01-01',
  birthTime: '12:00',
  timeAccuracy: 'exact',
  place: 'New Delhi, India',
  latitude: 28.6139,
  longitude: 77.209,
  utcOffsetMinutes: 0,
  timeZone: 'Asia/Kolkata'
};

async function invoke(handler, method, body) {
  const result = { statusCode: 200, body: null, headers: {} };
  const res = {
    status(code) { result.statusCode = code; return this; },
    json(value) { result.body = value; return this; },
    send(value) { result.body = value; return this; },
    setHeader(name, value) { result.headers[name] = value; return this; }
  };
  await handler({ method, body }, res);
  return result;
}

test('PDF text normalizer converts common Jyotisha diacritics into readable ASCII', () => {
  assert.equal(pdfSafeText('Vimśottarī Daśā and Navāṃśa'), 'Vimshottari Dasha and Navamsha');
});

test('server PDF renderer produces a multi-page PDF from a server-computed chart and report', async () => {
  const chart = calculateChartFromBirthInput(TEST_BIRTH, { asOf: new Date('2026-12-24T00:00:00.000Z') });
  const longReport = [
    '## Executive Summary',
    ...Array.from({ length: 16 }, (_, index) =>
      'This paragraph ' + index + ' describes a chart-grounded symbolic interpretation with distinct evidence, careful limitations, and a clear explanation of the supplied planetary placement.'
    ),
    '## Calculation Basis and Chart Overview',
    'The calculation method uses the supplied birth data and the Lahiri sidereal framework.'
  ].join('\n\n');
  const pdf = await generateReportPdf({ chart, report: longReport });
  assert.ok(Buffer.isBuffer(pdf));
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.length > 4000, 'PDF output should contain multiple formatted sections');
  assert.match(pdf.toString('latin1').slice(-40), /%%EOF/);
});

test('POST /api/report-pdf rejects an incomplete report instead of exporting it', async () => {
  const result = await invoke(reportPdf, 'POST', {
    birth: TEST_BIRTH,
    report: '## Executive Summary\nThis is too short to be a complete chart-grounded report.'
  });
  assert.equal(result.statusCode, 422);
  assert.equal(result.body.code, 'REPORT_FAILED_VALIDATION');
});

test('POST /api/report-pdf requires original birth details and report text', async () => {
  const result = await invoke(reportPdf, 'POST', { report: 'A report' });
  assert.equal(result.statusCode, 400);
  assert.equal(result.body.code, 'BIRTH_AND_REPORT_REQUIRED');
});

test('GET /api/report-pdf is not allowed', async () => {
  const result = await invoke(reportPdf, 'GET', {});
  assert.equal(result.statusCode, 405);
});
