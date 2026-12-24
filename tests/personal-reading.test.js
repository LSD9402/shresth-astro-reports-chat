'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {calculateChartFromBirthInput}=require('../src/chart-service');
const {buildPersonalReading}=require('../src/personal-reading');

const BIRTH={
  name:'Personal Reading Test',
  birthDate:'2000-01-01',
  birthTime:'12:00',
  timeAccuracy:'exact',
  place:'New Delhi, India',
  latitude:28.6139,
  longitude:77.209,
  utcOffsetMinutes:330,
  timeZone:'Asia/Kolkata'
};

test('personal reading answers career, money, relationship and learning topics from calculated chart evidence',()=>{
  const chart=calculateChartFromBirthInput(BIRTH,{asOf:new Date('2026-12-25T12:00:00.000Z')});
  const reading=buildPersonalReading(chart);
  assert.equal(reading.sections.length,7);
  assert.equal(reading.sections.find(item=>item.id==='career').title,'Career, work and education');
  assert.ok(reading.sections.find(item=>item.id==='wellbeing').answer.includes('not a health assessment'));
  for(const id of ['identity','career','money','relationships','growth','timing']){
    const section=reading.sections.find(item=>item.id===id);
    assert.ok(section.answer.length>120,id+' should contain chart-specific interpretation');
    assert.ok(section.evidence.length>0,id+' should include evidence');
  }
  assert.ok(reading.summary.includes(chart.ascendant.sign));
  assert.ok(reading.keyFacts.some(item=>item.startsWith('10th house:')));
});

test('unknown birth time withholds house-based interpretation instead of fabricating a Lagna',()=>{
  const chart=calculateChartFromBirthInput({...BIRTH,birthTime:null,timeAccuracy:'unknown'},{asOf:new Date('2026-12-25T12:00:00.000Z')});
  const reading=buildPersonalReading(chart);
  assert.equal(reading.sections.find(item=>item.id==='identity').evidence.some(item=>item.startsWith('Ascendant')),false);
  assert.match(reading.sections.find(item=>item.id==='career').answer,/withheld/i);
});
