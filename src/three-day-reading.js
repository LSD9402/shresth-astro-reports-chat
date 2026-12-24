'use strict';

const { calculateChartFromBirthInput, ChartInputError } = require('./chart-service');
const { HOUSE_THEMES, GRAHA_SIGNIFICATIONS } = require('./interpretation-engine');

const SIGNS = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrischika','Dhanu','Makara','Kumbha','Meena'];
const TARA_NAMES = ['Janma','Sampat','Vipat','Kshema','Pratyari','Sadhaka','Naidhana','Mitra','Parama Mitra'];
const FAVOURABLE_TARAS = new Set([2,4,6,8,9]);
const FAVOURABLE_CHANDRA_HOUSES = new Set([1,3,6,7,10,11]);
const ASPECT_OFFSETS = { Mars:[4,7,8], Jupiter:[5,7,9], Saturn:[3,7,10] };
const SIGN_THEMES = {
  Mesha:'initiative, decisions and taking the first step',
  Vrishabha:'stability, resources and patient progress',
  Mithuna:'learning, conversations and useful connections',
  Karka:'home, care and emotional steadiness',
  Simha:'confidence, visibility and creative leadership',
  Kanya:'routines, analysis and practical improvement',
  Tula:'cooperation, negotiation and balance',
  Vrischika:'research, focus and deeper problem-solving',
  Dhanu:'planning, perspective and higher learning',
  Makara:'structure, responsibility and long-term effort',
  Kumbha:'networks, systems and collective goals',
  Meena:'reflection, imagination and restoration'
};
const DAY_LORDS = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn'];
const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const FOCUS_BY_MOON_HOUSE = {
  1:'make a deliberate start and keep your priorities visible',
  2:'review spending, commitments and the way a message is delivered',
  3:'make the call, write the plan or practise the skill you have postponed',
  4:'protect time for home, rest and the practical matters that support you',
  5:'make room for learning, creative work and thoughtful decisions',
  6:'organise the workload and close one open loop at a time',
  7:'give important conversations and agreements enough attention',
  8:'slow down, verify details and avoid forcing an uncertain issue',
  9:'study, seek perspective and reconnect with a longer-term aim',
  10:'prioritise responsibilities and make progress visible',
  11:'follow up with useful contacts and turn plans into concrete next steps',
  12:'reduce unnecessary noise, review expenses and leave room to recover'
};
const DOMAIN_HOUSES = {
  work:[6,10,11,3],
  money:[2,11,8,12],
  relationships:[5,7,4],
  learning:[4,5,9,3],
  wellbeing:[1,6,8,12]
};
const DOMAIN_PLANETS = {
  work:new Set(['Sun','Mars','Mercury','Jupiter','Saturn']),
  money:new Set(['Jupiter','Venus','Mercury','Saturn']),
  relationships:new Set(['Moon','Venus','Jupiter','Mars','Saturn']),
  learning:new Set(['Mercury','Jupiter','Sun','Moon']),
  wellbeing:new Set(['Sun','Moon','Mars','Saturn'])
};

function validIsoDate(value) {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year,month,day] = text.split('-').map(Number);
  const check = new Date(Date.UTC(year,month-1,day));
  return check.getUTCFullYear()===year && check.getUTCMonth()===month-1 && check.getUTCDate()===day;
}

function addDays(isoDate, count) {
  const [year,month,day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year,month-1,day+count));
  return date.toISOString().slice(0,10);
}

function formatDate(isoDate) {
  return new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'})
    .format(new Date(isoDate+'T12:00:00.000Z'));
}

function houseFromSign(signIndex, referenceSignIndex) {
  if (!Number.isInteger(signIndex) || !Number.isInteger(referenceSignIndex)) return null;
  return ((signIndex-referenceSignIndex+12)%12)+1;
}

function aspectOffsets(planet) {
  return ASPECT_OFFSETS[planet] || [7];
}

function ordinal(number) {
  const value=Number(number), mod100=value%100;
  return value+(mod100>=11&&mod100<=13?'th':({1:'st',2:'nd',3:'rd'}[value%10]||'th'));
}

function transitDetails(position, natalAscendantSignIndex) {
  const house = houseFromSign(position.signIndex,natalAscendantSignIndex);
  return {
    planet:position.planet,sign:position.sign,signIndex:position.signIndex,
    degree:position.degreeFormatted || null,nakshatra:position.nakshatra || null,
    houseFromAscendant:house,
    aspects:house ? aspectOffsets(position.planet).map(offset=>((house+offset-2)%12)+1) : []
  };
}

function domainContacts(transits, domain) {
  const targets = DOMAIN_HOUSES[domain];
  const allowed = DOMAIN_PLANETS[domain];
  const contacts = [];
  for (const transit of transits) {
    if (!allowed.has(transit.planet) || transit.houseFromAscendant === null) continue;
    if (targets.includes(transit.houseFromAscendant)) {
      contacts.push({planet:transit.planet,sign:transit.sign,house:transit.houseFromAscendant,type:'occupies'});
    }
    for (const target of targets) {
      if (transit.aspects.includes(target)) {
        contacts.push({planet:transit.planet,sign:transit.sign,house:target,type:'aspects'});
      }
    }
  }
  return contacts.filter((item,index,array)=>array.findIndex(other=>
    other.planet===item.planet&&other.house===item.house&&other.type===item.type
  )===index);
}

function houseAnchor(chart, number) {
  const house = (chart.houses||[]).find(item=>Number(item.number)===number);
  if (!house) return null;
  const lord = (chart.positions||[]).find(item=>item.planet===house.lord);
  return {number,sign:house.sign,lord:house.lord,occupants:house.planets||[],
    lordPlacement:lord?{sign:lord.sign,house:lord.house,degree:lord.degreeFormatted}:null};
}

function describeContact(contact) {
  const verb = contact.type==='occupies'?'moves through':'casts a traditional aspect to';
  const theme = HOUSE_THEMES[contact.house] || 'this life area';
  const significations = GRAHA_SIGNIFICATIONS[contact.planet] || [];
  return contact.planet+' in '+contact.sign+' '+verb+' your natal house '+contact.house+' ('+theme+'). '+
    (significations.length?'Its traditional significations include '+significations.slice(0,2).join(' and ')+'.':'');
}

function describeDomain(chart, contacts, domain, noAscendant) {
  const targets = DOMAIN_HOUSES[domain];
  const label = domain==='work'?'Work and career':domain==='money'?'Money and resources':
    domain==='relationships'?'Relationships and agreements':domain==='wellbeing'?'Wellbeing, routines and rest':'Learning and skills';
  const anchors = targets.map(number=>houseAnchor(chart,number)).filter(Boolean);
  const anchorText = anchors.slice(0,3).map(item=>{
    const lord = item.lordPlacement
      ? item.lord+' is in '+item.lordPlacement.sign+(item.lordPlacement.house?', house '+item.lordPlacement.house:'')
      : 'lord placement unavailable';
    return 'Your natal house '+item.number+' is '+item.sign+', ruled by '+item.lord+'; '+lord+'.';
  });
  if (noAscendant) {
    return {label,reading:'Birth time was not supplied, so Ascendant-based houses are withheld. This topic is read only through the Moon and the available natal timing data.',evidence:[]};
  }
  const contactText = contacts.slice(0,3).map(describeContact);
  let reading;
  if (contactText.length) {
    reading=contactText.join(' ')+
      ' Use this as a prompt to organise the relevant conversation or task; it is not a prediction of a guaranteed event.';
  } else {
    reading='No direct major-planet occupation or traditional aspect to the selected natal houses was returned for this noon snapshot. '+
      'The natal house and lord placements remain the more stable background; use the day for steady follow-through rather than expecting a sudden turning point.';
  }
  if (anchorText.length) reading+=' Natal context: '+anchorText.join(' ');
  return {label,reading,evidence:[...contactText,...anchorText]};
}

function panchangaSummary(value) {
  if (!value || value.error) return null;
  return {
    tithi:value.tithi?.name||null,
    nakshatra:value.nakshatra?.name||null,
    nakshatraPada:value.nakshatra?.pada||null,
    yoga:value.yoga?.name||null,
    karana:value.karana||null,
    vara:value.vara?.name||null,
    paksha:value.paksha||null,
    masa:value.masa?.name||null,
    sunrise:value.sunrise||null,
    sunset:value.sunset||null,
    basis:value.basis||'Local sunrise-anchored Panchanga'
  };
}

function taraReading(natalNakshatra, transitNakshatra) {
  const names = require('./vedic-core').NAKSHATRAS;
  const natalIndex=names.indexOf(natalNakshatra);
  const transitIndex=names.indexOf(transitNakshatra);
  if(natalIndex<0||transitIndex<0)return {name:null,quality:'unavailable',count:null};
  const count=((transitIndex-natalIndex+27)%27)%9+1;
  return {name:TARA_NAMES[count-1],quality:FAVOURABLE_TARAS.has(count)?'supportive':[3,5,7].includes(count)?'caution':'reflective',count};
}

function buildDailyDay(natalChart,birthInput,isoDate,asOf) {
  const transitBirth={
    ...birthInput,birthDate:isoDate,birthTime:'12:00',timeAccuracy:'exact'
  };
  const transitChart=calculateChartFromBirthInput(transitBirth,{asOf});
  const natalMoon=(natalChart.positions||[]).find(item=>item.planet==='Moon');
  const transitMoon=(transitChart.positions||[]).find(item=>item.planet==='Moon');
  if(!natalMoon||!transitMoon)throw new Error('A calculated natal and transit Moon are required for the 3-day reading.');
  const natalAscendantSignIndex=natalChart.ascendant?.signIndex;
  const transit=natalChart.positions?transitChart.positions.map(item=>transitDetails(item,natalAscendantSignIndex)):[];
  const moonHouse=houseFromSign(transitMoon.signIndex,natalMoon.signIndex);
  const chandraQuality=moonHouse===null?'unavailable':FAVOURABLE_CHANDRA_HOUSES.has(moonHouse)?'supportive':'reflective';
  const tara=taraReading(natalMoon.nakshatra,transitMoon.nakshatra);
  const positive=chandraQuality==='supportive'&&tara.quality==='supportive';
  const reflective=chandraQuality==='reflective'&&tara.quality==='caution';
  const tone=positive?'Supportive emphasis':reflective?'Reflective emphasis':'Mixed emphasis';
  const signTheme=SIGN_THEMES[transitMoon.sign]||'practical priorities and personal perspective';
  const houseTheme=moonHouse?HOUSE_THEMES[moonHouse]:'Moon-sign themes';
  const moonText='The transit Moon is in '+transitMoon.sign+' ('+transitMoon.nakshatra+', Pada '+transitMoon.pada+') and '+(moonHouse?'the '+ordinal(moonHouse)+' sign from your natal Moon in '+natalMoon.sign:'the natal Moon-sign reference')+'. This brings traditional attention to '+houseTheme+'. The sign adds a tone of '+signTheme+'.';
  const dasha=natalChart.dasha?.current;
  const dashaText=dasha?.maha?'Your natal Vimshottari background is '+dasha.maha+
    (dasha.antara?' Mahadasha / '+dasha.antara+' Antardasha':' Mahadasha')+
    (dasha.mahaStart&&dasha.mahaEnd?' ('+dasha.mahaStart+' to '+dasha.mahaEnd+')':'')+'.':'A current Vimshottari period was not supplied.';
  const contacts={
    work:domainContacts(transit,'work'),
    money:domainContacts(transit,'money'),
    relationships:domainContacts(transit,'relationships'),
    learning:domainContacts(transit,'learning'),
    wellbeing:domainContacts(transit,'wellbeing')
  };
  const dayReadings=[
    describeDomain(natalChart,contacts.work,'work',!natalChart.ascendant),
    describeDomain(natalChart,contacts.money,'money',!natalChart.ascendant),
    describeDomain(natalChart,contacts.relationships,'relationships',!natalChart.ascendant),
    describeDomain(natalChart,contacts.learning,'learning',!natalChart.ascendant),
    describeDomain(natalChart,contacts.wellbeing,'wellbeing',!natalChart.ascendant)
  ];
  const panchanga=panchangaSummary(transitChart.birthPanchanga);
  const weekday=panchanga?.vara||DAY_NAMES[new Date(isoDate+'T12:00:00.000Z').getUTCDay()];
  const action=FOCUS_BY_MOON_HOUSE[moonHouse]||'keep the day structured around one clear priority';
  let watch='The Moon changes sign quickly, so treat this as a one-day snapshot rather than a fixed mood or outcome.';
  if(tara.quality==='caution')watch='Traditional Tara Bala marks this as a more effortful passage. Double-check timing and communication; avoid treating a symbolic caution as a reason for fear.';
  if(!natalChart.ascendant)watch='Birth time is unknown. This reading uses the natal Moon and available planetary positions only; no Ascendant-based houses are inferred.';
  const transitEvidence=transit.filter(item=>['Moon','Sun','Mars','Mercury','Jupiter','Venus','Saturn'].includes(item.planet))
    .map(item=>item.planet+' '+item.sign+(item.houseFromAscendant?' in natal H'+item.houseFromAscendant:'' )+
      (item.aspects.length?' aspects '+item.aspects.map(h=>'H'+h).join(', '):''));
  return {
    date:isoDate,label:formatDate(isoDate),weekday,tone,
    headline:'Focus on '+(moonHouse?'house '+moonHouse+': ':'')+houseTheme,
    overview:moonText+' '+dashaText,
    moon:{sign:transitMoon.sign,nakshatra:transitMoon.nakshatra,pada:transitMoon.pada,
      houseFromNatalMoon:moonHouse,houseTheme,chandraBala:chandraQuality,
      taraBala:tara},
    panchanga,
    domains:dayReadings,
    practicalAction:action,
    mindfulOf:watch,
    evidence:[moonText,dashaText,...transitEvidence].filter(Boolean),
    transits:transit
  };
}

function buildThreeDayReading(birthInput,options={}) {
  if(!birthInput||typeof birthInput!=='object')throw new ChartInputError('Birth details are required for a personal 3-day reading.');
  const startDate=String(options.startDate||'');
  if(!validIsoDate(startDate))throw new ChartInputError('Choose a valid start date for the 3-day reading (YYYY-MM-DD).');
  const asOf=new Date(startDate+'T12:00:00.000Z');
  const natalChart=calculateChartFromBirthInput(birthInput,{asOf});
  const days=[0,1,2].map(offset=>buildDailyDay(natalChart,birthInput,addDays(startDate,offset),new Date(Date.UTC(
    Number(addDays(startDate,offset).slice(0,4)),
    Number(addDays(startDate,offset).slice(5,7))-1,
    Number(addDays(startDate,offset).slice(8,10)),
    12,0,0
  ))));
  return {
    reportType:'Personal three-day Vedic transit reading',
    generatedAt:new Date().toISOString(),
    startDate,
    location:{place:birthInput.place||null,timeZone:birthInput.timeZone||null,latitude:Number(birthInput.latitude),longitude:Number(birthInput.longitude)},
    natal:{ascendant:natalChart.ascendant?.sign||null,moonSign:natalChart.moon.sign,
      nakshatra:natalChart.moon.nakshatra,currentDasha:natalChart.dasha?.current||null},
    days,
    method:{
      calculation:'Sidereal Lahiri/Chitrapaksha; three daily transit snapshots at 12:00 local chart-location time.',
      framework:'Moon transit from natal Moon, transit houses from natal Ascendant, traditional graha aspects, sunrise-anchored Panchanga and natal Vimshottari background.',
      limitations:[
        'These are traditional symbolic interpretations, not scientifically validated forecasts or guaranteed events.',
        'The daily snapshot uses noon at the birth-chart location. A current residential location has not been supplied.',
        'When birth time is unknown, Ascendant-based house and divisional interpretations are withheld.',
        'Wellbeing themes are symbolic and do not diagnose illness or replace medical care.',
      'No medical, legal or investment outcomes are predicted.'
      ]
    }
  };
}

module.exports={buildThreeDayReading,validIsoDate,addDays,houseFromSign,transitDetails,domainContacts,taraReading,ordinal};
