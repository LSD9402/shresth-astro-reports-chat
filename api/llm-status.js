'use strict';
const {GATEWAY,tokenFrom,modelFor}=require('./_ai-gateway');
module.exports=async function(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'GET required'});
 const token=tokenFrom(req);
 if(!token)return res.status(503).json({ok:false,configured:false,ready:false,code:'AI_NOT_CONFIGURED',message:'Enable Vercel OIDC for this project or set AI_GATEWAY_API_KEY.'});
 try{
  const r=await fetch(GATEWAY+'/models',{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok)return res.status(502).json({ok:false,configured:true,ready:false,reachable:true,code:'AI_GATEWAY_AUTH_OR_ACCESS_ERROR',message:'Vercel AI Gateway rejected the authentication or model-list request.'});
  const models=Array.isArray(data?.data)?data.data:[];
  return res.status(200).json({ok:true,configured:true,ready:true,reachable:true,modelsAvailable:models.length,chatModel:modelFor('chat'),reportModel:modelFor('report'),message:'AI Gateway is reachable. Run a chat/report request to verify provider inference and billing.'});
 }catch(_){return res.status(502).json({ok:false,configured:true,ready:false,reachable:false,code:'AI_GATEWAY_UNREACHABLE',message:'Could not reach Vercel AI Gateway.'});}
};
