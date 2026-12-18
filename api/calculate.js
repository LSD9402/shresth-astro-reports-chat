'use strict';
const Astronomy = require('astronomy-engine');
const core = require('../src/vedic-core');
function ayanamsa(date) { const y=date.getUTCFullYear()+(date.getUTCMonth()+.5)/12; return 23.85675+(y-2000)*.013968; }
function meanNode(date) { const jd=date.getTime()/86400000+2440587.5,t=(jd-2451545)/36525; return core.wrap360(125.04452-1934.136261*t+.0020708*t*t+t*t*t/450000); }
function tropical(body,date) {
 if(body==='Sun') return Astronomy.SunPosition(date).elon;
 if(body==='Moon') return Astronomy.EclipticGeoMoon(date).lon;
 return Astronomy.Ecliptic(Astronomy.GeoVector(body,date,true)).elon;
}
function ascendant(date,lat,lon) {
 const theta=core.wrap360(Astronomy.SiderealTime(date)*15+lon)*Math.PI/180;
 const phi=lat*Math.PI/180,t=(date.getTime()/86400000+2440587.5-2451545)/36525;
 const eps=(23.439291-.0130042*t)*Math.PI/180;
 return core.wrap360(Math.atan2(-Math.cos(theta),Math.sin(eps)*Math.tan(phi)+Math.cos(eps)*Math.sin(theta))*180/Math.PI);
}
module.exports=function(req,res) {
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 try {
  const b=req.body||{}, [y,m,d]=String(b.birthDate||'').split('-').map(Number), [hh,mm]=String(b.birthTime||'').split(':').map(Number);
  const lat=Number(b.latitude),lon=Number(b.longitude),off=Number(b.utcOffsetMinutes);
  const accuracy=['exact','approximate','unknown'].includes(b.timeAccuracy)?b.timeAccuracy:'exact';
  if(!y||!m||!d||!Number.isFinite(hh)||!Number.isFinite(mm)||![lat,lon,off].every(Number.isFinite)) return res.status(400).json({error:'Birth date, time, coordinates and UTC offset are required.'});
  const check=new Date(Date.UTC(y,m-1,d));
  if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d||hh<0||hh>23||mm<0||mm>59) return res.status(400).json({error:'Invalid birth date or time.'});
  if(lat < -90||lat>90||lon < -180||lon>180||off < -840||off>840) return res.status(400).json({error:'Coordinates or UTC offset are out of range.'});
  const date=new Date(Date.UTC(y,m-1,d,accuracy==='unknown'?12:hh,accuracy==='unknown'?0:mm)-off*60000);
  const ay=ayanamsa(date),ascT=accuracy==='unknown'?null:ascendant(date,lat,lon),ascS=ascT===null?null:core.wrap360(ascT-ay),ascR=ascS===null?null:core.signFromLongitude(ascS);
  const bodies=[['Sun',Astronomy.Body.Sun],['Moon',Astronomy.Body.Moon],['Mars',Astronomy.Body.Mars],['Mercury',Astronomy.Body.Mercury],['Jupiter',Astronomy.Body.Jupiter],['Venus',Astronomy.Body.Venus],['Saturn',Astronomy.Body.Saturn]];
  const positions=bodies.map(([name,body])=>make(name,tropical(body,date),ay,ascR?.index));
  const rahu=core.wrap360(meanNode(date)-ay); positions.push(make('Rahu',rahu,0,ascR?.index,true),make('Ketu',core.wrap360(rahu+180),0,ascR?.index,true));
  function make(name,trop,ayan,asc,alreadySidereal=false) {
   const sid=core.wrap360(alreadySidereal?trop:trop-ayan),s=core.signFromLongitude(sid);
   return {planet:name,tropicalLongitude:alreadySidereal?null:Number(trop.toFixed(6)),siderealLongitude:Number(sid.toFixed(6)),sign:s.name,signIndex:s.index,degreeInSign:Number(s.degree.toFixed(4)),degreeFormatted:core.formatDegrees(s.degree),navamsaSign:core.navamsaSign(sid).name,house:asc===undefined?null:core.houseFromSign(s.index,asc)};
  }
  const asc=ascR?{planet:'Ascendant',isAscendant:true,sign:ascR.name,signIndex:ascR.index,degreeInSign:Number(ascR.degree.toFixed(4)),degreeFormatted:core.formatDegrees(ascR.degree),navamsaSign:core.navamsaSign(ascS).name,house:1}:null;
  const moon=positions.find(p=>p.planet==='Moon'),nak=core.nakshatraFromLongitude(moon.siderealLongitude),birth=new Date(date);
  const dasha=core.vimshottariTimeline(moon.siderealLongitude,birth,new Date());
  return res.status(200).json({ok:true,chart:{profile:{name:String(b.name||'Birth Chart').slice(0,100),birthDate:b.birthDate,birthTime:b.birthTime,timeAccuracy:accuracy,place:String(b.place||'').slice(0,120),latitude:lat,longitude:lon,utcOffsetMinutes:off,utcInstant:date.toISOString()},calculation:{engine:'Astronomy Engine + independent Vedic rules',zodiac:'Sidereal',ayanamsa:'Lahiri linear approximation',ayanamsaDegrees:Number(ay.toFixed(6)),houseSystem:'Whole-sign',nodeModel:'Mean lunar node',status:'Prototype; reference-chart validation required.'},ascendant:asc,moon:{sign:moon.sign,nakshatra:nak.name,pada:nak.pada,nakshatraLord:nak.lord},positions,yogas:asc?core.detectSimpleYogas([...positions,{...asc,signIndex:asc.signIndex}]):[],dasha,timeWarnings:accuracy==='unknown'?['Unknown time: noon placeholder used; Lagna, houses and Yogas withheld. Moon Nakshatra and Dasha may vary.']:accuracy==='approximate'?['Approximate time: Ascendant and house interpretations are provisional.']:[],limitations:['Approximate Lahiri ayanamsa and mean node.','No full Panchanga, Shadbala, Ashtakavarga or Bhava cusps.','Yoga/Dosha checks are partial and omit cancellation rules.'] }});
 } catch(e) { console.error('Chart calculation failed',e); return res.status(500).json({error:'Calculation failed. Confirm dependencies and birth details.'}); }
};
