'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class FakeElement {
  constructor(id) {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.innerHTML = '';
    this.disabled = false;
    this.listeners = {};
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      remove: (...names) => names.forEach(name => this.classes.delete(name)),
      contains: name => this.classes.has(name)
    };
    this.submitButton = { disabled:false };
  }
  addEventListener(event, callback) { this.listeners[event] = callback; }
  querySelector() { return this.submitButton; }
  scrollIntoView() {}
}

function mockChart() {
  return {
    profile:{name:'QA Profile',birthDate:'1990-01-01',birthTime:'06:30',place:'New Delhi',utcInstant:'1990-01-01T01:00:00.000Z',timeAccuracy:'exact'},
    calculation:{zodiac:'Sidereal',ayanamsa:'Lahiri linear approximation',ayanamsaDegrees:23.7,houseSystem:'Whole-sign',nodeModel:'Mean lunar node'},
    ascendant:{sign:'Mithuna',degreeInSign:5.32,degreeFormatted:'5° 19\' 12"'},
    moon:{sign:'Kumbha',nakshatra:'Dhanishta',pada:4,nakshatraLord:'Mars'},
    positions:[
      {planet:'Sun',sign:'Dhanu',signIndex:8,degreeFormatted:'16° 37\' 45"',house:7,navamsaSign:'Simha'},
      {planet:'Moon',sign:'Kumbha',signIndex:10,degreeFormatted:'3° 23\' 49"',house:9,navamsaSign:'Vrischika'},
      {planet:'Mars',sign:'Vrischika',signIndex:7,degreeFormatted:'15° 57\' 36"',house:6,navamsaSign:'Vrischika'},
      {planet:'Mercury',sign:'Makara',signIndex:9,degreeFormatted:'2° 04\' 05"',house:8,navamsaSign:'Makara'},
      {planet:'Jupiter',sign:'Mithuna',signIndex:2,degreeFormatted:'11° 29\' 34"',house:1,navamsaSign:'Makara'},
      {planet:'Venus',sign:'Makara',signIndex:9,degreeFormatted:'12° 33\' 32"',house:8,navamsaSign:'Mesha'},
      {planet:'Saturn',sign:'Dhanu',signIndex:8,degreeFormatted:'18° 10\' 00"',house:7,navamsaSign:'Karka'},
      {planet:'Rahu',sign:'Makara',signIndex:9,degreeFormatted:'9° 00\' 00"',house:8,navamsaSign:'Kanya'},
      {planet:'Ketu',sign:'Karka',signIndex:3,degreeFormatted:'9° 00\' 00"',house:2,navamsaSign:'Meena'}
    ],
    yogas:[{name:'Gaja-Kesari Yoga',basis:'Jupiter is in a kendra from the Moon.',status:'rule matched'}],
    dasha:{
      birthMahadashaLord:'Mars',balanceAtBirthYears:5.25,current:{maha:'Saturn',antara:'Mercury',mahaStart:'2024-01-01',mahaEnd:'2043-01-01'},
      periods:[{lord:'Mars',durationYears:5.25,start:'1990-01-01',end:'1995-04-01'},{lord:'Rahu',durationYears:18,start:'1995-04-01',end:'2013-04-01'}]
    },
    timeWarnings:[],
    limitations:['Ayanamsa is approximate.']
  };
}

test('frontend calculates charts but never substitutes scripted output when Qwen is unavailable', async () => {
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const script=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
  const ids=[...html.matchAll(/id="([^"]+)"/g)].map(match=>match[1]);
  const elements=Object.fromEntries([...new Set(ids)].map(id=>[id,new FakeElement(id)]));
  elements.results.classList.add('hidden');
  elements.name.value='QA Profile';elements.birthDate.value='1990-01-01';elements.birthTime.value='06:30';
  elements.place.value='New Delhi';elements.latitude.value='28.6139';elements.longitude.value='77.209';
  elements.offset.value='330';elements.accuracy.value='exact';
  let calculateCalls=0,chatCalls=0,chatPayload=null;
  const fetch=async(url,options={})=>{
    if(url==='/api/calculate'){calculateCalls++;return {ok:true,json:async()=>({ok:true,chart:mockChart()})};}
    if(url==='/api/llm-status')return {ok:false,json:async()=>({ok:false,configured:false,message:'not configured'})};
    if(url==='/api/report')return {ok:false,json:async()=>({error:'AI not configured'})};
    if(url==='/api/chat'){chatCalls++;chatPayload=JSON.parse(options.body);return {ok:false,json:async()=>({error:'AI not configured'})};}
    throw new Error('Unexpected fetch: '+url);
  };
  const document={
    getElementById:id=>elements[id]||(elements[id]=new FakeElement(id)),
    querySelectorAll:()=>[],
    createElement:()=>new FakeElement('anchor')
  };
  const window={print(){},};
  const context={document,window,fetch,console,Blob,URL,Number,String,Math,Object,JSON,Array,Error,Promise};
  vm.runInNewContext(script,context,{filename:'app.js'});
  await elements.birthForm.listeners.submit({preventDefault(){}});
  assert.equal(calculateCalls,1);
  assert.equal(elements.results.classList.contains('hidden'),false);
  assert.match(elements.rasiChart.innerHTML,/Mithuna/);
  assert.match(elements.positions.innerHTML,/Jupiter/);
  assert.match(elements.dashaTimeline.innerHTML,/Rahu/);

  await elements.generateReport.listeners.click();
  assert.equal(elements.narrative.classList.contains('hidden'),true);
  assert.match(elements.reportStatus.textContent,/REPORT NOT GENERATED/);
  assert.match(elements.reportMode.textContent,/Not generated/);

  elements.question.value='Tell me about my Moon Nakshatra';
  await elements.chatForm.listeners.submit({preventDefault(){}});
  assert.equal(chatCalls,1);
  assert.ok(chatPayload.birth);
  assert.equal(chatPayload.birth.birthDate,'1990-01-01');
  assert.equal(Object.hasOwn(chatPayload,'chart'),false);
  assert.match(elements.chatAnswer.textContent,/AI ANSWER NOT GENERATED/);
  assert.doesNotMatch(elements.chatAnswer.textContent,/Dhanishta/);

  assert.equal(html.includes('id="generateQr"'),false);
  assert.equal(html.includes('id="planId"'),false);
  assert.match(html,/CHECKOUT NOT ENABLED/);
  assert.doesNotMatch(html,/9953580047@ybl/);
});
