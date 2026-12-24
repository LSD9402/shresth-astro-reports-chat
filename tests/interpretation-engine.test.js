'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {buildInterpretationEvidence}=require('../src/interpretation-engine');

function chartFixture() {
  const signs=['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrischika','Dhanu','Makara','Kumbha','Meena'];
  return {
    houses:signs.map((sign,index)=>({
      number:index+1,sign,lord:['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'][index],
      planets:index===0?['Sun']:[],wholeSignHouse:index+1
    })),
    positions:[
      {planet:'Sun',sign:'Mesha',degreeFormatted:'10° 00\' 00"',house:1,dignity:'exalted',isRetrograde:false,isCombust:false,nakshatra:'Ashwini',pada:4,nakshatraLord:'Ketu',navamsaSign:'Simha'},
      {planet:'Mars',sign:'Makara',degreeFormatted:'05° 00\' 00"',house:10,dignity:'exalted',isRetrograde:false,isCombust:false,nakshatra:'Uttara Ashadha',pada:2,nakshatraLord:'Sun',navamsaSign:'Vrishabha'},
      {planet:'Moon',sign:'Karka',degreeFormatted:'12° 00\' 00"',house:4,dignity:'own',isRetrograde:false,isCombust:false,nakshatra:'Pushya',pada:3,nakshatraLord:'Saturn',navamsaSign:'Karka'}
    ],
    vargas:{d9:{key:'d9',name:'D9 Navamsha',traditionalDomain:'Dharma',planets:{Sun:{sign:'Simha',house:1},Mars:{sign:'Vrishabha',house:10}}}},
    grahaDrishti:{planets:[{planet:'Mars',aspects:[{house:1,type:'special'}]}]},
    dasha:{periods:[]},
    birthPanchanga:{tithi:{name:'Shukla Panchami'}},
    limitations:[],timeWarnings:[]
  };
}

test('house lord evidence traces each lord to its computed planet placement',()=>{
  const evidence=buildInterpretationEvidence(chartFixture());
  const first=evidence.houseLordship.find(item=>item.house===1);
  assert.equal(first.sign,'Mesha');
  assert.equal(first.signLord,'Mars');
  assert.equal(first.lordPlacement.sign,'Makara');
  assert.equal(first.lordPlacement.house,10);
  assert.equal(first.classicalTheme.includes('identity'),true);
});

test('graha evidence combines supplied facts with bounded traditional reference meanings',()=>{
  const evidence=buildInterpretationEvidence(chartFixture());
  const sun=evidence.grahaEvidence.find(item=>item.planet==='Sun');
  assert.equal(sun.signAttributes.element,'Fire');
  assert.equal(sun.house,1);
  assert.ok(sun.naturalSignifications.includes('identity and authority'));
  assert.equal(sun.vargaPlacements[0].chart,'d9');
  assert.match(evidence.interpretationBoundary,/not a prediction/i);
});

test('aspect evidence is mapped from computed aspects without inventing new aspects',()=>{
  const evidence=buildInterpretationEvidence(chartFixture());
  assert.deepEqual(evidence.houseLordship[0].aspects,[{planet:'Mars',aspectType:'special'}]);
  assert.equal(evidence.houseLordship[1].aspects.length,0);
});
