'use strict';
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const chart=req.body?.chart;
 if(!chart||!Array.isArray(chart.positions)||!chart.moon||!chart.dasha) return res.status(400).json({error:'A calculated chart is required.'});
 if(JSON.stringify(chart).length>30000) return res.status(413).json({error:'Chart context too large.'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({error:'AI engine is not configured on the server.'});
 const system='Write an original Vedic Jyotish report with Chart Overview, Core Placements, Traditional Themes, Vimshottari Periods, Rule-Based Combinations, Limitations and Confidence, Reflection Questions. Use only supplied chart data; never invent placements or dates. Explain traditions as symbolic interpretations, not established facts or guaranteed predictions. Do not give medical, legal or investment advice. Mention unsupported calculations and time uncertainty.';
 try {
  const r=await fetch(base+'/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+key},body:JSON.stringify({model:process.env.FREELLMAPI_MODEL||'auto',messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(chart)}],temperature:.2,max_tokens:1800}),signal:AbortSignal.timeout(25000)});
  if(!r.ok) return res.status(502).json({error:'AI provider did not complete the report.'});
  const data=await r.json(),report=data?.choices?.[0]?.message?.content;
  return report?res.status(200).json({ok:true,report}):res.status(502).json({error:'AI provider returned an empty report.'});
 }catch(e){console.error('FreeLLMAPI report failed',e);return res.status(502).json({error:'Could not reach AI service.'});}
};
