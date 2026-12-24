'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {buildThreeDayReading,addDays,validIsoDate,houseFromSign,taraReading}=require('../src/three-day-reading');

const BIRTH={
  name:'Three Day Test',
  birthDate:'1990-01-01',
  birthTime:'06:30',
  timeAccuracy:'exact',
  place:'New Delhi, India',
  latitude:28.6139,
  longitude:77.209,
  utcOffsetMinutes:330,
  timeZone:'Asia/Kolkata'
};

test('three-day reading returns three consecutive daily transit and panchanga records',()=>{
  const reading=buildThreeDayReading(BIRTH,{startDate:'2026-12-25'});
  assert.equal(reading.days.length,3);
  assert.deepEqual(reading.days.map(day=>day.date),['2026-12-25','2026-12-26','2026-12-27']);
  for(const day of reading.days){
    assert.ok(day.moon.sign);
    assert.ok(day.moon.nakshatra);
    assert.ok(day.overview.includes('natal Moon'));
    assert.equal(day.domains.length,5);
    assert.ok(day.domains.some(domain=>domain.label==='Work and career'));
    assert.ok(day.domains.some(domain=>domain.label==='Wellbeing, routines and rest'));
    assert.ok(day.practicalAction);
    assert.ok(day.evidence.length>=5);
    assert.ok(day.transits.some(item=>item.planet==='Saturn'));
    assert.ok(day.panchanga===null||day.panchanga.tithi);
  }
});

test('three-day reading is chart-specific when the natal birth details change',()=>{
  const first=buildThreeDayReading(BIRTH,{startDate:'2026-12-25'});
  const later=buildThreeDayReading({...BIRTH,birthTime:'18:45'}, {startDate:'2026-12-25'});
  assert.notEqual(first.natal.ascendant,later.natal.ascendant);
  assert.notEqual(first.days[0].domains[0].evidence.join('|'),later.days[0].domains[0].evidence.join('|'));
});

test('unknown birth time keeps Moon-based reading and explicitly withholds Ascendant houses',()=>{
  const reading=buildThreeDayReading({...BIRTH,birthTime:null,timeAccuracy:'unknown'},{startDate:'2026-12-25'});
  assert.equal(reading.natal.ascendant,null);
  assert.ok(reading.days.every(day=>day.domains.every(domain=>/withheld/.test(domain.reading))));
  assert.ok(reading.days.every(day=>/Birth time is unknown/.test(day.mindfulOf)));
});

test('date and sign helpers validate and advance calendar days across month boundaries',()=>{
  assert.equal(validIsoDate('2026-12-31'),true);
  assert.equal(validIsoDate('2026-02-30'),false);
  assert.equal(validIsoDate('2026-2-3'),false);
  assert.equal(addDays('2026-12-31',1),'2027-01-01');
  assert.equal(houseFromSign(0,11),2);
  assert.equal(houseFromSign(3,3),1);
});

test('Tara Bala identifies supportive and effortful nine-star groups',()=>{
  assert.equal(taraReading('Ashwini','Bharani').name,'Sampat');
  assert.equal(taraReading('Ashwini','Krittika').quality,'caution');
  assert.equal(taraReading('Ashwini','Ardra').name,'Sadhaka');
});
