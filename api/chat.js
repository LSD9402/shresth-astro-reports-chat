'use strict';
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const body=req.body||{},question=typeof body.question==='string'?body.question.trim():'',chart=body.chart||{};
 if(!question||question.length>2000) return res.status(400).json({error:'A question up to 2,000 characters is required.'});
 let chartSize=0;try{chartSize=JSON.stringify(chart).length;}catch(_){return res.status(400).json({error:'Chart context must be valid JSON.'});}
 if(chartSize>30000) return res.status(413).json({error:'Chart context is too large.'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').trim().replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({ok:false,code:'AI_NOT_CONFIGURED',error:'AI engine is not configured on the server.'});
 const history=Array.isArray(body.history)?body.history.slice(-10).filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,1800)})):[];
 const messages=[
  {role:'system',content:'You are Shresth Astro Guide, a careful Vedic Jyotisha explainer. The supplied computed chart is the sole source of chart facts: never invent, change, infer missing or recalculate placements, degrees, houses, dates or periods. Cite the exact supplied placement(s) behind chart-specific statements. Separate traditional symbolic interpretation from empirical fact. Explain uncertainty and missing calculations plainly. Be warm, curious, concise and non-fatalistic. Never create fear, claim certainty about future events, or recommend paid remedies. Do not provide medical, legal or investment advice. If asked beyond the chart, say what additional data or validated calculation would be needed.'},
  {role:'user',content:'AUTHORITATIVE COMPUTED CHART DATA (do not alter): '+JSON.stringify(chart)},
  ...history,
  {role:'user',content:question}
 ];
 try{
  const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:process.env.FREELLMAPI_MODEL||'auto:balanced',messages,temperature:.25,max_tokens:1100}),signal:AbortSignal.timeout(35000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok){console.error('FreeLLMAPI chat error',r.status,JSON.stringify(data||{}).slice(0,1200));return res.status(502).json({ok:false,code:'AI_UPSTREAM_ERROR',error:'The AI gateway could not complete this answer. Check provider keys and the active fallback chain in FreeLLMAPI.'});}
  const answer=data?.choices?.[0]?.message?.content;
  if(typeof answer!=='string'||!answer.trim()) return res.status(502).json({ok:false,code:'AI_EMPTY_RESPONSE',error:'The AI gateway returned an empty answer.'});
  const routedVia=r.headers.get('x-routed-via')||null;
  return res.status(200).json({ok:true,answer:answer.trim(),engine:'FreeLLMAPI',routedVia});
 }catch(e){console.error('FreeLLMAPI chat request failed',e?.name||'Error');return res.status(502).json({ok:false,code:'AI_UNREACHABLE',error:'Could not reach the AI gateway. Check its HTTPS URL and network tunnel.'});}
};
