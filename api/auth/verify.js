'use strict';
const db=require('../_database');
const {verifyEmail}=require('../_auth');
module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Account storage is unavailable.'});
 try{
  await verifyEmail(req.body?.token,res);
  return res.status(200).json({ok:true,verified:true,message:'Email verified. Your session is now active.'});
 }catch(error){return res.status(error.statusCode||503).json({ok:false,code:error.code||'EMAIL_VERIFICATION_FAILED',error:error.statusCode?error.message:'Email verification could not be completed.'});}
};
