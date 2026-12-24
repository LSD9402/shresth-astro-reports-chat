'use strict';
const db=require('./_database');
const {requireFeature}=require('./_plans');
module.exports=async function(req,res){
 if(req.method!=='GET')return res.status(405).json({ok:false,error:'GET required'});
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Saved history is not configured.'});
 const access=await requireFeature(req,res,'history.view');if(!access)return;
 try{
  const [charts,reports,messages]=await Promise.all([
   db.query('SELECT id,profile_id AS "profileId",birth_data AS "birthData",created_at FROM astro_charts WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[access.user.id]),
   db.query('SELECT id,profile_id AS "profileId",status,created_at,completed_at FROM astro_report_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[access.user.id]),
   db.query('SELECT conversation_id AS "conversationId",MAX(created_at) AS "lastMessageAt",COUNT(*)::int AS "messageCount" FROM astro_chat_messages WHERE user_id=$1 GROUP BY conversation_id ORDER BY MAX(created_at) DESC LIMIT 30',[access.user.id])
  ]);
  return res.status(200).json({ok:true,charts:charts.rows,reports:reports.rows,conversations:messages.rows});
 }catch(_){return res.status(503).json({ok:false,error:'Saved history could not be loaded.'});}
};
