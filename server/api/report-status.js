'use strict';
const {getReportJob}=require('./_ai-engine');
const db=require('./_database');
const {requireFeature}=require('./_plans');
const {checkRateLimit}=require('./_rate-limit');
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
const {fingerprintReportChart,validateGeneratedReport}=require('../../src/report-context');

module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!checkRateLimit(req,res,{bucket:'report-status',max:90,windowMs:60*1000}))return;
 const access=await requireFeature(req,res,'report.generate');if(!access)return;
 const jobId=typeof req.body?.jobId==='string'?req.body.jobId:'';
 if(!/^[a-f0-9]{48}$/.test(jobId))return res.status(400).json({ok:false,code:'INVALID_JOB_ID',error:'A valid report job ID is required.'});
 let chart,chartHash;
 try{chart=calculateChartFromBirthInput(req.body?.birth);chartHash=fingerprintReportChart(chart);}
 catch(error){const status=error instanceof ChartInputError||error?.statusCode===400?400:500;return res.status(status).json({ok:false,code:'INVALID_BIRTH_DETAILS',error:status===400?error.message:'The server could not recalculate the supplied birth details.'});}
 let reportRow=null;
 try{
  if(access.user&&db.isConfigured()){
   const owned=await db.query('SELECT id,chart_hash,status FROM astro_report_jobs WHERE colab_job_id=$1 AND user_id=$2 LIMIT 1',[jobId,access.user.id]);
   if(!owned.rowCount)return res.status(404).json({ok:false,code:'REPORT_JOB_NOT_FOUND',error:'Report job not found for this account.'});
   reportRow=owned.rows[0];
   if(reportRow.chart_hash!==chartHash)return res.status(403).json({ok:false,code:'REPORT_JOB_CHART_MISMATCH',error:'This report job was created for different birth-chart data.'});
  }
  const job=await getReportJob(jobId);
  if(job?.metadata?.chartHash!==chartHash)return res.status(403).json({ok:false,code:'REPORT_JOB_CHART_MISMATCH',error:'This report job was created for different birth-chart data.'});
  if(job.status==='queued'||job.status==='running'){
   if(access.user&&db.isConfigured())await db.query('UPDATE astro_report_jobs SET status=$1 WHERE id=$2',[job.status,reportRow.id]);
   return res.status(202).json({ok:true,status:job.status,jobId,reportId:reportRow?.id||null});
  }
  if(job.status==='failed'){
   if(access.user&&db.isConfigured())await db.query("UPDATE astro_report_jobs SET status='failed' WHERE id=$1",[reportRow.id]);
   return res.status(502).json({ok:false,status:'failed',jobId,code:job.error?.code||'STRATA_JOB_FAILED',error:job.error?.message||'The Strata report job failed inside the Colab runtime.'});
  }
  if(job.status!=='completed'||typeof job.result?.answer!=='string'||!job.result.answer.trim())return res.status(502).json({ok:false,code:'INVALID_STRATA_JOB_RESULT',error:'The Colab runtime returned an invalid report-job result.'});
  const quality=validateGeneratedReport(job.result.answer,chart);
  if(!quality.valid)return res.status(502).json({ok:false,code:'INCOMPLETE_REPORT',error:'Strata returned an incomplete report. No partial or canned report was displayed.',quality});
  if(access.user&&db.isConfigured()){
   await db.query("UPDATE astro_report_jobs SET status='completed',report_markdown=$1,completed_at=NOW() WHERE id=$2",[job.result.answer,reportRow.id]);
   await db.query("INSERT INTO astro_usage_events (id,user_id,feature,units,metadata) VALUES ($1,$2,'report.generate',1,$3::jsonb)",[require('node:crypto').randomUUID(),access.user.id,JSON.stringify({jobId,wordCount:quality.wordCount})]);
  }
  return res.status(200).json({ok:true,status:'completed',jobId,reportId:reportRow?.id||null,report:job.result.answer,engine:'Google Colab GPU via Strata',model:job.result.model,usage:job.result.usage,quality});
 }catch(error){
  console.error('Report job status failure',error?.code||'STRATA_JOB_STATUS_ERROR');
  const status=error?.code==='AI_NOT_CONFIGURED'?503:error?.code==='STRATA_TIMEOUT'?504:error?.status===404?410:error?.status===429?429:502;
  return res.status(status).json({ok:false,code:error?.code||'STRATA_JOB_STATUS_ERROR',error:error?.message&&['AI_NOT_CONFIGURED','STRATA_TIMEOUT','STRATA_UNREACHABLE','STRATA_UPSTREAM_ERROR'].includes(error.code)?error.message:'The report status could not be retrieved from the Colab runtime.'});
 }
};
module.exports.config={maxDuration:30};
