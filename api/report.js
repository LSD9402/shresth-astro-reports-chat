'use strict';
const {complete}=require('./_ai-gateway');
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const chart=req.body?.chart;
 if(!chart||!Array.isArray(chart.positions)||!chart.moon||!chart.dasha) return res.status(400).json({error:'A calculated chart is required.'});
 let chartSize=0;try{chartSize=JSON.stringify(chart).length;}catch(_){return res.status(400).json({error:'Chart context must be valid JSON.'});}
 if(chartSize>30000) return res.status(413).json({error:'Chart context too large.'});
 const system='Create a thoughtful, original Vedic Jyotisha report using only the supplied computed chart data. Structure it with: Chart at a Glance; Core Placements; Traditional Interpretive Themes; Current and Upcoming Vimshottari Periods (only if supplied); Rule-Based Combinations (clearly label partial checks); Reflection Prompts; Calculation Method, Uncertainty and Limitations. For every chart-specific interpretation, name the supplied placement or period that supports it. Never invent placements, degrees, dates, houses, yogas, doshas or predictions. Distinguish traditional symbolic meanings from empirically established facts. Avoid deterministic or frightening language, guarantees, paid-remedy pressure, and medical/legal/investment advice. State explicitly when a requested feature was not computed.';
 try{
  const result=await complete(req,{kind:'report',messages:[{role:'system',content:system},{role:'user',content:'AUTHORITATIVE COMPUTED CHART DATA:\n'+JSON.stringify(chart)}],maxTokens:2200,temperature:.2});
  return res.status(200).json({ok:true,report:result.answer,engine:'Vercel AI Gateway',model:result.model,usage:result.usage});
 }catch(e){
  console.error('AI report failure',e?.code||'AI_ERROR');
  const status=e?.code==='AI_NOT_CONFIGURED'?503:502;
  return res.status(status).json({ok:false,code:e?.code||'AI_ERROR',error:e?.code==='AI_NOT_CONFIGURED'?e.message:'The AI gateway could not generate this report. Check project AI Gateway access, provider availability and model limits.'});
 }
};
