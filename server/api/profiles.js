'use strict';
const crypto=require('node:crypto');
const db=require('./_database');
const {verifySameOrigin}=require('./_auth');
const {requireFeature}=require('./_plans');
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
function normalizeProfile(value){
 const birth=value&&typeof value==='object'?{...value}:{};
 const name=String(birth.name||'').trim();
 if(!name||name.length>100)throw Object.assign(new Error('A profile name up to 100 characters is required.'),{statusCode:400});
 try{calculateChartFromBirthInput(birth);}catch(error){if(error instanceof ChartInputError||error.statusCode===400)throw Object.assign(new Error(error.message),{statusCode:400});throw error;}
 delete birth.profileId;return {name,birth};
}
module.exports=async function(req,res){
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Persistent profile storage is not configured.'});
 if(req.method!=='GET'&&!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 const access=await requireFeature(req,res,'profiles.save');if(!access)return;
 const user=access.user;
 try{
  if(req.method==='GET'){
   const result=await db.query('SELECT id,profile_name AS name,birth_data AS "birthData",created_at,updated_at FROM astro_profiles WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100',[user.id]);
   return res.status(200).json({ok:true,profiles:result.rows});
  }
  if(req.method==='POST'){
   const {name,birth}=normalizeProfile(req.body);
   const result=await db.query('INSERT INTO astro_profiles (id,user_id,profile_name,birth_data) VALUES ($1,$2,$3,$4::jsonb) RETURNING id,profile_name AS name,birth_data AS "birthData",created_at,updated_at',[crypto.randomUUID(),user.id,name,JSON.stringify(birth)]);
   return res.status(201).json({ok:true,profile:result.rows[0]});
  }
  if(req.method==='PATCH'){
   const id=String(req.body?.id||''),{name,birth}=normalizeProfile(req.body?.profile||req.body);
   const result=await db.query('UPDATE astro_profiles SET profile_name=$1,birth_data=$2::jsonb,updated_at=NOW() WHERE id=$3 AND user_id=$4 RETURNING id,profile_name AS name,birth_data AS "birthData",created_at,updated_at',[name,JSON.stringify(birth),id,user.id]);
   if(!result.rowCount)return res.status(404).json({ok:false,error:'Profile not found.'});
   return res.status(200).json({ok:true,profile:result.rows[0]});
  }
  if(req.method==='DELETE'){
   const id=String(req.body?.id||'');const result=await db.query('DELETE FROM astro_profiles WHERE id=$1 AND user_id=$2',[id,user.id]);
   return res.status(200).json({ok:true,deleted:Boolean(result.rowCount)});
  }
  res.setHeader('Allow','GET, POST, PATCH, DELETE');return res.status(405).json({ok:false,error:'Method not allowed.'});
 }catch(error){
  if(error.statusCode)return res.status(error.statusCode).json({ok:false,error:error.message});
  if(error.code==='23505')return res.status(409).json({ok:false,error:'A profile with this name already exists.'});
  return res.status(503).json({ok:false,error:'Profile storage could not complete the request.'});
 }
};
