'use strict';
const GATEWAY='https://ai-gateway.vercel.sh/v1';
function tokenFrom(req){
 const headers=req?.headers||{};
 const header=headers['x-vercel-oidc-token']||headers['X-Vercel-OIDC-Token'];
 return process.env.AI_GATEWAY_API_KEY||header||process.env.VERCEL_OIDC_TOKEN||'';
}
function modelFor(kind){
 return kind==='report'
  ?(process.env.AI_GATEWAY_REPORT_MODEL||'google/gemini-2.5-flash')
  :(process.env.AI_GATEWAY_CHAT_MODEL||'google/gemini-2.5-flash');
}
async function complete(req,{kind,messages,maxTokens=1200,temperature=.25}){
 const token=tokenFrom(req);
 if(!token){const e=new Error('Vercel AI Gateway authentication is unavailable. Enable Vercel OIDC for this project or set AI_GATEWAY_API_KEY.');e.code='AI_NOT_CONFIGURED';throw e;}
 const response=await fetch(GATEWAY+'/chat/completions',{
  method:'POST',
  headers:{'content-type':'application/json',authorization:'Bearer '+token},
  body:JSON.stringify({model:modelFor(kind),messages,temperature,max_tokens:maxTokens}),
  signal:AbortSignal.timeout(kind==='report'?55000:35000)
 });
 const data=await response.json().catch(()=>null);
 if(!response.ok){const e=new Error('Vercel AI Gateway returned HTTP '+response.status);e.code='AI_UPSTREAM_ERROR';e.status=response.status;throw e;}
 const answer=data?.choices?.[0]?.message?.content;
 if(typeof answer!=='string'||!answer.trim()){const e=new Error('The AI Gateway returned an empty response.');e.code='AI_EMPTY_RESPONSE';throw e;}
 return {answer:answer.trim(),model:data?.model||modelFor(kind),usage:data?.usage||null};
}
module.exports={GATEWAY,tokenFrom,modelFor,complete};
