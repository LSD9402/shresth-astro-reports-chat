'use strict';
const {complete}=require('./_ai-gateway');
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const body=req.body||{},question=typeof body.question==='string'?body.question.trim():'',chart=body.chart||{};
 if(!question||question.length>2000) return res.status(400).json({error:'A question up to 2,000 characters is required.'});
 let chartSize=0;try{chartSize=JSON.stringify(chart).length;}catch(_){return res.status(400).json({error:'Chart context must be valid JSON.'});}
 if(chartSize>30000) return res.status(413).json({error:'Chart context is too large.'});
 const history=Array.isArray(body.history)?body.history.slice(-10).filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,1800)})):[];
 const messages=[
  {role:'system',content:'You are Shresth Astro Guide, a careful Vedic Jyotisha explainer. The supplied computed chart is the sole source of chart facts: never invent, change, infer missing or recalculate placements, degrees, houses, dates or periods. Cite the exact supplied placement(s) behind chart-specific statements. Separate traditional symbolic interpretation from empirical fact. Explain uncertainty and missing calculations plainly. Be warm, curious, concise and non-fatalistic. Never create fear, claim certainty about future events, or recommend paid remedies. Do not provide medical, legal or investment advice. If asked beyond the chart, say what additional data or validated calculation would be needed.'},
  {role:'user',content:'AUTHORITATIVE COMPUTED CHART DATA (do not alter): '+JSON.stringify(chart)},
  ...history,
  {role:'user',content:question}
 ];
 try{
  const result=await complete(req,{kind:'chat',messages,maxTokens:1100,temperature:.25});
  return res.status(200).json({ok:true,answer:result.answer,engine:'Vercel AI Gateway',model:result.model,usage:result.usage});
 }catch(e){
  console.error('AI chat failure',e?.code||'AI_ERROR');
  const status=e?.code==='AI_NOT_CONFIGURED'?503:502;
  return res.status(status).json({ok:false,code:e?.code||'AI_ERROR',error:e?.code==='AI_NOT_CONFIGURED'?e.message:'The AI gateway could not complete this answer. Check project AI Gateway access, provider availability and model limits.'});
 }
};
