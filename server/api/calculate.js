'use strict';
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
const {requireFeature}=require('./_plans');
const {checkRateLimit}=require('./_rate-limit');
const {buildPersonalReading}=require('../../src/personal-reading');

module.exports=async function(req,res){
 if(req.method!=='POST'){if(res.setHeader)res.setHeader('Allow','POST');return res.status(405).json({ok:false,error:'POST required'});}
 if(!checkRateLimit(req,res,{bucket:'calculate',max:30,windowMs:60*1000}))return;

 // Validate and calculate before the first await. Invalid input must return
 // a clear 400 response even when account storage is not yet configured.
 let chart;
 try{
  chart=calculateChartFromBirthInput(req.body||{});
 }catch(error){
  if(error instanceof ChartInputError||error?.statusCode===400){
   return res.status(400).json({ok:false,code:'INVALID_BIRTH_DETAILS',error:error.message});
  }
  console.error('Chart calculation failed',error?.code||'CALCULATION_ERROR');
  return res.status(500).json({ok:false,error:'Calculation failed. Confirm dependencies and birth details.'});
 }

 const access=await requireFeature(req,res,'chart.d1');
 if(!access)return;

 const full=Boolean(access.betaAccess||access.features?.includes('chart.full'));
 if(!full){
  chart.vargas=chart.vargas?.d1?{d1:chart.vargas.d1}:{};
  chart.positions=(chart.positions||[]).map(({navamsaSign,...item})=>item);
  chart.dasha={birthMahadashaLord:null,balanceAtBirthYears:null,current:null,periods:[],provisional:true,accessRestricted:true};
  chart.birthPanchanga=null;chart.ashtakavarga=null;chart.grahaDrishti=null;chart.chalit=null;
  chart.arudhaPadas=null;chart.specialLagnas=null;chart.yogas=[];
  chart.yogaAssessment={status:'withheld_plan_tier',message:'Detailed rule assessment is included in Complete Vedic and Premium + Chat.'};
  chart.limitations=[...(chart.limitations||[]),'Essentials includes D1 placements and a chart summary. Daśā, Panchanga, strength systems, divisional analysis and AI features require a higher plan.'];
 }
 const personalReading=full?buildPersonalReading(chart):null;
 return res.status(200).json({ok:true,chart,personalReading,access:{features:access.features||['chart.d1'],fullChart:full,personalReadingIncluded:Boolean(personalReading)}});
};
