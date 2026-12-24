'use strict';
const db=require('../_database');
const {requireUser}=require('../_auth');
module.exports=async function(req,res){
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'GET required'});
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Payment history is unavailable.'});
 const user=await requireUser(req,res);if(!user)return;
 try{
  const result=await db.query('SELECT id,plan_id AS "planId",amount_paise AS "amountPaise",status,created_at AS "createdAt",paid_at AS "paidAt" FROM astro_payment_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[user.id]);
  return res.status(200).json({ok:true,orders:result.rows});
 }catch(_){return res.status(503).json({ok:false,error:'Payment history could not be loaded.'});}
};
