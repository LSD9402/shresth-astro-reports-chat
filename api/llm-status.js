'use strict';
module.exports=async function(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'GET required'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').trim().replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({ok:false,configured:false,ready:false,code:'AI_NOT_CONFIGURED',message:'Add FREELLMAPI_BASE_URL and FREELLMAPI_API_KEY in Vercel to connect the AI gateway.'});
 try{
  const r=await fetch(base+'/v1/models',{headers:{authorization:'Bearer '+key},signal:AbortSignal.timeout(12000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok) return res.status(502).json({ok:false,configured:true,ready:false,reachable:true,code:'AI_AUTH_OR_GATEWAY_ERROR',message:'FreeLLMAPI responded but rejected the unified key or model-list request.'});
  const models=Array.isArray(data?.data)?data.data:[];
  return res.status(200).json({ok:true,configured:true,ready:true,reachable:true,modelsAvailable:models.length,message:'FreeLLMAPI gateway is reachable. This check does not prove that an upstream provider key or fallback model is usable.'});
 }catch(_){return res.status(502).json({ok:false,configured:true,ready:false,reachable:false,code:'AI_UNREACHABLE',message:'Could not reach FreeLLMAPI. Check its HTTPS URL, host and Cloudflare Tunnel.'});}
};
