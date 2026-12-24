'use strict';
const db=require('./_database');
const {currentUser,signUp,signIn,signOut,verifySameOrigin}=require('./_auth');
const {checkRateLimit}=require('./_rate-limit');
module.exports=async function(req,res){
 if(req.method==='GET'){
  if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',authenticated:false,message:'Account storage is not configured.'});
  try{const user=await currentUser(req);return res.status(200).json({ok:true,authenticated:Boolean(user),user:user?{id:user.id,email:user.email,displayName:user.display_name}:null});}
  catch(_){return res.status(503).json({ok:false,code:'DATABASE_UNAVAILABLE',authenticated:false,message:'Account storage is temporarily unavailable.'});}
 }
 if(req.method==='DELETE'){
  if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED'});
  if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
  try{await signOut(req,res);return res.status(200).json({ok:true});}
  catch(_){return res.status(503).json({ok:false,error:'Sign-out could not be completed.'});}
 }
 if(req.method!=='POST'){res.setHeader('Allow','GET, POST, DELETE');return res.status(405).json({ok:false,error:'Method not allowed.'});}
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Account storage is not configured.'});
 if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 const action=String(req.body?.action||'');
 const allowed=checkRateLimit(req,res,{bucket:action==='sign-up'?'auth-signup':'auth-signin',max:action==='sign-up'?5:10,windowMs:15*60*1000});
 if(!allowed)return;
 try{
  if(action==='sign-up'){
   const user=await signUp({email:req.body.email,password:req.body.password,displayName:req.body.displayName});
   return res.status(201).json({ok:true,authenticated:false,verificationRequired:true,user:{id:user.id,email:user.email,displayName:user.display_name},message:'Account created. Check your email and verify it before signing in.'});
  }
  if(action==='sign-in'){
   const user=await signIn({email:req.body.email,password:req.body.password},res);
   return res.status(200).json({ok:true,authenticated:true,user:{id:user.id,email:user.email,displayName:user.display_name}});
  }
  return res.status(400).json({ok:false,error:'Use sign-up or sign-in.'});
 }catch(error){
  const status=error.statusCode||500;
  return res.status(status).json({ok:false,code:error.code||(status===409?'ACCOUNT_EXISTS':status===401?'INVALID_CREDENTIALS':'AUTH_FAILED'),error:status<500||error.code==='EMAIL_NOT_CONFIGURED'?error.message:'The account service could not complete the request.'});
 }
};
