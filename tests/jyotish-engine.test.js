'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {computeVedicChart}=require('../src/jyotish-engine');

const fixtures=[
  {date:'1998-05-15T09:00:00.000Z',lat:25.872,lon:82.685,ayanamsa:23.83429380902146,ascendant:156.6853636159238,planets:{Sun:30.505618590144298,Moon:253.77101427106481,Mercury:6.574109830812474,Venus:349.3043257609376,Mars:29.882974843294217,Jupiter:328.31625888763307,Saturn:3.458355764853662,Rahu:132.77728703009367}},
  {date:'2000-01-01T12:00:00.000Z',lat:28.6139,lon:77.209,ayanamsa:23.857092353708822,ascendant:76.33809052204623,planets:{Sun:256.51569718931427,Moon:199.47055295238047,Mercury:248.0360525214584,Venus:217.7125758401396,Mars:304.11009083249115,Jupiter:1.3998078233926976,Saturn:16.542416469972864,Rahu:101.18742357058703}},
  {date:'2026-11-04T00:00:00.000Z',lat:-33.8688,lon:151.2093,ayanamsa:24.232046468994213,ascendant:272.89652545527224,planets:{Sun:197.34520929177134,Moon:134.47996078619374,Mercury:198.73179606815026,Venus:180.66441541253218,Mars:115.88341312669182,Jupiter:120.44296088117676,Saturn:344.8682818057704,Rahu:301.6803673436475}}
];
const distance=(a,b)=>Math.abs(((a-b+540)%360)-180);
function chartFor(f){
  return computeVedicChart({
    name:'Reference fixture',
    birthDate:f.date.slice(0,10),
    birthTime:'12:00',
    timeAccuracy:'exact',
    latitude:f.lat,
    longitude:f.lon,
    utcOffsetMinutes:0,
    utcInstant:f.date,
    place:'Reference fixture'
  },{asOf:new Date('2026-12-24T00:00:00.000Z')});
}
test('matches committed Swiss Ephemeris Lahiri/mean-node reference fixtures',()=>{
  for(const fixture of fixtures){
    const chart=chartFor(fixture);
    assert.ok(Math.abs(chart.calculation.ayanamsaDegrees-fixture.ayanamsa)<0.001,
      'ayanamsa outside 0.001 degree for '+fixture.date);
    assert.ok(distance(chart.ascendant ? chart.ascendant.signIndex*30+chart.ascendant.degreeInSign : NaN,fixture.ascendant)<0.01,
      'Ascendant outside 0.01 degree for '+fixture.date);
    for(const [planet,expected] of Object.entries(fixture.planets)){
      const actual=chart.positions.find(p=>p.planet===planet);
      assert.ok(actual,'missing planet '+planet);
      assert.ok(distance(actual.siderealLongitude,expected)<0.01,
        planet+' outside 0.01 degree for '+fixture.date);
    }
    assert.equal(chart.calculation.ayanamsa,'Lahiri (Chitrapaksha)');
    assert.equal(chart.calculation.houseSystem,'Whole-sign');
    assert.ok(chart.dasha.periods.length>=8);
  }
});
const expandedReference = require('./fixtures/swisseph-expanded.json');

test('matches 30 additional independent Swiss Ephemeris Moshier reference charts',()=>{
  assert.equal(expandedReference.fixtures.length,30);
  for(const fixture of expandedReference.fixtures){
    const chart=chartFor(fixture);
    assert.ok(Math.abs(chart.calculation.ayanamsaDegrees-fixture.ayanamsa)<expandedReference.tolerancesDegrees.ayanamsa,
      'ayanamsa mismatch for '+fixture.date);
    const asc=chart.ascendant.signIndex*30+chart.ascendant.degreeInSign;
    assert.ok(distance(asc,fixture.ascendant)<expandedReference.tolerancesDegrees.ascendant,
      'Ascendant mismatch for '+fixture.date+' at '+fixture.lat+','+fixture.lon);
    for(const [planet,expected] of Object.entries(fixture.planets)){
      const actual=chart.positions.find(item=>item.planet===planet);
      assert.ok(actual,'missing '+planet+' for '+fixture.date);
      assert.ok(distance(actual.siderealLongitude,expected)<expandedReference.tolerancesDegrees.planetaryLongitude,
        planet+' mismatch for '+fixture.date+': '+actual.siderealLongitude+' vs '+expected);
    }
  }
});

test('unknown birth time withholds lagna, houses and yogas',()=>{
  const f=fixtures[1];
  const chart=computeVedicChart({
    name:'Unknown time fixture',birthDate:'2000-01-01',birthTime:null,timeAccuracy:'unknown',
    latitude:f.lat,longitude:f.lon,utcOffsetMinutes:0,utcInstant:'2000-01-01T12:00:00.000Z'
  },{asOf:new Date('2026-12-24T00:00:00.000Z')});
  assert.equal(chart.ascendant,null);
  assert.ok(chart.positions.every(p=>p.house===null));
  assert.deepEqual(chart.yogas,[]);
  assert.equal(chart.yogaAssessment.status,'withheld_unknown_birth_time');
  assert.ok(chart.timeWarnings.length>0);
});
test('exact birth time includes sunrise-anchored birth Panchanga observables',()=>{
  const chart=chartFor(fixtures[1]);
  assert.ok(chart.birthPanchanga);
  assert.ok(chart.birthPanchanga.tithi?.name);
  assert.ok(chart.birthPanchanga.nakshatra?.name);
  assert.ok(chart.birthPanchanga.yoga?.name);
  assert.ok(chart.birthPanchanga.vara?.name);
  assert.equal(chart.birthPanchanga.provisional,false);
});

test('expanded chart payload exposes the full 20-chart varga set and supporting Jyotish systems',()=>{
  const chart=chartFor(fixtures[1]);
  assert.equal(Object.keys(chart.vargas).length,20);
  for(const key of ['d1','d2','d3','d4','d5','d6','d7','d8','d9','d10','d11','d12','d16','d20','d24','d27','d30','d40','d45','d60']){
    assert.ok(chart.vargas[key], 'missing '+key);
    assert.equal(Object.keys(chart.vargas[key].planets).length,9);
  }
  assert.equal(chart.houses.length,12);
  assert.ok(chart.houses.every(h=>h.lord && h.sign));
  assert.ok(chart.houses.every(h=>h.planets.every(name=>['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].includes(name))));
  assert.ok(chart.vargas.d9.planets.Sun.sign);
  assert.ok(chart.grahaDrishti);
  assert.ok(chart.ashtakavarga);
  assert.ok(chart.dasha.periods[0].subPeriods.length>0);
  assert.ok(JSON.stringify(chart).length<60000,'chart payload exceeds the API context budget');
});

test('unknown birth time withholds time-dependent varga lagnas and strength systems',()=>{
  const f=fixtures[1];
  const chart=computeVedicChart({
    name:'Unknown varga time',birthDate:'2000-01-01',birthTime:null,timeAccuracy:'unknown',
    latitude:f.lat,longitude:f.lon,utcOffsetMinutes:0,utcInstant:'2000-01-01T12:00:00.000Z'
  },{asOf:new Date('2026-12-24T00:00:00.000Z')});
  assert.equal(chart.vargas.d9.ascendant,null);
  assert.equal(chart.vargas.d10.ascendant,null);
  assert.equal(chart.grahaDrishti,null);
  assert.equal(chart.ashtakavarga,null);
  assert.equal(chart.chalit,null);
  assert.equal(chart.arudhaPadas,null);
  assert.equal(chart.birthPanchanga,null);
});

test('D1, D9 and Vimshottari outputs are internally populated',()=>{
  const chart=chartFor(fixtures[0]);
  assert.equal(chart.positions.length,9);
  assert.ok(chart.positions.every(p=>p.navamsaSign));
  assert.ok(chart.moon.nakshatra);
  assert.equal(chart.yogaAssessment.status,'evaluated');
  assert.ok(chart.yogaAssessment.message);
  assert.ok(chart.dasha.birthMahadashaLord);
  assert.ok(chart.dasha.current===null || chart.dasha.current.maha);
  for(const p of chart.dasha.periods) assert.ok(p.start && p.end && p.durationYears>0);
});
