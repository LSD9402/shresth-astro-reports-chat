'use strict';

const { buildThreeDayReading } = require('../../src/three-day-reading');
const { ChartInputError } = require('../../src/chart-service');
const { requireFeature } = require('./_plans');
const { checkRateLimit } = require('./_rate-limit');

function todayAtLocation(timeZone) {
  const zone=typeof timeZone==='string'&&timeZone.trim()?timeZone:'UTC';
  try{
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
      timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(new Date()).filter(item=>item.type!=='literal').map(item=>[item.type,item.value]));
    return [parts.year,parts.month,parts.day].join('-');
  }catch(_){
    return new Date().toISOString().slice(0,10);
  }
}

module.exports=async function(req,res){
  if(req.method!=='POST'){
    if(res.setHeader)res.setHeader('Allow','POST');
    return res.status(405).json({ok:false,code:'METHOD_NOT_ALLOWED',error:'POST required.'});
  }
  if(!checkRateLimit(req,res,{bucket:'three-day-reading',max:12,windowMs:60*60*1000}))return;
  const access=await requireFeature(req,res,'forecast.three_day');
  if(!access)return;
  const birth=req.body?.birth;
  const startDate=String(req.body?.startDate||todayAtLocation(birth?.timeZone));
  try{
    const reading=buildThreeDayReading(birth,{startDate});
    return res.status(200).json({ok:true,reading,engine:'@prisri/jyotish 1.1.15 + astronomy-engine'});
  }catch(error){
    const status=error instanceof ChartInputError||error?.statusCode===400?400:500;
    console.error('Three-day reading failed',error?.name||'THREE_DAY_ERROR');
    return res.status(status).json({
      ok:false,
      code:status===400?'INVALID_READING_INPUT':'THREE_DAY_CALCULATION_FAILED',
      error:status===400?error.message:'The three-day transit calculation could not be completed. Check the birth details, coordinates and time zone.'
    });
  }
};
module.exports.config={maxDuration:60};
