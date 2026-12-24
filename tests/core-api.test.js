'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const calculate=require('../api/calculate');
const chat=require('../api/chat');
const report=require('../api/report');

async function invoke(handler,method,body){
  const result={statusCode:200,body:null,headers:{}};
  const res={
    status(code){result.statusCode=code;return this;},
    json(value){result.body=value;return this;},
    setHeader(name,value){result.headers[name]=value;return this;}
  };
  await handler({method,body},res);
  return result;
}

test('POST /api/calculate returns Swiss Ephemeris-aligned positions for a known fixture',async()=>{
  const result=await invoke(calculate,'POST',{
    name:'API fixture',
    birthDate:'2000-01-01',
    birthTime:'12:00',
    timeAccuracy:'exact',
    place:'New Delhi',
    latitude:28.6139,
    longitude:77.209,
    utcOffsetMinutes:0
  });
  assert.equal(result.statusCode,200);
  assert.equal(result.body.ok,true);
  const chart=result.body.chart;
  assert.equal(chart.calculation.ayanamsa,'Lahiri (Chitrapaksha)');
  assert.equal(chart.calculation.houseSystem,'Whole-sign');
  assert.ok(Math.abs(chart.calculation.ayanamsaDegrees-23.8570923537)<0.001);
  const sun=chart.positions.find(p=>p.planet==='Sun');
  const moon=chart.positions.find(p=>p.planet==='Moon');
  assert.ok(sun && moon);
  assert.ok(Math.abs(sun.siderealLongitude-256.5156971893)<0.01);
  assert.ok(Math.abs(moon.siderealLongitude-199.4705529524)<0.01);
  assert.ok(chart.ascendant);
  assert.ok(chart.positions.every(p=>p.navamsaSign));
  assert.ok(chart.dasha.periods.length>=8);
});

test('POST /api/calculate with unknown birth time withholds Ascendant and houses',async()=>{
  const result=await invoke(calculate,'POST',{
    name:'Unknown time fixture',
    birthDate:'2000-01-01',
    birthTime:null,
    timeAccuracy:'unknown',
    place:'New Delhi',
    latitude:28.6139,
    longitude:77.209,
    utcOffsetMinutes:0
  });
  assert.equal(result.statusCode,200);
  assert.equal(result.body.chart.ascendant,null);
  assert.ok(result.body.chart.positions.every(p=>p.house===null));
  assert.deepEqual(result.body.chart.yogas,[]);
  assert.ok(result.body.chart.timeWarnings.length>0);
});

test('POST /api/chat returns an explicit unavailable result until Qwen credentials are set',async()=>{
  const previous={
    gateway:process.env.AI_GATEWAY_API_KEY,
    base:process.env.QWEN_API_BASE_URL,
    key:process.env.QWEN_API_KEY
  };
  try{
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.QWEN_API_BASE_URL;
    delete process.env.QWEN_API_KEY;
    const result=await invoke(chat,'POST',{question:'Explain my Moon placement',chart:{moon:{sign:'Mesha'}}});
    assert.equal(result.statusCode,503);
    assert.equal(result.body.code,'AI_NOT_CONFIGURED');
  }finally{
    for(const [key,value] of [['AI_GATEWAY_API_KEY',previous.gateway],['QWEN_API_BASE_URL',previous.base],['QWEN_API_KEY',previous.key]]){
      if(value===undefined) delete process.env[key]; else process.env[key]=value;
    }
  }
});

test('POST /api/report requires a calculated chart',async()=>{
  const result=await invoke(report,'POST',{chart:{}});
  assert.equal(result.statusCode,400);
  assert.match(result.body.error,/calculated chart/i);
});

test('IANA timezone resolves historical standard and daylight offsets',async()=>{
  const winter=await invoke(calculate,'POST',{
    name:'Timezone winter',birthDate:'2000-01-15',birthTime:'12:00',timeAccuracy:'exact',
    place:'New York',latitude:40.7128,longitude:-74.006,utcOffsetMinutes:0,timeZone:'America/New_York'
  });
  assert.equal(winter.statusCode,200);
  assert.equal(winter.body.chart.profile.utcInstant,'2000-01-15T17:00:00.000Z');
  assert.equal(winter.body.chart.profile.utcOffsetMinutes,-300);
  assert.equal(winter.body.chart.calculation.timeZone,'America/New_York');

  const summer=await invoke(calculate,'POST',{
    name:'Timezone summer',birthDate:'2000-07-15',birthTime:'12:00',timeAccuracy:'exact',
    place:'New York',latitude:40.7128,longitude:-74.006,utcOffsetMinutes:0,timeZone:'America/New_York'
  });
  assert.equal(summer.statusCode,200);
  assert.equal(summer.body.chart.profile.utcInstant,'2000-07-15T16:00:00.000Z');
  assert.equal(summer.body.chart.profile.utcOffsetMinutes,-240);
});

test('IANA timezone rejects nonexistent and ambiguous DST wall times',async()=>{
  const base={name:'DST fixture',place:'New York',latitude:40.7128,longitude:-74.006,utcOffsetMinutes:0,timeZone:'America/New_York',timeAccuracy:'exact'};
  const nonexistent=await invoke(calculate,'POST',{...base,birthDate:'2024-03-10',birthTime:'02:30'});
  assert.equal(nonexistent.statusCode,400);
  assert.match(nonexistent.body.error,/does not exist/i);

  const ambiguous=await invoke(calculate,'POST',{...base,birthDate:'2024-11-03',birthTime:'01:30'});
  assert.equal(ambiguous.statusCode,400);
  assert.match(ambiguous.body.error,/occurs twice/i);
});

test('IANA timezone is sufficient without a redundant fixed UTC offset',async()=>{
  const result=await invoke(calculate,'POST',{
    name:'Timezone-only fixture',birthDate:'2024-07-15',birthTime:'12:00',timeAccuracy:'exact',
    place:'New York',latitude:40.7128,longitude:-74.006,timeZone:'America/New_York'
  });
  assert.equal(result.statusCode,200);
  assert.equal(result.body.chart.profile.utcInstant,'2024-07-15T16:00:00.000Z');
  assert.equal(result.body.chart.profile.utcOffsetMinutes,-240);
});
