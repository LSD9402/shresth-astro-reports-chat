'use strict';
const crypto=require('node:crypto');
const db=require('../_database');
const mailer=require('../_mailer');
const {hashToken,issueEmailToken,makePasswordHash,passwordPolicy,verifySameOrigin}=require('../_auth');
module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 if(!db.isConfigured()||!mailer.isConfigured())return res.status(503).json({ok:false,code:'ACCOUNT_EMAIL_NOT_CONFIGURED',error:'Account email and storage services are not configured.'});
 const action=String(req.body?.action||'');
 if(action==='request-reset'){
  const email=String(req.body?.email||'').trim().toLowerCase();
  try{
   const found=await db.query('SELECT id FROM astro_users WHERE email=$1 AND email_verified=true LIMIT 1',[email]);
   if(found.rowCount){
    const token=await issueEmailToken(found.rows[0].id,'reset'),link=String(process.env.APP_BASE_URL).replace(/\\/+$/,'')+'/reset-password.html?token='+encodeURIComponent(token);
    await mailer.sendEmail({to:email,subject:'Reset your Shresth Astro password',text:'Reset your password: '+link+' . This link expires in 30 minutes.',html:'<p>Reset your Shresth Astro password.</p><p><a href="'+link+'">Reset password</a></p><p>This link expires in 30 minutes.</p>'});
   }
   return res.status(200).json({ok:true,message:'If the verified account exists, a reset link has been sent.'});
  }catch(_){return res.status(503).json({ok:false,error:'Password recovery email could not be sent.'});}
 }
 if(action==='reset-password'){
  const token=String(req.body?.token||''),password=req.body?.password;
  const policy=passwordPolicy(password);if(policy)return res.status(400).json({ok:false,error:policy});
  try{
   await db.transaction(async tx=>{
    const found=await tx.query("SELECT user_id FROM astro_email_tokens WHERE token_hash=$1 AND purpose='reset' AND expires_at>NOW() LIMIT 1",[hashToken(token)]);
    if(!found.rowCount)throw Object.assign(new Error('This reset link is invalid or has expired.'),{statusCode:400});
    const userId=found.rows[0].user_id,hashed=await makePasswordHash(password);
    await tx.query('UPDATE astro_users SET password_hash=$1,updated_at=NOW() WHERE id=$2',[hashed,userId]);
    await tx.query('DELETE FROM astro_email_tokens WHERE user_id=$1',[userId]);
    await tx.query('DELETE FROM astro_sessions WHERE user_id=$1',[userId]);
   });
   return res.status(200).json({ok:true,message:'Password changed. Sign in with your new password.'});
  }catch(error){return res.status(error.statusCode||503).json({ok:false,error:error.statusCode?error.message:'Password reset could not be completed.'});}
 }
 return res.status(400).json({ok:false,error:'Use request-reset or reset-password.'});
};
