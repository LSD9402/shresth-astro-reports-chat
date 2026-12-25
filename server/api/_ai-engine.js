'use strict';
const DEFAULT_MODEL='deepseek-v4-flash';
function config(){
 const base=String(process.env.STRATA_API_BASE_URL||'').trim().replace(/\/+$/,'');
 const key=String(process.env.STRATA_API_KEY||'').trim();
 const accessId=String(process.env.STRATA_CF_ACCESS_CLIENT_ID||'').trim();
 const accessSecret=String(process.env.STRATA_CF_ACCESS_CLIENT_SECRET||'').trim();
 const model=String(process.env.STRATA_MODEL||DEFAULT_MODEL).trim();
 const chatModel=String(process.env.STRATA_CHAT_MODEL||model).trim();
 const reportModel=String(process.env.STRATA_REPORT_MODEL||model).trim();
 let endpointValid=false;
 try{const parsed=new URL(base);endpointValid=parsed.protocol==='https:'||(!process.env.VERCEL&&parsed.protocol==='http:');}catch(_){}
 const hasCloudflareAccess=Boolean(accessId&&accessSecret);
 const hasAuthentication=Boolean(key&&(!process.env.VERCEL||hasCloudflareAccess||process.env.VERCEL_ENV==='preview'));
 return {base,key,model,chatModel,reportModel,provider:'Google Colab T4 via Strata (DeepSeek-V4.1-Flash-1214)',endpointValid,hasAuthentication,hasCloudflareAccess,configured:Boolean(base&&endpointValid&&hasAuthentication)};
}
function modelFor(kind){const c=config();return kind==='report'?c.reportModel:c.chatModel;}
function authHeaders(){
 const c=config(),headers={'content-type':'application/json'};
 if(c.key)headers.authorization='Bearer '+c.key;
 if(process.env.STRATA_CF_ACCESS_CLIENT_ID)headers['CF-Access-Client-Id']=process.env.STRATA_CF_ACCESS_CLIENT_ID;
 if(process.env.STRATA_CF_ACCESS_CLIENT_SECRET)headers['CF-Access-Client-Secret']=process.env.STRATA_CF_ACCESS_CLIENT_SECRET;
 return headers;
}
function apiUrl(path){
 const c=config();
 if(!c.configured){const e=new Error('The Google Colab Strata endpoint is not configured. Set STRATA_API_BASE_URL and STRATA_API_KEY. Production also requires the Cloudflare Access service-token pair.');e.code='AI_NOT_CONFIGURED';throw e;}
 return c.base.endsWith('/v1')?c.base+path:c.base+'/v1'+path;
}
async function requestJson(url,options,timeoutMs){
 let response;
 try{response=await fetch(url,{...options,signal:AbortSignal.timeout(timeoutMs)});}
 catch(error){const e=new Error('The Google Colab Strata inference endpoint could not be reached.');e.code=error?.name==='TimeoutError'?'STRATA_TIMEOUT':'STRATA_UNREACHABLE';throw e;}
 const data=await response.json().catch(()=>null);
 if(!response.ok){const e=new Error('The Strata endpoint returned HTTP '+response.status+'.');e.code='STRATA_UPSTREAM_ERROR';e.status=response.status;throw e;}
 return data;
}
async function complete(_req,{kind='chat',messages,maxTokens=1200,temperature=0.2,topP=0.95,topK=20,timeoutMs}={}){
 const data=await requestJson(apiUrl('/chat/completions'),{method:'POST',headers:authHeaders(),body:JSON.stringify({model:modelFor(kind),messages,temperature,top_p:topP,top_k:topK,max_tokens:maxTokens,stream:false})},timeoutMs||(kind==='report'?240000:55000));
 const answer=data?.choices?.[0]?.message?.content;
 if(typeof answer!=='string'||!answer.trim()){const e=new Error('The Strata endpoint returned an empty response.');e.code='STRATA_EMPTY_RESPONSE';throw e;}
 return {answer:answer.trim(),model:data?.model||modelFor(kind),provider:config().provider,usage:data?.usage||null};
}
async function createReportJob({messages,maxTokens=6500,temperature=0.2,topP=0.95,topK=20,metadata}={}){
 return requestJson(apiUrl('/jobs'),{method:'POST',headers:authHeaders(),body:JSON.stringify({model:config().reportModel,messages,max_tokens:maxTokens,temperature,top_p:topP,top_k:topK,stream:false,metadata})},20000);
}
async function getReportJob(jobId){
 if(typeof jobId!=='string'||!/^[a-f0-9]{48}$/.test(jobId)){const e=new Error('The report job ID is invalid.');e.code='STRATA_INVALID_JOB_ID';throw e;}
 return requestJson(apiUrl('/jobs/'+jobId),{method:'GET',headers:authHeaders()},15000);
}
async function listModels(){return requestJson(apiUrl('/models'),{method:'GET',headers:authHeaders()},15000);}
module.exports={DEFAULT_MODEL,config,modelFor,authHeaders,complete,createReportJob,getReportJob,listModels};
