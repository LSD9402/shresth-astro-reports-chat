'use strict';
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const chart=req.body?.chart;
 if(!chart||!Array.isArray(chart.positions)||!chart.moon||!chart.dasha) return res.status(400).json({error:'A calculated chart is required.'});
 let chartSize=0;try{chartSize=JSON.stringify(chart).length;}catch(_){return res.status(400).json({error:'Chart context must be valid JSON.'});}
 if(chartSize>30000) return res.status(413).json({error:'Chart context too large.'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').trim().replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({ok:false,code:'AI_NOT_CONFIGURED',error:'AI engine is not configured on the server.'});
 const system='Create a thoughtful, original Vedic Jyotisha report using only the supplied computed chart data. Structure it with: Chart at a Glance; Core Placements; Traditional Interpretive Themes; Current and Upcoming Vimshottari Periods (only if supplied); Rule-Based Combinations (clearly label partial checks); Reflection Prompts; Calculation Method, Uncertainty and Limitations. For every chart-specific interpretation, name the supplied placement or period that supports it. Never invent placements, degrees, dates, houses, yogas, doshas or predictions. Distinguish traditional symbolic meanings from empirically established facts. Avoid deterministic or frightening language, guarantees, paid-remedy pressure, and medical/legal/investment advice. State explicitly when a requested feature was not computed.';
 try{
  const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:process.env.FREELLMAPI_REPORT_MODEL||'auto:smart',messages:[{role:'system',content:system},{role:'user',content:'AUTHORITATIVE COMPUTED CHART DATA:\n'+JSON.stringify(chart)}],temperature:.2,max_tokens:2200}),signal:AbortSignal.timeout(45000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok){console.error('FreeLLMAPI report error',r.status,JSON.stringify(data||{}).slice(0,1200));return res.status(502).json({ok:false,code:'AI_UPSTREAM_ERROR',error:'The AI gateway could not generate this report. Check provider keys and the active fallback chain.'});}
  const report=data?.choices?.[0]?.message?.content;
  if(typeof report!=='string'||!report.trim()) return res.status(502).json({ok:false,code:'AI_EMPTY_RESPONSE',error:'The AI gateway returned an empty report.'});
  return res.status(200).json({ok:true,report:report.trim(),engine:'FreeLLMAPI',routedVia:r.headers.get('x-routed-via')||null});
 }catch(e){console.error('FreeLLMAPI report request failed',e?.name||'Error');return res.status(502).json({ok:false,code:'AI_UNREACHABLE',error:'Could not reach the AI gateway. Check its HTTPS URL and network tunnel.'});}
};
