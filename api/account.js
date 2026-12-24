'use strict';
const db=require('./_database');
const {requireUser,checkPassword,signOut,verifySameOrigin}=require('./_auth');
module.exports=async function(req,res){
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Account storage is not configured.'});
 if(req.method!=='GET'&&!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 const user=await requireUser(req,res);if(!user)return;
 if(req.method==='GET'){
  try{
   const [profiles,charts,reports,orders,entitlements]=await Promise.all([
    db.query('SELECT id,profile_name AS name,birth_data AS "birthData",created_at FROM astro_profiles WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[user.id]),
    db.query('SELECT id,profile_id AS "profileId",birth_data AS "birthData",created_at FROM astro_charts WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[user.id]),
    db.query('SELECT id,status,created_at,completed_at FROM astro_report_jobs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[user.id]),
    db.query('SELECT id,plan_id AS "planId",amount_paise AS "amountPaise",status,created_at,paid_at FROM astro_payment_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30',[user.id]),
    db.query("SELECT plan_id AS \"planId\",status,granted_at FROM astro_entitlements WHERE user_id=$1 ORDER BY granted_at DESC",[user.id])
   ]);
   return res.status(200).json({ok:true,user:{id:user.id,email:user.email,displayName:user.display_name},profiles:profiles.rows,charts:charts.rows,reports:reports.rows,orders:orders.rows,entitlements:entitlements.rows});
  }catch(_){return res.status(503).json({ok:false,error:'Account data could not be exported.'});}
 }
 if(req.method==='DELETE'){
  const confirmed=await db.query('SELECT password_hash FROM astro_users WHERE id=$1 LIMIT 1',[user.id]);
  if(!confirmed.rowCount||!await checkPassword(req.body?.password,confirmed.rows[0].password_hash))return res.status(401).json({ok:false,error:'Enter the current password to confirm account deletion.'});
  try{
   await db.query('DELETE FROM astro_users WHERE id=$1',[user.id]);
   const fakeReq={headers:{cookie:req.headers.cookie}};
   await signOut(fakeReq,res).catch(()=>{});
   res.setHeader('Set-Cookie','shresth_astro_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Secure');
   return res.status(200).json({ok:true,deleted:true});
  }catch(_){return res.status(503).json({ok:false,error:'Account deletion could not be completed.'});}
 }
 res.setHeader('Allow','GET, DELETE');
 return res.status(405).json({ok:false,error:'Method not allowed.'});
};
