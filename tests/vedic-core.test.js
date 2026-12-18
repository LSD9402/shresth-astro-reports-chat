'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),c=require('../src/vedic-core');
test('angle wrapping',()=>{assert.equal(c.wrap360(-10),350);assert.equal(c.wrap360(370),10);});
test('rasi and Nakshatra divisions',()=>{assert.equal(c.signFromLongitude(45).name,'Vrishabha');const n=c.nakshatraFromLongitude(0);assert.equal(n.name,'Ashwini');assert.equal(n.pada,1);assert.equal(n.lord,'Ketu');});
test('Navamsa maps within twelve signs',()=>{const d=c.navamsaSign(0);assert.equal(d.name,'Mesha');assert.ok(d.index>=0&&d.index<12);});
test('Vimshottari starts from birth Nakshatra lord',()=>{const b=new Date('2000-01-01T00:00:00Z'),d=c.vimshottariTimeline(0,b,b);assert.equal(d.periods.length,9);assert.equal(d.periods[0].lord,'Ketu');assert.equal(d.periods[0].subPeriods.length,9);});
test('first Antardasha balance is clipped to birth',()=>{const b=new Date('2000-01-01T00:00:00Z'),d=c.vimshottariTimeline(4,b,b);assert.equal(d.periods[0].subPeriods[0].lord,'Moon');assert.equal(d.periods[0].subPeriods[0].start,'2000-01-01');assert.ok(Math.abs(d.balanceAtBirthYears-4.9)<.0001);});
