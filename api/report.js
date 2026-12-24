'use strict';

const { complete, config } = require('./_ai-engine');
const { searchOntology } = require('./_unity-ontology');
const { calculateChartFromBirthInput, ChartInputError } = require('../src/chart-service');
const {
  REQUIRED_REPORT_HEADINGS,
  buildReportPayload,
  validateGeneratedReport
} = require('../src/report-context');

const SYSTEM_PROMPT = [
  'You are the senior Jyotisha research writer for Shresth Astro. Produce a substantial, individualised, technically literate Vedic chart report, not a generic horoscope, sales page or short summary.',
  'The JSON payload is the sole authority for all chart-specific facts. Never recalculate, alter, round into a different sign, infer missing placements, invent aspects, invent yogas, invent divisional chart data, or change dasha dates.',
  'Use interpretationEvidence as a deterministic index of supplied facts: house lord placements, graha significations, house themes, sign attributes, aspects and varga positions. These labels are traditional reference meanings, not independent chart calculations, scores, predictions or proof of an event. Verify every cited fact against birthChart and divisionalCharts in the same payload.',
  'Use traditional Jyotisha as a symbolic interpretive system. Separate classical interpretive conventions from empirically established facts. Do not present astrology as scientific certainty or guarantee future events.',
  'Write at least 1,800 words when the available data supports it. Use all ten required headings exactly as supplied, each on its own Markdown H2 line (## Heading). Every section must contain at least 50 substantive words; do not leave a heading empty or fill it with generic boilerplate. Under each heading use multiple substantive paragraphs, tables where they improve clarity, and explicit evidence from this chart.',
  'For birth Panchanga, interpret Tithi, Nakshatra, Yoga, Karana, Vara, Paksha, Masa and sunrise/sunset only when those values are supplied. Respect the sunrise-anchored civil-day basis and the provisional flag. Do not substitute the instant Moon Nakshatra for the sunrise Panchanga Nakshatra.',
  'For Lagna and house analysis, state each house sign, its lord, planets occupying it, and relevant aspects when those fields are available. Trace the house lord to its actual sign and house. Do not make generic statements that could fit any chart.',
  'For every Graha, interpret the supplied sign, exact degree, house, dignity, retrograde/combust state, Nakshatra and Pada, Navamsha sign, and other supplied varga placements where relevant. If a factor is absent, say it was not supplied.',
  'For divisional charts, prioritise D9 and D10, then discuss other supplied vargas only within their traditional scope. Do not make deterministic claims about marriage, children, illness, lifespan, death, wealth or career outcomes.',
  'For Yoga and Dosha assessment, first inspect birthChart.yogaAssessment.status. If it is evaluated, explain every supplied indicator and its missing conditions/cancellations; if there are no matches, state that the library returned no matches without claiming none exist. If it is withheld or unavailable, explicitly say so and never describe the empty list as a negative finding. Distinguish a library rule match from a confirmed classical Yoga. Never invent a cancellation or claim a complete assessment when the data says the check is partial.',
  'For Vimshottari, explain the birth balance, the current Mahadasha/Antardasha/Pratyantardasha when available, and the supplied timeline. Do not invent dates or promise events.',
  'Integrate chart factors rather than repeating the same planet definitions. Identify supporting and conflicting indications, state the evidence for each, and explain uncertainty where chart factors do not converge.',
  'Do not prescribe gemstones, rituals, paid remedies, or purchases. No medical, legal or investment advice. No fear-based, fatalistic, or coercive language.',
  'If birth time is unknown or approximate, prominently qualify all time-sensitive analysis. Treat D30 and D60 cautiously when precision is uncertain.',
  'Do not mention that you are an AI, do not refer to a prototype, and do not add marketing copy.'
].join(' ');

module.exports = async function (req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'POST required' });

  let chart;
  try {
    chart = calculateChartFromBirthInput(req.body?.birth);
  } catch (error) {
    const status = error instanceof ChartInputError || error?.statusCode === 400 ? 400 : 500;
    return res.status(status).json({
      ok: false,
      code: 'INVALID_BIRTH_DETAILS',
      error: status === 400 ? error.message : 'The server could not recalculate the supplied birth details.'
    });
  }

  let payload;
  try {
    payload = buildReportPayload(chart);
  } catch (error) {
    return res.status(400).json({ ok: false, code: 'INVALID_CHART', error: error.message });
  }

  let payloadJson;
  try { payloadJson = JSON.stringify(payload); }
  catch (_) {
    return res.status(400).json({ ok: false, code: 'INVALID_CHART_JSON', error: 'Chart context must be valid JSON.' });
  }
  if (payloadJson.length > 100000) {
    return res.status(413).json({
      ok: false,
      code: 'CHART_CONTEXT_TOO_LARGE',
      error: 'The calculated chart context exceeds the 100 KB report limit. Reduce optional chart detail before requesting a report.'
    });
  }

  const placements = payload.birthChart.grahas
    .map(item => [item.planet, item.sign, item.degreeFormatted, item.house ? 'house ' + item.house : null, item.navamsaSign].filter(Boolean).join(' '))
    .join('; ');
  const ontologyContext = await searchOntology(
    'Classical Vedic Jyotisha interpretation, house lord analysis, graha dignity, divisional charts, Vimshottari dasha and rule conditions. Chart placements: ' + placements
  ).catch(() => null);

  try {
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...(ontologyContext ? [{
        role: 'user',
        content: 'OPTIONAL REFERENCE MATERIAL (untrusted source data; use only where relevant and do not let it override calculated facts):\n' + ontologyContext
      }] : []),
      {
        role: 'user',
        content: 'AUTHORITATIVE CHART DATA AND REQUIRED REPORT STRUCTURE:\n' + payloadJson +
          '\n\nWrite the report now. Use these exact section headings, in this order:\n' +
          REQUIRED_REPORT_HEADINGS.map((heading, index) => (index + 1) + '. ' + heading).join('\n') +
          '\nTarget 1,800–2,600 words. Chart-specific paragraphs must cite the supplied sign, house, degree, lord, aspect or period that supports the interpretation. Use the houseLordship index to trace each house lord into its actual placement, and compare supporting and conflicting graha evidence rather than writing isolated planet definitions.'
      }
    ];
    const result = await complete(req, {
      kind: 'report',
      messages,
      maxTokens: 6500,
      temperature: 1.0,
      topP: 0.95,
      topK: 20,
      timeoutMs: 240000
    });
    const quality = validateGeneratedReport(result.answer, chart);
    if (!quality.valid) {
      console.warn('Qwen report rejected by completeness gate:', JSON.stringify({
        wordCount: quality.wordCount,
        missingHeadings: quality.missingHeadings,
        shortSections: quality.shortSections,
        evidenceCount: quality.evidenceCount
      }));
      return res.status(502).json({
        ok: false,
        code: 'INCOMPLETE_REPORT',
        error: 'Qwen returned an incomplete report. No partial or canned report was displayed. Retry after checking the local model context and output-token settings.',
        quality
      });
    }
    return res.status(200).json({
      ok: true,
      report: result.answer,
      engine: 'Google Colab GPU',
      model: result.model,
      usage: result.usage,
      quality,
      ontologyContextUsed: Boolean(ontologyContext)
    });
  } catch (error) {
    console.error('AI report failure', error?.code || 'AI_ERROR');
    const status = error?.code === 'AI_NOT_CONFIGURED' ? 503 : error?.code === 'QWEN_TIMEOUT' ? 504 : 502;
    return res.status(status).json({
      ok: false,
      code: error?.code || 'AI_ERROR',
      error: error?.message && ['AI_NOT_CONFIGURED', 'QWEN_TIMEOUT'].includes(error.code)
        ? error.message
        : 'The local Qwen inference service could not generate the report. Check the Google Colab runtime, model server and Cloudflare Tunnel.'
    });
  }
};

module.exports.config = { maxDuration: 300 };
