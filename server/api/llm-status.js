'use strict';
const {config,modelFor,listModels}=require('./_ai-engine');
const {inspectOntology}=require('./_unity-ontology');
module.exports=async function(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'GET required'});
 const ai=config(),ontology=await inspectOntology();
 if(!ai.configured)return res.status(503).json({ok:false,configured:false,ready:false,code:'AI_NOT_CONFIGURED',
  message:'Connect the Google Colab Strata bridge using STRATA_API_BASE_URL and STRATA_API_KEY. Vercel-hosted APIs require HTTPS.',
  engine:'DeepSeek-V4.1-Flash-1214 via Strata on Google Colab T4',provider:ai.provider,endpointValid:ai.endpointValid,authenticationConfigured:ai.hasAuthentication,ontology});
 try{
  const data=await listModels(),models=Array.isArray(data?.data)?data.data:[],available=new Set(models.map(x=>x&&x.id).filter(x=>typeof x==='string'));
  const chatModel=modelFor('chat'),reportModel=modelFor('report'),missingModels=[...new Set([chatModel,reportModel])].filter(id=>!available.has(id));
  if(missingModels.length)return res.status(503).json({ok:false,configured:true,ready:false,code:'STRATA_MODEL_NOT_FOUND',
   engine:'DeepSeek-V4.1-Flash-1214 via Strata on Google Colab T4',provider:ai.provider,chatModel,reportModel,modelsAvailable:models.length,missingModels,availableModels:[...available],ontology,
   message:'The Strata bridge is reachable, but the configured DeepSeek model alias is not returned by /v1/models. Align STRATA_MODEL with STRATA_PUBLIC_MODEL_ID in the Colab bridge.'});
  return res.status(200).json({ok:true,configured:true,ready:true,engine:'DeepSeek-V4.1-Flash-1214 via Strata on Google Colab T4',provider:ai.provider,chatModel,reportModel,modelsAvailable:models.length,ontology,
   message:'The Strata bridge and configured model alias are reachable. A real chat and report inference are still required to verify generation.'});
 }catch(error){return res.status(error?.code==='STRATA_TIMEOUT'?504:502).json({ok:false,configured:true,ready:false,code:error?.code||'STRATA_STATUS_ERROR',message:error?.message||'Could not reach the Google Colab Strata model server.',ontology});}
};
