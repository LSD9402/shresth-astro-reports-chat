'use strict';
const db=require('./_database');
const {requireFeature}=require('./_plans');
const {calculateChartFromBirthInput,ChartInputError}=require('../../src/chart-service');
const {fingerprintReportChart,validateGeneratedReport}=require('../../src/report-context');
const {generateReportPdf}=require('../../src/pdf-report');
module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 const access=await requireFeature(req,res,'report.download');if(!access)return;
 const birth=req.body?.birth;const providedReport=typeof req.body?.report==='string'&&req.body.report.trim().length>0;const reportId=typeof req.body?.reportId==='string'&&req.body.reportId.trim().length>0;
 if(!birth||(!providedReport&&!reportId))return res.status(400).json({ok:false,code:'BIRTH_AND_REPORT_REQUIRED',error:'Original birth details and a completed report are required.'});
 let chart;try{chart=calculateChartFromBirthInput(birth);}
 catch(error){const status=error instanceof ChartInputError||error?.statusCode===400?400:500;return res.status(status).json({ok:false,code:'INVALID_BIRTH_DETAILS',error:status===400?error.message:'The server could not recalculate the supplied birth details.'});}
 let report='';
 if(access.user&&db.isConfigured()){
  const reportId=String(req.body?.reportId||'');
  if(!reportId)return res.status(400).json({ok:false,code:'REPORT_ID_REQUIRED',error:'A completed report ID is required for PDF export.'});
  const saved=await db.query("SELECT report_markdown,chart_hash FROM astro_report_jobs WHERE id=$1 AND user_id=$2 AND status='completed' LIMIT 1",[reportId,access.user.id]);
  if(!saved.rowCount)return res.status(404).json({ok:false,code:'REPORT_NOT_FOUND',error:'Completed report not found for this account.'});
  if(saved.rows[0].chart_hash!==fingerprintReportChart(chart))return res.status(403).json({ok:false,code:'REPORT_CHART_MISMATCH',error:'This report belongs to a different calculated chart.'});
  report=String(saved.rows[0].report_markdown||'');
 }else{
  report=typeof req.body?.report==='string'?req.body.report.trim():'';
 }
 if(!report)return res.status(400).json({ok:false,code:'REPORT_REQUIRED',error:'A completed report is required.'});
 if(Buffer.byteLength(report,'utf8')>120000)return res.status(413).json({ok:false,code:'REPORT_TOO_LARGE',error:'The report exceeds the PDF export limit.'});
 const quality=validateGeneratedReport(report,chart);
 if(!quality.valid)return res.status(422).json({ok:false,code:'REPORT_FAILED_VALIDATION',error:'The report does not pass the required chart-evidence and completeness checks. No PDF was generated.',quality});
 try{
  const pdf=await generateReportPdf({chart,report});
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition','attachment; filename="shresth-astro-report.pdf"');
  res.setHeader('Cache-Control','private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Length',String(pdf.length));
  return res.status(200).send(pdf);
 }catch(error){console.error('PDF generation failed',error?.name||'PDF_ERROR');return res.status(500).json({ok:false,code:'PDF_GENERATION_FAILED',error:'The report passed validation, but PDF generation failed. Retry after checking the export service.'});}
};
module.exports.config={maxDuration:30};
