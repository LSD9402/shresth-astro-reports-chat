'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),calculate=require('../server/api/calculate'),health=require('../server/api/health');
function response(){return{statusCode:200,payload:null,status(n){this.statusCode=n;return this;},json(v){this.payload=v;return this;}};}
test('calculation API rejects GET',()=>{const r=response();calculate({method:'GET'},r);assert.equal(r.statusCode,405);});
test('calculation API rejects invalid dates before astronomy',()=>{const r=response();calculate({method:'POST',body:{birthDate:'2001-02-29',birthTime:'06:30',latitude:28.6,longitude:77.2,utcOffsetMinutes:330}},r);assert.equal(r.statusCode,400);});
test('health API reports dependencies without secrets',()=>{const r=response();health({method:'GET'},r);assert.equal(r.statusCode,200);assert.equal(r.payload.ok,true);assert.equal(Object.hasOwn(r.payload,'FREELLMAPI_API_KEY'),false);});
