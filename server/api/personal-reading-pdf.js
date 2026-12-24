'use strict';

const { requireFeature } = require('./_plans');
const { checkRateLimit } = require('./_rate-limit');
const { calculateChartFromBirthInput, ChartInputError } = require('../../src/chart-service');
const { buildPersonalReading } = require('../../src/personal-reading');
const { generateReportPdf } = require('../../src/pdf-report');

function toMarkdown(reading) {
  const facts=(reading.keyFacts||[]).map(item=>'- '+item).join('\n');
  const sections=(reading.sections||[]).map(section=>{
    const evidence=(section.evidence||[]).length
      ? '\n\n**Chart evidence**\n\n'+section.evidence.map(item=>'- '+item).join('\n')
      : '';
    return '## '+section.title+'\n\n'+section.answer+evidence;
  }).join('\n\n');
  const limitations=(reading.method?.limitations||[]).map(item=>'- '+item).join('\n');
  return '# '+reading.title+'\n\n'+reading.summary+'\n\n## Your chart at a glance\n\n'+facts+
    '\n\n'+sections+'\n\n## Calculation method and limitations\n\n'+
    (reading.method?.engine||'Pinned Jyotisha calculation engine')+' · '+
    (reading.method?.zodiac||'Sidereal')+' · '+
    (reading.method?.ayanamsa||'Lahiri')+' · '+
    (reading.method?.houseSystem||'Whole-sign')+
    '\n\n'+limitations;
}

module.exports=async function(req,res){
  if(req.method!=='POST'){
    if(res.setHeader)res.setHeader('Allow','POST');
    return res.status(405).json({ok:false,code:'METHOD_NOT_ALLOWED',error:'POST required.'});
  }
  if(!checkRateLimit(req,res,{bucket:'personal-reading-pdf',max:10,windowMs:60*60*1000}))return;
  const access=await requireFeature(req,res,'report.download');
  if(!access)return;
  try{
    const chart=calculateChartFromBirthInput(req.body?.birth||{});
    const reading=buildPersonalReading(chart);
    const pdf=await generateReportPdf({chart,report:toMarkdown(reading)});
    res.setHeader('Content-Type','application/pdf');
    res.setHeader('Content-Disposition','attachment; filename="shresth-astro-personal-reading.pdf"');
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Length',String(pdf.length));
    return res.status(200).send(pdf);
  }catch(error){
    if(error instanceof ChartInputError||error?.statusCode===400){
      return res.status(400).json({ok:false,code:'INVALID_BIRTH_DETAILS',error:error.message});
    }
    console.error('Personal reading PDF failed',error?.name||'PDF_ERROR');
    return res.status(500).json({ok:false,code:'PERSONAL_PDF_FAILED',error:'The personal reading PDF could not be generated. Check the birth details and try again.'});
  }
};
module.exports.config={maxDuration:30};
