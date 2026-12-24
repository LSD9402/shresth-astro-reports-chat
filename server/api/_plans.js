'use strict';
const db=require('./_database');
const {currentUser}=require('./_auth');
const PLANS=Object.freeze({
 essentials:{id:'essentials',name:'Essentials',pricePaise:14900,priceRupees:149,features:['chart.d1','chart.summary']},
 complete_vedic:{id:'complete_vedic',name:'Complete Vedic',pricePaise:49900,priceRupees:499,features:['chart.d1','chart.full','report.generate','report.download','forecast.three_day','profiles.save','history.view']},
 premium_chat:{id:'premium_chat',name:'Premium + Chat',pricePaise:99900,priceRupees:999,features:['chart.d1','chart.full','report.generate','report.download','forecast.three_day','chat.ask','profiles.save','history.view']}
});
const PREVIEW_FEATURES=['chart.d1','chart.full','report.generate','report.download','forecast.three_day','chat.ask','profiles.save','history.view'];
async function accountEntitlements(req){
 if(!db.isConfigured()){
  const betaAccess=process.env.VERCEL_ENV==='preview'&&process.env.BETA_ACCESS_ENABLED==='true';
  return {configured:false,authenticated:false,planId:betaAccess?'preview_beta':null,features:betaAccess?PREVIEW_FEATURES:[],betaAccess};
 }
 const user=await currentUser(req);if(!user)return {configured:true,authenticated:false,planId:null,features:[],betaAccess:false};
 const betaAccess=process.env.VERCEL_ENV==='preview'&&process.env.BETA_ACCESS_ENABLED==='true';
 const result=await db.query("SELECT e.plan_id,e.order_id,e.granted_at FROM astro_entitlements e WHERE e.user_id=$1 AND e.status='active' ORDER BY e.granted_at DESC",[user.id]);
 const active=result.rows.map(row=>PLANS[row.plan_id]).filter(Boolean),features=[...new Set(active.flatMap(plan=>plan.features))];
 return {configured:true,authenticated:true,user:{id:user.id,email:user.email,displayName:user.display_name},planId:active[0]?.id||(betaAccess?'preview_beta':null),features:betaAccess?PREVIEW_FEATURES:features,betaAccess};
}
async function requireFeature(req,res,feature){
 if(!db.isConfigured()){
  if(process.env.VERCEL_ENV==='preview'&&process.env.BETA_ACCESS_ENABLED==='true')return {user:null,betaAccess:true,unenforced:true,features:PREVIEW_FEATURES};
  if(process.env.VERCEL_ENV==='preview'&&feature==='chart.d1')return {user:null,betaAccess:true,unenforced:true,features:['chart.d1']};
  if(process.env.VERCEL){res.status(503).json({ok:false,code:'ACCOUNT_STORAGE_REQUIRED',error:'PostgreSQL account storage is required before saved profiles, reports, chat and paid entitlements can be enabled.'});return null;}
  return {user:null,betaAccess:true,unenforced:true,features:PREVIEW_FEATURES};
 }
 const entitlement=await accountEntitlements(req);
 if(!entitlement.authenticated){res.status(401).json({ok:false,code:'AUTH_REQUIRED',error:'Sign in with a verified email address to use this feature.'});return null;}
 if(!entitlement.features.includes(feature)){res.status(403).json({ok:false,code:'PLAN_UPGRADE_REQUIRED',feature,error:'Your current plan does not include this feature. Choose the plan that includes it.'});return null;}
 return {user:entitlement.user,betaAccess:entitlement.betaAccess,unenforced:false,features:entitlement.features};
}
module.exports={PLANS,PREVIEW_FEATURES,accountEntitlements,requireFeature};
