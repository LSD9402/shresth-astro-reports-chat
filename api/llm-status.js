'use strict';
module.exports=async function(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'GET required'});
 const key=process.env.FREELLMAPI_API_KEY,base=(process.env.FREELLMAPI_BASE_URL||'').replace(/\/+$/,'').replace(/\/v1$/,'');
 if(!key||!base) return res.status(503).json({ok:false,configured:false,message:'FreeLLMAPI URL and unified key are not configured.'});
 try {
  const r=await fetch(base+'/v1/models',{headers:{authorization:'Bearer '+key},signal:AbortSignal.timeout(10000)});
  if(!r.ok) return res.status(502).json({ok:false,configured:true,reachable:true,message:'FreeLLMAPI responded but rejected the key.'});
  return res.status(200).json({ok:true,configured:true,reachable:true,message:'FreeLLMAPI is reachable.'});
 } catch(_) { return res.status(502).json({ok:false,configured:true,reachable:false,message:'Could not reach FreeLLMAPI. Check HTTPS URL and firewall.'}); }
};
