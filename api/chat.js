'use strict';
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const {question,chart,history=[]}=req.body||{};
 if(typeof question!=='string'||!question.trim()||question.length>2000) return res.status(400).json({error:'A question up to 2,000 characters is required.'});
 if(JSON.stringify(chart||{}).length>30000) return res.status(413).json({error:'Chart context is too large.'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({error:'AI engine is not configured on the server.'});
 const messages=[
  {role:'system',content:'You are Shresth Astro Guide. Explain Vedic astrology respectfully. Treat supplied chart values as fixed; never invent or recalculate placements. Name chart evidence for chart-specific claims. Distinguish tradition from empirical fact. Avoid fear, guarantees, medical/legal/investment advice or required paid remedies. State when features are not computed.'},
  {role:'user',content:'Computed chart JSON: '+JSON.stringify(chart||{})},
  ...(Array.isArray(history)?history.slice(-8):[]).filter(m=>m&&['user','assistant'].includes(m.role)).map(m=>({role:m.role,content:String(m.content||'').slice(0,2500)})),
  {role:'user',content:question}
 ];
 try {
  const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:process.env.FREELLMAPI_MODEL||'auto',messages,temperature:.25,max_tokens:900}),signal:AbortSignal.timeout(20000)});
  if(!r.ok) return res.status(502).json({error:'AI provider did not complete the request.'});
  const data=await r.json(),answer=data?.choices?.[0]?.message?.content;
  return answer?res.status(200).json({ok:true,answer}):res.status(502).json({error:'AI provider returned an empty response.'});
 } catch(e){console.error('FreeLLMAPI request failed',e);return res.status(502).json({error:'Could not reach the AI service.'});}
};
