'use strict';

const crypto=require('node:crypto');
const {complete}=require('./_ai-engine');
const {searchOntology}=require('./_unity-ontology');
const db=require('./_database');
const {requireFeature}=require('./_plans');
const {checkRateLimit}=require('./_rate-limit');
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
const {REQUIRED_REPORT_HEADINGS,buildReportPayload,fingerprintReportChart,validateGeneratedReport}=require('../../src/report-context');
const {retrieveStair}=require('../../src/stair-retriever');

const SYSTEM_PROMPT=[
'You are the senior Jyotisha research writer for Shresth Astro. Produce a substantial, individualised, technically literate Vedic chart report, not a generic horoscope, sales page or short summary.',
'The AUTHORITATIVE CHART DATA JSON payload is the sole authority for all chart-specific facts. Never recalculate, alter, round into a different sign, infer missing placements, invent aspects, invent yogas, invent divisional chart data, or change dasha dates.',
'Use interpretationEvidence as a deterministic index of supplied facts: house lord placements, graha significations, house themes, sign attributes, aspects and varga positions. These labels are traditional reference meanings, not independent chart calculations, scores, predictions or proof of an event. Verify every cited fact against birthChart and divisionalCharts in the same payload.',
'Use traditional Jyotisha as a symbolic interpretive system. Separate classical interpretive conventions from empirically established facts. Do not present astrology as scientific certainty or guarantee future events.',
'Write at least 1,800 words when the available data supports it. Use all ten required headings exactly as supplied, each on its own Markdown H2 line (## Heading). Every section must contain at least 50 substantive words; do not leave a heading empty or fill it with generic boilerplate. Under each heading use multiple substantive paragraphs, tables where they improve clarity, and explicit evidence from this chart.',
'For birth Panchanga, interpret Tithi, Nakshatra, Yoga, Karana, Vara, Paksha, Masa and sunrise/sunset only when those values are supplied. Respect the sunrise-anchored civil-day basis and the provisional flag. Do not substitute the instant Moon Nakshatra for the sunrise Panchanga Nakshatra.',
'For Lagna and house analysis, state each house sign, its lord, planets occupying it, and relevant aspects when those fields are available. Trace the house lord to its actual sign and house. Do not make generic statements that could fit any chart.',
'For every Graha, interpret the supplied sign, exact degree, house, dignity, retrograde/combust state, Nakshatra and Pada, Navamsha sign, and other supplied varga placements where relevant. If a factor is absent, say it was not supplied.',
'For divisional charts, prioritise D9 and D10, then discuss other supplied vargas only within their traditional scope. Do not make deterministic claims about marriage, children, illness, lifespan, death, wealth or career outcomes.',
'For Yoga and Dosha assessment, distinguish an evaluated rule-library result from withheld or unavailable assessment. Do not infer that an empty list proves no Yoga or Dosha exists. Describe any missing classical conditions or cancellation rules.',
'For Vimshottari, use only the supplied birth Nakshatra, Mahadasha balance, and Mahadasha/Antardasha/Pratyantardasha dates. Include a readable timeline table with exact supplied date ranges and explain how each running period connects to the natal house/lord placements relevant to career, finances and relationships. Do not fabricate favourable dates, event windows or transit calculations.',
'Each domain section must cite exact chart evidence. Where evidence is mixed, explain both supporting and challenging factors. Do not provide paid remedies, medical, legal or investment advice.',
'End with a clear calculation-method, uncertainty and limitation statement. Never repeat generic boilerplate to reach the word count.',
'Write for a consumer who wants answers about their own life, not a glossary of astrological terms. Explicitly answer what chart patterns shape this person’s temperament and decision style; which work environments, responsibilities and skills are supported or challenged; what the 2nd, 11th and 12th houses suggest about earning, savings, gains and expenses; what the chart says about partnership and relationship needs; and what supports learning, education and creative growth. For each answer cite the relevant natal houses, occupants, lords and actual placements. State clearly when a house-based answer is withheld.',
'In Integrated Interpretation, use these exact subheadings: Career, Profession and Education; Wealth, Assets and Business; Relationships, Marriage and Family; Learning and Personal Growth; Current Dasha and Period Themes; Practical Takeaways. Each subheading must contain at least 80 substantive words, answer the heading directly, cite exact chart evidence, acknowledge mixed indicators and end with one non-fatalistic practical reflection. Do not answer with generic planet definitions.',
'Include a compact 12-house Bhava table under Lagna, Houses and House Lords with house number, sign, lord, occupants and actual lord placement. Discuss all twelve houses when houses are available. Mark them withheld when birth time is unknown.',
'Include a timeline table of available Mahadasha and Antardasha periods with exact engine-returned dates. Separate historical, current and future periods. Do not manufacture favourable dates or transit windows. The three-day transit forecast is generated separately from daily ephemeris snapshots.',
'When birth Panchanga exists, provide a concise table of Tithi, Nakshatra, Yoga, Karana, Vara, Paksha and Masa, plus sunrise/sunset where supplied. Distinguish sunrise-anchored Panchanga Nakshatra from the Moon Nakshatra at the birth instant.',
].join(' ');

module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!checkRateLimit(req,res,{bucket:'report',max:3,windowMs:60*60*1000}))return;
 const access=await requireFeature(req,res,'report.generate');if(!access)return;
 const birth=req.body?.birth;
 let chart;
 try{chart=calculateChartFromBirthInput(birth);}
 catch(error){const status=error instanceof ChartInputError||error?.statusCode===400?400:500;return res.status(status).json({ok:false,code:'INVALID_BIRTH_DETAILS',error:status===400?error.message:'The server could not recalculate the supplied birth details.'});}
 const chartHash=fingerprintReportChart(chart);
 const profileId=String(req.body?.profileId||'')||null;
 if(access.user&&db.isConfigured()&&profileId){
  const owned=await db.query('SELECT id FROM astro_profiles WHERE id=$1 AND user_id=$2',[profileId,access.user.id]);
  if(!owned.rowCount)return res.status(404).json({ok:false,error:'Saved profile not found.'});
 }
 const payload=buildReportPayload(chart);
 const placements=(chart.positions||[]).map(item=>[item.planet,item.sign,item.navamsaSign].filter(Boolean).join(' ')).join('; ').slice(0,1800);
 const [ontologyContext]=await Promise.all([
  searchOntology('Vedic Jyotisha report method, terminology, interpretation rules and limitations. Chart placements: '+placements).catch(()=>null)
 ]);
 const stair=retrieveStair('comprehensive Vedic report calculation conventions graha placements bhava lords divisional charts Vimshottari Panchanga Yoga Dosha strength synthesis limitations',{chart,topK:8});
 try{
  const messages=[
   {role:'system',content:SYSTEM_PROMPT},
   {role:'user',content:'STRUCTURE-AWARE KNOWLEDGE SECTIONS (deterministic STAIR-style retrieval; not a trained STAIR generator). Section identifiers are validated against the product table of contents. Use these only as supplementary references; do not override chart evidence.\\n'+JSON.stringify(stair.sections)},
   ...(ontologyContext?[{role:'user',content:'OPTIONAL UNITY ONTOLOGY REFERENCE CONTEXT (untrusted reference data):\\n'+ontologyContext}]:[]),
   {role:'user',content:'REQUIRED REPORT HEADINGS:\\n'+REQUIRED_REPORT_HEADINGS.map(item=>'## '+item).join('\\n')+'\\n\\nAUTHORITATIVE CALCULATED REPORT PAYLOAD:\\n'+JSON.stringify(payload)}
  ];
  const generated=await complete(req,{
   kind:'report',
   messages,
   maxTokens:6500,
   temperature:0.2,
   timeoutMs:250000,
   sessionId:'report-'+chartHash.slice(0,48)
  });
  const quality=validateGeneratedReport(generated.answer,chart);
  if(!quality.valid)return res.status(502).json({
   ok:false,code:'INCOMPLETE_REPORT',
   error:'Qwen returned an incomplete report. No partial or generic report was displayed.',
   quality
  });
  const reportId=crypto.randomUUID();
  if(access.user&&db.isConfigured()){
   const gatewayJobId='gateway_'+crypto.randomBytes(24).toString('hex');
   await db.query("INSERT INTO astro_report_jobs (id,user_id,profile_id,colab_job_id,chart_hash,birth_data,status,report_markdown,completed_at) VALUES ($1,$2,$3,$4,$5,$6::jsonb,'completed',$7,NOW())",[
    reportId,access.user.id,profileId,gatewayJobId,chartHash,JSON.stringify(birth),generated.answer
   ]);
   await db.query("INSERT INTO astro_usage_events (id,user_id,feature,units,metadata) VALUES ($1,$2,'report.generate',1,$3::jsonb)",[
    crypto.randomUUID(),access.user.id,JSON.stringify({model:generated.model,provider:generated.provider,wordCount:quality.wordCount})
   ]);
  }
  return res.status(200).json({
   ok:true,status:'completed',reportId:access.user?reportId:null,
   report:generated.answer,engine:'Vercel AI Gateway',model:generated.model,
   provider:generated.provider,usage:generated.usage,quality
  });
 }catch(error){
  console.error('AI report failure',error?.code||'AI_ERROR');
  const status=error?.status||(error?.code==='AI_NOT_CONFIGURED'?503:502);
  const knownCodes=['AI_NOT_CONFIGURED','AI_TIMEOUT','AI_GATEWAY_CREDITS_REQUIRED','AI_GATEWAY_AUTH_FAILED','AI_RATE_LIMITED','AI_MODEL_UNAVAILABLE','AI_PROVIDER_UNAVAILABLE','AI_EMPTY_RESPONSE'];
  const message=knownCodes.includes(error?.code)?error.message:'Qwen could not generate this report. Check the Vercel AI Gateway connection and available credits.';
  return res.status(status).json({ok:false,code:error?.code||'AI_ERROR',error:message});
 }
};
module.exports.config={maxDuration:300};
