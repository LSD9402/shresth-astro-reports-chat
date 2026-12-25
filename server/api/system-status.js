'use strict';
const {config,listModels,modelFor}=require('./_ai-engine');
const db=require('./_database');
const {PLANS}=require('./_plans');
const {settings:ontologySettings,inspectOntology}=require('./_unity-ontology');
const {isConfigured:emailConfigured}=require('./_mailer');
const {retrieveStair}=require('../../src/stair-retriever');
const {paymentConfiguration}=require('./_payments');

module.exports=async function(req,res){
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'GET required'});
 const ai=config(),ontologyConfig=ontologySettings();
 const ontology=ontologyConfig.url?await inspectOntology():{configured:false,ready:false,toolCount:0};
 const stair=retrieveStair('chart house graha dasha panchanga',{topK:4}),payment=paymentConfiguration();

 let modelCheck={ready:false,modelsAvailable:0,missingModels:[modelFor('chat'),modelFor('report')],error:null};
 if(ai.configured){
  try{
   const data=await listModels();
   const available=new Set((Array.isArray(data?.data)?data.data:[]).map(item=>item&&item.id).filter(value=>typeof value==='string'));
   const required=[...new Set([modelFor('chat'),modelFor('report')])];
   modelCheck={ready:required.every(id=>available.has(id)),modelsAvailable:available.size,missingModels:required.filter(id=>!available.has(id)),error:null};
  }catch(error){
   modelCheck={ready:false,modelsAvailable:0,missingModels:[modelFor('chat'),modelFor('report')],error:error?.code||'STRATA_STATUS_ERROR'};
  }
 }

 const checks={
  chartEngine:{ready:true,provider:'@prisri/jyotish 1.1.15',referenceFixtures:33},
  deepseek:{configured:ai.configured,ready:modelCheck.ready,provider:ai.provider,chatModel:modelFor('chat'),reportModel:modelFor('report'),modelsAvailable:modelCheck.modelsAvailable,missingModels:modelCheck.missingModels,error:modelCheck.error},
  database:{configured:db.isConfigured(),ready:false},
  authentication:{configured:db.isConfigured(),ready:false,emailConfigured:emailConfigured(),provider:'Shresth Astro account service'},
  retrieval:{ready:stair.sections.length>0,mode:stair.mode,trainedGenerativeRetriever:stair.trainedGenerativeRetriever,sectionCount:stair.sections.length},
  genieOntology:{configured:Boolean(ontologyConfig.url),ready:Boolean(ontology.ready),toolCount:ontology.toolCount||0},
  payments:{enabled:payment.ready,provider:payment.provider||null,credentialsReady:payment.ready,planCount:Object.keys(PLANS).length}
 };
 if(db.isConfigured()){try{await db.ensureSchema();checks.database.ready=true;checks.authentication.ready=emailConfigured();}catch(_){}}
 const ready=checks.chartEngine.ready&&checks.database.ready&&checks.authentication.ready&&checks.deepseek.ready;
 return res.status(200).json({ok:true,product:'Shresth Astro Reports & Chat',environment:process.env.VERCEL_ENV||'local',ready,checks,releasePolicy:{paymentsEnabled:checks.payments.enabled,productionPromotionAllowed:false,previewBetaAccess:process.env.VERCEL_ENV==='preview'&&process.env.BETA_ACCESS_ENABLED==='true',note:'Model readiness here verifies the authenticated Strata endpoint and model aliases; a real chart-grounded chat and report acceptance test is still required. Production and paid access also require verified Colab inference, PostgreSQL, email verification, PSP merchant credentials and acceptance tests.'}});
};
