'use strict';
const crypto=require('node:crypto');
const db=require('./_database');
const {verifySameOrigin}=require('./_auth');
const {requireFeature}=require('./_plans');
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 if(!db.isConfigured())return res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Saved charts require persistent account storage.'});
 const access=await requireFeature(req,res,'history.view');if(!access)return;
 let chart;try{chart=calculateChartFromBirthInput(req.body?.birth);}
 catch(error){const status=error instanceof ChartInputError||error.statusCode===400?400:500;return res.status(status).json({ok:false,error:status===400?error.message:'Chart calculation failed.'});}
 const profileId=String(req.body?.profileId||'')||null;
 if(profileId){const owner=await db.query('SELECT id FROM astro_profiles WHERE id=$1 AND user_id=$2',[profileId,access.user.id]);if(!owner.rowCount)return res.status(404).json({ok:false,error:'Saved profile not found.'});}
 try{
  const id=crypto.randomUUID();
  await db.query('INSERT INTO astro_charts (id,user_id,profile_id,birth_data,chart_data) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb)',[id,access.user.id,profileId,JSON.stringify(req.body.birth),JSON.stringify(chart)]);
  return res.status(201).json({ok:true,chartId:id,message:'Chart saved to your account.'});
 }catch(_){return res.status(503).json({ok:false,error:'The chart could not be saved.'});}
};
