'use strict';

let chartData = null;
let birthInput = null;
let chatHistory = [];
let reportMarkdown = '';
let personalReadingData = null;
let currentUser=null;
let activeProfileId=null;
let activeReportId=null;
let chatConversationId=null;
let authMode='sign-in';
const $ = (id) => document.getElementById(id);
const SIGN_NAMES = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrischika','Dhanu','Makara','Kumbha','Meena'];
const SHORT_PLANETS = {Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke'};
const DEMO_PROFILE = {name:'Test Profile',birthDate:'1990-01-01',birthTime:'06:30',place:'New Delhi, India',latitude:'28.6139',longitude:'77.2090',offset:'330',timeZone:'Asia/Kolkata',accuracy:'exact'};
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setStatus(element, message, kind='') {
  element.textContent = message;
  element.classList.remove('is-error','is-success');
  if(kind) element.classList.add(kind);
}
async function postJson(url, payload) {
  const response = await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const data = await response.json().catch(()=>({error:'The server returned an unreadable response.'}));
  if(!response.ok || data.ok===false) {
    const error=new Error(data.error || data.message || 'The request could not be completed.');
    error.code=data.code||null;
    error.quality=data.quality||null;
    throw error;
  }
  return data;
}
function degreeText(degree) { return Number(degree || 0).toFixed(2)+'°'; }
function renderMarkdown(markdown) {
  const lines=String(markdown||'').replace(/\r/g,'').split('\n');
  const out=[];
  let paragraph=[],listType=null,listItems=[],tableRows=[];
  const inline=value=>safe(value)
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
    .replace(/\*(.+?)\*/g,'<em>$1</em>')
    .replace(/`([^`]+)`/g,'<code>$1</code>');
  const closeParagraph=()=>{if(paragraph.length){out.push('<p>'+inline(paragraph.join(' '))+'</p>');paragraph=[];}};
  const closeList=()=>{if(listItems.length){const tag=listType==='ol'?'ol':'ul';out.push('<'+tag+'>'+listItems.map(item=>'<li>'+inline(item)+'</li>').join('')+'</'+tag+'>');listItems=[];listType=null;}};
  const closeTable=()=>{if(tableRows.length){const rows=tableRows.filter(row=>!/^\s*\|?\s*:?-{3,}/.test(row));if(rows.length){const cells=row=>row.replace(/^\s*\|/,'').replace(/\|\s*$/,'').split('|').map(x=>x.trim());const head=cells(rows[0]);const body=rows.slice(1).map(cells);out.push('<div class="table-scroll"><table class="data-table"><thead><tr>'+head.map(x=>'<th>'+inline(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(x=>'<td>'+inline(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>');}tableRows=[];}};
  for(const raw of lines){
    const line=raw.trim();
    if(!line){closeParagraph();closeList();closeTable();continue;}
    if(line.startsWith('|')){closeParagraph();closeList();tableRows.push(line);continue;}
    closeTable();
    const heading=line.match(/^(#{1,3})\s+(.+)$/);
    if(heading){closeParagraph();closeList();const level=heading[1].length;out.push('<h'+level+'>'+inline(heading[2])+'</h'+level+'>');continue;}
    if(/^[-*]\s+/.test(line)){closeParagraph();if(listType&&listType!=='ul')closeList();listType='ul';listItems.push(line.replace(/^[-*]\s+/,''));continue;}
    if(/^\d+[.)]\s+/.test(line)){closeParagraph();if(listType&&listType!=='ol')closeList();listType='ol';listItems.push(line.replace(/^\d+[.)]\s+/,''));continue;}
    if(/^---+$/.test(line)){closeParagraph();closeList();out.push('<hr>');continue;}
    closeList();paragraph.push(line);
  }
  closeParagraph();closeList();closeTable();
  return out.join('');
}


function renderRasi(chart) {
  const holder=$('rasiChart');
  if(!chart.ascendant) {
    holder.innerHTML='<div class="empty-note">The birth time is unknown, so the Ascendant-based chart is withheld. Planetary signs are still shown in the table.</div>';
    return;
  }
  const cells=[
    {sign:0,row:1,col:1},{sign:1,row:1,col:2},{sign:2,row:1,col:3},{sign:3,row:1,col:4},
    {sign:4,row:2,col:4},{sign:5,row:3,col:4},{sign:6,row:4,col:4},
    {sign:7,row:4,col:3},{sign:8,row:4,col:2},{sign:9,row:4,col:1},
    {sign:10,row:3,col:1},{sign:11,row:2,col:1}
  ];
  const bySign={};
  chart.positions.forEach(p=>{(bySign[p.signIndex] ||= []).push(p.planet);});
  (bySign[chart.ascendant.signIndex] ||= []).unshift('Lagna');
  holder.innerHTML=cells.map(c=>{
    const labels=(bySign[c.sign]||[]).map(name=>'<span class="graha-chip">'+safe(name==='Lagna'?'Lg':SHORT_PLANETS[name]||name)+'</span>').join('');
    return '<div class="rasi-cell" style="grid-row:'+c.row+';grid-column:'+c.col+'"><span class="sign-name">'+safe(SIGN_NAMES[c.sign])+'</span><span class="sign-no">'+String(c.sign+1).padStart(2,'0')+'</span><div class="grahas">'+(labels||'<span class="sign-no">—</span>')+'</div></div>';
  }).join('')+'<div class="rasi-center"><strong>'+safe(chart.ascendant.sign)+'</strong><small>LAGNA · HOUSE 1</small></div>';
}
function renderDasha(chart) {
  const current=chart.dasha.current;
  $('currentDasha').innerHTML=current
    ? '<span>CURRENT VIMŚOTTARĪ PERIOD</span><strong>'+safe(current.maha)+' Mahādaśā</strong><small>'+
      (current.antara?safe(current.antara)+' Antardaśā':'Antardaśā unavailable')+
      (current.pratyantara?' · '+safe(current.pratyantara)+' Pratyantardaśā':'')+
      '<br>'+safe(current.mahaStart)+' to '+safe(current.mahaEnd)+'</small>'
    : '<span>DAŚĀ OVERVIEW</span><strong>'+safe(chart.dasha.birthMahadashaLord)+' at birth</strong><small>Current period is outside the available timeline or not determined.</small>';
  $('dashaTimeline').innerHTML=chart.dasha.periods.map(period=>{
    const sub=(period.subPeriods||[]).map(item=>
      '<div class="subperiod-row"><strong>'+safe(item.lord)+'</strong><span>'+safe(item.start)+' – '+safe(item.end)+'</span></div>'
    ).join('');
    return '<details class="dasha-details"><summary class="dasha-row"><strong>'+safe(period.lord)+'</strong><small>'+
      Number(period.durationYears).toFixed(2)+' years</small><time>'+safe(period.start)+' – '+safe(period.end)+'</time></summary>'+
      (sub?'<div class="subperiod-list"><span>Antardasha sequence</span>'+sub+'</div>':'')+'</details>';
  }).join('');
}
function renderYogas(chart) {
  const items=chart.yogas||[],assessment=chart.yogaAssessment||{};
  const details=items.map(item=>
    '<div class="yoga-item"><strong>'+safe(item.name)+'</strong><small>'+safe(item.category||'Rule-library indicator')+' · '+safe(item.status||'review required')+'</small><p>'+safe(item.basis||'The library did not return a detailed rule basis.')+'</p>'+
    '<p class="chart-caption">Rule-library output only. Confirm full classical conditions, cancellations and tradition-specific rules before treating this as an established Yoga or Doṣa.</p></div>'
  ).join('');
  let statusText=assessment.message||'Yoga and Doṣa assessment status was not supplied.';
  if(assessment.status==='withheld_unknown_birth_time')statusText='Assessment withheld because the birth time is unknown. '+statusText;
  else if(assessment.status==='unavailable')statusText='Assessment unavailable; an empty list must not be interpreted as no matches. '+statusText;
  else if(assessment.status==='evaluated'&&!items.length)statusText='The rule library returned no matches. This is not proof that no Yoga or Doṣa exists. '+statusText;
  $('yogaList').innerHTML=(details||'')+'<p class="empty-note">'+safe(statusText)+'</p>';
}
function renderCalculationNotes(chart) {
  const target=$('calculationNotes'),calc=chart.calculation||{};
  const metadata=[
    ['Engine',calc.engine],
    ['Zodiac',calc.zodiac],
    ['Ayanamsa',calc.ayanamsa+(calc.ayanamsaDegrees?' · '+Number(calc.ayanamsaDegrees).toFixed(6)+'°':'')],
    ['House system',calc.houseSystem],
    ['Node model',calc.nodeModel],
    ['Time zone',chart.profile?.timeZone],
    ['Resolved UTC offset',Number.isFinite(chart.profile?.utcOffsetMinutes)?(chart.profile.utcOffsetMinutes>=0?'+':'')+chart.profile.utcOffsetMinutes+' minutes':null],
    ['UTC birth instant',chart.profile?.utcInstant],
    ['Calculation timestamp',calc.calculationAsOf],
    ['Varga charts',Array.isArray(calc.vargaSet)?calc.vargaSet.join(', '):null]
  ].filter(([,value])=>value!==null&&value!==undefined&&value!=='');
  const warnings=[...(chart.timeWarnings||[]),...(chart.limitations||[])];
  target.innerHTML=
    '<div class="table-scroll"><table class="data-table"><thead><tr><th>Parameter</th><th>Value</th></tr></thead><tbody>'+
    metadata.map(([label,value])=>'<tr><td>'+safe(label)+'</td><td>'+safe(value)+'</td></tr>').join('')+
    '</tbody></table></div>'+
    (warnings.length?'<h4>Warnings and interpretation limits</h4><ul>'+warnings.map(item=>'<li>'+safe(item)+'</li>').join('')+'</ul>':'<p>No additional warnings were returned by the calculation engine.</p>');
}
function renderBirthPanchanga(chart) {
  const target=$('birthPanchanga'),p=chart.birthPanchanga;
  if(!p){
    target.innerHTML='<p class="empty-note">Birth Panchanga is unavailable or withheld because birth time is unknown.</p>';
    return;
  }
  const entries=[
    ['Tithi',p.tithi?.name],
    ['Nakshatra at sunrise',p.nakshatra?.name],
    ['Yoga',p.yoga?.name],
    ['Karana',p.karana],
    ['Vara',p.vara?.name],
    ['Paksha',p.paksha],
    ['Masa',p.masa?.name],
    ['Ritu',p.ritu],
    ['Ayana',p.ayana],
    ['Samvat',p.samvat?.samvatsara]
  ].filter(([,value])=>value);
  const timeRows=[
    ['Sunrise',p.sunrise],['Sunset',p.sunset],
    ['Tithi starts',p.tithiStart],['Tithi ends',p.tithiEnd],
    ['Nakshatra starts',p.nakshatraStart],['Nakshatra ends',p.nakshatraEnd],
    ['Yoga ends',p.yogaEnd]
  ].filter(([,value])=>value);
  target.innerHTML=
    (p.provisional?'<p class="status-line is-error">Provisional: birth time is approximate.</p>':'')+
    '<p class="chart-caption">'+safe(p.basis||'Sunrise-anchored local Panchanga')+'</p>'+
    '<div class="summary-grid panchanga-grid">'+entries.map(([label,value])=>
      '<div class="summary-card"><span>'+safe(label)+'</span><strong>'+safe(value)+'</strong></div>'
    ).join('')+'</div>'+
    (timeRows.length?'<div class="table-scroll"><table class="data-table"><thead><tr><th>Observable</th><th>Local time</th></tr></thead><tbody>'+
      timeRows.map(([label,value])=>{let formatted=value;try{formatted=new Intl.DateTimeFormat('en-IN',{timeZone:chart.profile?.timeZone||'UTC',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));}catch(_){}return '<tr><td>'+safe(label)+'</td><td>'+safe(formatted)+'</td></tr>';}).join('')+
      '</tbody></table></div>':'')+
    ((p.sunriseBasedSpecialYogas||[]).length?'<p><strong>Special sunrise Yogas:</strong> '+p.sunriseBasedSpecialYogas.map(safe).join(', ')+'</p>':'');
}
function renderVargaTable(chart,key) {
  const target=$('vargaTable'),description=$('vargaDescription');
  const varga=chart.vargas&&chart.vargas[key];
  if(!varga){target.innerHTML='<tr><td colspan="3">This divisional chart was not returned by the calculation engine.</td></tr>';return;}
  description.textContent=varga.traditionalDomain+' · '+(varga.classification==='core'?'Shodashavarga core':'Supplementary division')+
    (varga.ascendant?' · Varga Lagna: '+varga.ascendant.sign:' · Varga Lagna withheld because birth time is unknown');
  target.innerHTML=Object.entries(varga.planets||{}).map(([planet,item])=>
    '<tr><td>'+safe(planet)+'</td><td>'+safe(item.sign||'—')+'</td><td>'+(item.house?'H'+item.house:'—')+'</td></tr>'
  ).join('');
}
function renderVargaExplorer(chart) {
  const select=$('vargaSelector'),vargas=chart.vargas||{};
  const entries=Object.values(vargas);
  if(!entries.length){select.innerHTML='<option value="">No varga data returned</option>';renderVargaTable(chart,'');return;}
  select.innerHTML=entries.map(item=>'<option value="'+safe(item.key)+'">'+safe(item.name)+'</option>').join('');
  select.value=vargas.d9?'d9':entries[0].key;
  renderVargaTable(chart,select.value);
}
function renderHouseTable(chart) {
  const houses=Array.isArray(chart.houses)?chart.houses:[];
  $('houseTable').innerHTML=houses.length?houses.map(item=>
    '<tr><td>H'+safe(item.number)+'</td><td>'+safe(item.sign||'—')+'</td><td>'+safe(item.lord||'—')+'</td><td>'+safe((item.planets||[]).join(', ')||'—')+'</td></tr>'
  ).join(''):'<tr><td colspan="4">House positions are withheld because birth time is unknown.</td></tr>';
}
function renderAshtakavarga(chart) {
  const target=$('ashtakavargaSummary'),data=chart.ashtakavarga;
  if(!data){target.innerHTML='<p class="empty-note">Ashtakavarga is unavailable or withheld because birth time is unknown.</p>';return;}
  const sav=data.sarva||{};
  const rows=Array.isArray(sav.houseStrengths)?sav.houseStrengths:[];
  const grahas=Array.isArray(data.planets)?data.planets:[];
  target.innerHTML=
    '<p><strong>Sarvashtakavarga:</strong> '+safe(sav.totalBindus)+' total bindus · '+safe(sav.averageBindus)+' average per sign</p>'+
    (rows.length?'<div class="table-scroll"><table class="data-table"><thead><tr><th>House</th><th>Bindus</th><th>Strength</th></tr></thead><tbody>'+
      rows.map(item=>'<tr><td>H'+safe(item.house)+' · '+safe(item.sign||'')+'</td><td>'+safe(item.bindus)+'</td><td>'+safe(item.strength)+'</td></tr>').join('')+
      '</tbody></table></div>':'')+
    '<details><summary>Bhinnashtakavarga by Graha</summary><div class="table-scroll"><table class="data-table"><thead><tr><th>Graha</th><th>Total bindus</th></tr></thead><tbody>'+
      grahas.map(item=>'<tr><td>'+safe(item.planet)+'</td><td>'+safe(item.totalBindus)+'</td></tr>').join('')+
      '</tbody></table></div></details>';
}
function renderChart(chart, personalReading) {
  reportMarkdown = '';
  activeReportId=null;
  if($('saveProfile'))$('saveProfile').disabled=!currentUser;
  if($('saveChart'))$('saveChart').disabled=!currentUser;
  $('downloadPdf').disabled = true;
  $('resultTitle').textContent=(chart.profile.name||'Birth chart')+' · Birth chart';
  $('resultMeta').textContent=[chart.profile.birthDate,chart.profile.birthTime,chart.profile.place].filter(Boolean).join(' · ')+' · '+chart.calculation.ayanamsa+' · '+chart.calculation.houseSystem;
  $('lagnaValue').textContent=chart.ascendant?.sign||'Not set';
  $('lagnaDegree').textContent=chart.ascendant?'Ascendant '+degreeText(chart.ascendant.degreeInSign):'Birth time unknown';
  $('moonValue').textContent=chart.moon.sign;
  $('moonNak').textContent='Moon placement';
  $('nakValue').textContent=chart.moon.nakshatra;
  $('nakPada').textContent='Pada '+chart.moon.pada+' · '+chart.moon.nakshatraLord+' lord';
  const dashaAvailable=Boolean(chart.dasha && !chart.dasha.accessRestricted && chart.dasha.birthMahadashaLord);
  $('dashaValue').textContent=dashaAvailable?chart.dasha.birthMahadashaLord:'Upgrade required';
  $('dashaBalance').textContent=dashaAvailable&&Number.isFinite(Number(chart.dasha.balanceAtBirthYears))?Number(chart.dasha.balanceAtBirthYears).toFixed(2)+' years balance at birth':'Included in Complete Vedic';
  $('positions').innerHTML=chart.positions.map(p=>
    '<tr><td>'+safe(p.planet)+'</td><td>'+safe(p.sign)+'</td><td>'+safe(p.degreeFormatted)+'</td><td>'+(p.house?'<span class="house-pill">H'+p.house+'</span>':'—')+'</td><td>'+safe(p.navamsaSign)+'</td></tr>'
  ).join('');
  renderRasi(chart);renderDasha(chart);renderYogas(chart);renderVargaExplorer(chart);renderHouseTable(chart);renderAshtakavarga(chart);renderBirthPanchanga(chart);renderCalculationNotes(chart);
  const warningText=[...(chart.timeWarnings||[]),...(chart.limitations||[])];
  $('reportStatus').textContent=warningText.length?'Review the calculation notes and limitations below before interpreting the chart.':'Chart calculated. Review the method notes before relying on interpretations.';
  $('reportStatus').classList.remove('is-error','is-success');
  $('results').classList.remove('hidden');
  $('narrative').classList.add('hidden');
  $('narrative').textContent='';
  renderPersonalReading(personalReading);
  checkAI();
}
function renderPersonalReading(reading) {
  personalReadingData=reading||null;
  if($('downloadPersonalPdf'))$('downloadPersonalPdf').disabled=!personalReadingData;
  const summary=$('personalReadingSummary'),sections=$('personalReadingSections'),method=$('personalReadingMethod');
  if(!reading){
    summary.innerHTML='<p class="empty-note">The detailed personal interpretation is not included in this chart tier.</p>';
    sections.innerHTML='';
    method.textContent='';
    return;
  }
  summary.innerHTML='<p class="personal-reading-intro">'+safe(reading.summary)+'</p>'+
    '<div class="reading-keyfacts">'+(reading.keyFacts||[]).map(item=>'<span>'+safe(item)+'</span>').join('')+'</div>';
  sections.innerHTML=(reading.sections||[]).map((section,index)=>{
    const paragraphs=String(section.answer||'').split(/\n{2,}/).filter(Boolean);
    const body=paragraphs.map(paragraph=>'<p>'+safe(paragraph).replace(/\n/g,'<br>')+'</p>').join('');
    const evidence=(section.evidence||[]).map(item=>'<li>'+safe(item)+'</li>').join('');
    return '<details class="personal-reading-item" '+(index===0?'open':'')+'>'+
      '<summary><span class="reading-number">'+String(index+1).padStart(2,'0')+'</span><span>'+safe(section.title)+'</span></summary>'+
      '<div class="personal-reading-copy">'+body+
      (evidence?'<details class="reading-evidence"><summary>Chart evidence used</summary><ul>'+evidence+'</ul></details>':'')+
      '</div></details>';
  }).join('');
  method.innerHTML='<span>Calculation method</span> '+safe(reading.method?.zodiac||'Sidereal')+' · '+
    safe(reading.method?.ayanamsa||'Lahiri')+' · '+safe(reading.method?.houseSystem||'Whole-sign')+
    ' · Birth-time accuracy: '+safe(reading.method?.birthTimeAccuracy||'not supplied')+
    '<p>'+safe((reading.method?.limitations||[]).join(' '))+'</p>';
}
function renderThreeDayReading(reading) {
  $('threeDaySummary').innerHTML='<p class="personal-reading-intro">Three consecutive daily snapshots for <strong>'+
    safe(reading.location?.place||'your birth-chart location')+'</strong>. Your natal Moon is in <strong>'+
    safe(reading.natal?.moonSign)+'</strong> ('+safe(reading.natal?.nakshatra)+'). '+
    (reading.natal?.currentDasha?.maha?'Current natal period: <strong>'+safe(reading.natal.currentDasha.maha)+' Mahadasha'+
      (reading.natal.currentDasha.antara?' / '+safe(reading.natal.currentDasha.antara)+' Antardasha':'')+'</strong>.':'')+
    '</p>';
  $('threeDayGrid').innerHTML=(reading.days||[]).map((day,index)=>{
    const panchanga=day.panchanga?[
      ['Tithi',day.panchanga.tithi],['Nakshatra',day.panchanga.nakshatra],
      ['Yoga',day.panchanga.yoga],['Karana',day.panchanga.karana],['Vara',day.panchanga.vara]
    ].filter(([,value])=>value):[];
    const domains=(day.domains||[]).map(domain=>
      '<section class="forecast-domain"><h4>'+safe(domain.label)+'</h4><p>'+safe(domain.reading)+'</p>'+
      ((domain.evidence||[]).length?'<details><summary>Why this appears in your reading</summary><ul>'+
        domain.evidence.map(item=>'<li>'+safe(item)+'</li>').join('')+'</ul></details>':'')+
      '</section>'
    ).join('');
    return '<article class="forecast-day-card">'+
      '<div class="forecast-day-top"><span class="forecast-day-index">DAY '+(index+1)+'</span><span class="forecast-tone">'+safe(day.tone)+'</span></div>'+
      '<h3>'+safe(day.label)+'</h3><h4 class="forecast-headline">'+safe(day.headline)+'</h4>'+
      '<p class="forecast-overview">'+safe(day.overview)+'</p>'+
      '<div class="forecast-moon"><span>TRANSIT MOON</span><strong>'+safe(day.moon.sign)+' · '+safe(day.moon.nakshatra)+'</strong>'+
      '<small>From natal Moon: '+safe(day.moon.houseFromNatalMoon?ordinalLabel(day.moon.houseFromNatalMoon)+' sign':'not calculated')+
      ' · Chandra Bala: '+safe(day.moon.chandraBala)+' · Tara Bala: '+safe(day.moon.taraBala?.name||'unavailable')+'</small></div>'+
      (panchanga.length?'<div class="forecast-panchanga">'+panchanga.map(([label,value])=>'<span><small>'+safe(label)+'</small><strong>'+safe(value)+'</strong></span>').join('')+'</div>':'')+
      '<div class="forecast-domains">'+domains+'</div>'+
      '<div class="forecast-action"><span>USEFUL FOCUS</span><p>'+safe(day.practicalAction)+'</p></div>'+
      '<div class="forecast-caution"><span>KEEP IN MIND</span><p>'+safe(day.mindfulOf)+'</p></div>'+
      '<details class="forecast-evidence"><summary>Transit calculation evidence</summary><ul>'+(day.evidence||[]).map(item=>'<li>'+safe(item)+'</li>').join('')+'</ul></details>'+
      '</article>';
  }).join('');
  $('threeDayMethod').innerHTML='<span>How this is calculated</span> '+safe(reading.method?.calculation||'Daily sidereal transit snapshots')+
    '<p>'+safe((reading.method?.limitations||[]).join(' '))+'</p>';
}
function ordinalLabel(value) {
  const number=Number(value);
  if(!Number.isInteger(number))return String(value);
  const mod100=number%100;
  const suffix=mod100>=11&&mod100<=13?'th':({1:'st',2:'nd',3:'rd'}[number%10]||'th');
  return number+suffix;
}
async function makeThreeDayReading(options={}) {
  if(!birthInput)return;
  const button=$('generateThreeDay'),status=$('threeDayStatus');
  button.disabled=true;
  if(!options.quiet)button.textContent='Calculating…';
  setStatus(status,'Calculating daily transits and comparing them with your natal chart.');
  try{
    const startDate=$('forecastStartDate').value;
    const data=await postJson('/api/three-day',{birth:birthInput,startDate});
    renderThreeDayReading(data.reading);
    setStatus(status,'Your personal three-day reading is ready. Dates and planetary positions come from the calculation engine.','is-success');
  }catch(error){
    $('threeDayGrid').innerHTML='';
    setStatus(status,'THREE-DAY READING NOT GENERATED. '+error.message,'is-error');
  }finally{
    button.disabled=false;
    button.textContent='Read my 3 days';
  }
}
async function makeReport() {
  if(!chartData)return;
  const button=$('generateReport'),status=$('reportStatus'),output=$('narrative');
  button.disabled=true;button.textContent='Starting report…';
  output.textContent='';
  output.classList.add('hidden');
  reportMarkdown = '';
  $('downloadPdf').disabled = true;
  $('reportMode').textContent='Not generated';
  setStatus(status,'Checking the Google Colab Qwen GPU service. No report will be substituted if AI is unavailable.');
  try{
    const statusResponse=await fetch('/api/llm-status');
    const llm=await statusResponse.json().catch(()=>({message:'The AI status endpoint returned an unreadable response.'}));
    if(!statusResponse.ok||!llm.ok){
      const unavailable=new Error(llm.message||llm.error||'The configured Qwen on Colab model is not ready.');
      unavailable.code=llm.code||'QWEN_NOT_READY';
      throw unavailable;
    }

    const queued=await postJson('/api/report',{birth:birthInput,profileId:activeProfileId});
    if(!queued.jobId)throw new Error('The report service did not return a job ID.');
    const startedAt=Date.now();
    const maxWaitMs=15*60*1000;
    let data=null;
    button.textContent='Report running…';
    setStatus(status,'Report queued in Google Colab. The page will check progress without keeping one long network request open.');

    while(Date.now()-startedAt<maxWaitMs){
      await new Promise(resolve=>setTimeout(resolve,4000));
      const response=await fetch('/api/report-status',{
        method:'POST',
        headers:{'content-type':'application/json'},
        body:JSON.stringify({birth:birthInput,jobId:queued.jobId}),
        signal:AbortSignal.timeout(15000)
      });
      const statusData=await response.json().catch(()=>({error:'The report status endpoint returned an unreadable response.'}));
      if(!response.ok && response.status!==202){
        const error=new Error(statusData.error||'The report job could not be checked.');
        error.code=statusData.code||null;
        error.quality=statusData.quality||null;
        throw error;
      }
      if(statusData.status==='completed' && typeof statusData.report==='string' && statusData.report.trim()){
        data=statusData;
        break;
      }
      if(statusData.status==='failed'){
        throw new Error(statusData.error||'Qwen report generation failed.');
      }
      const elapsed=Math.floor((Date.now()-startedAt)/1000);
      setStatus(status,'Qwen is '+(statusData.status==='queued'?'waiting in the Colab inference queue':'generating the report')+
        ' · '+elapsed+' seconds elapsed. Keep this page open while the Colab runtime is connected.');
    }

    if(!data){
      throw new Error('Report polling reached the 15-minute limit. The Colab job may still be running. Check the Colab runtime before starting another report.');
    }
    reportMarkdown = data.report;
    activeReportId=data.reportId||null;
    output.innerHTML=renderMarkdown(data.report);
    output.classList.remove('hidden');
    $('downloadPdf').disabled = false;
    $('reportMode').textContent='Generated by '+(data.model||'Qwen on Colab');
    setStatus(status,'Complete report generated by Qwen · '+(data.quality?.wordCount||'—')+' words. Download the server-generated PDF when ready.','is-success');
  }catch(error){
    reportMarkdown = '';
    $('downloadPdf').disabled = true;
    output.textContent='';
    output.classList.add('hidden');
    $('reportMode').textContent='Not generated';
    let qualityDetail='';
    if(error.quality){
      const missing=(error.quality.missingHeadings||[]).join(', ')||'none';
      const short=(error.quality.shortSections||[]).map(item=>item.heading).join(', ')||'none';
      const missingAnswers=(error.quality.missingConsumerHeadings||[]).join(', ')||'none';
      const shortAnswers=(error.quality.shortConsumerSections||[]).map(item=>item.heading).join(', ')||'none';
      qualityDetail=' Completeness: '+error.quality.wordCount+'/'+error.quality.minimumWords+' words. Missing headings: '+missing+'. Sections below minimum length: '+short+'. Missing life-area answers: '+missingAnswers+'. Short life-area answers: '+shortAnswers+'.';
    }
    const code=error.code?' ['+error.code+']':'';
    const localReading=' Your calculated chart, personal interpretation and three-day transit reading remain available above; they do not require Colab.';
    const nextStep=error.code==='QWEN_UNREACHABLE'||error.code==='QWEN_UPSTREAM_ERROR'||error.code==='AI_NOT_CONFIGURED'
      ? ' The AI report service is separate from the chart engine. Restore the Colab HTTPS tunnel and confirm /api/llm-status before retrying.'
      : ' Review the report validation details and retry only after correcting the reported issue.';
    setStatus(status,'REPORT NOT GENERATED'+code+': '+error.message+qualityDetail+localReading+nextStep,'is-error');
  }finally{button.disabled=false;button.textContent='Generate AI report';}
}

async function downloadPersonalReadingPdf() {
  if(!birthInput||!personalReadingData)return;
  const button=$('downloadPersonalPdf');
  button.disabled=true;
  button.textContent='Preparing PDF…';
  try{
    const response=await fetch('/api/personal-reading-pdf',{
      method:'POST',
      headers:{'content-type':'application/json'},
      body:JSON.stringify({birth:birthInput}),
      signal:AbortSignal.timeout(30000)
    });
    if(!response.ok){
      const data=await response.json().catch(()=>({error:'Personal PDF export returned an unreadable response.'}));
      throw new Error(data.error||'Personal PDF export failed.');
    }
    const blob=await response.blob();
    if(!blob.size||blob.type!=='application/pdf')throw new Error('The server did not return a valid PDF file.');
    const url=URL.createObjectURL(blob),anchor=document.createElement('a');
    anchor.href=url;anchor.download='shresth-astro-personal-reading.pdf';anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus($('personalReadingMethod'),'Personal PDF prepared. Your download should start now.','is-success');
  }catch(error){
    setStatus($('personalReadingMethod'),'PERSONAL PDF NOT GENERATED: '+error.message,'is-error');
  }finally{
    button.disabled=false;button.textContent='Download personal PDF';
  }
}
async function downloadPdfFile() {
  if (!birthInput || !reportMarkdown) return;
  const button = $('downloadPdf');
  button.disabled = true;
  button.textContent = 'Preparing PDF...';
  setStatus($('reportStatus'), 'Recalculating the chart and validating the report before PDF export.');
  try {
    const response = await fetch('/api/report-pdf', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ birth: birthInput, reportId: activeReportId, report: activeReportId ? undefined : reportMarkdown })
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({ error: 'The PDF export service returned an unreadable response.' }));
      throw new Error(data.error || 'The PDF could not be generated.');
    }
    const blob = await response.blob();
    if (!blob.size || (blob.type && !blob.type.includes('application/pdf'))) {
      throw new Error('The PDF export service returned an invalid file.');
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'shresth-astro-report.pdf';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatus($('reportStatus'), 'PDF generated from the server-recalculated chart and validated report.', 'is-success');
  } catch (error) {
    setStatus($('reportStatus'), 'PDF NOT GENERATED. ' + error.message, 'is-error');
  } finally {
    button.disabled = !reportMarkdown;
    button.textContent = 'Download PDF';
  }
}

async function sendChat(event) {
  event.preventDefault();
  const question=$('question').value.trim(),answer=$('chatAnswer'),button=$('chatForm').querySelector('button[type="submit"]');
  if(!question)return;
  if(!chartData){answer.textContent='Calculate a chart first.';return;}
  answer.textContent='Sending to Qwen on Colab…';button.disabled=true;
  try{
    const data=await postJson('/api/chat',{question,birth:birthInput,history:chatHistory,conversationId:chatConversationId,profileId:activeProfileId});
    if(typeof data.answer!=='string'||!data.answer.trim())throw new Error('Qwen returned an empty answer.');
    answer.textContent=data.answer;
    chatConversationId=data.conversationId||chatConversationId;
    chatHistory.push({role:'user',content:question},{role:'assistant',content:data.answer});
    $('aiBadge').textContent='Qwen connected';
  }catch(error){
    answer.textContent='AI ANSWER NOT GENERATED. '+error.message+' The application will not substitute scripted answers for the Qwen astrologer.';
    $('aiBadge').textContent='Qwen unavailable';
  }finally{button.disabled=false;$('question').value='';}
}
async function checkAI() {
  const status=$('aiStatus'),badge=$('aiBadge');
  try{
    const response=await fetch('/api/llm-status'),data=await response.json();
    if(response.ok&&data.ok){const ontology=data.ontology?.ready?'Unity Ontology connected':'Unity Ontology optional';setStatus(status,'Qwen GPU model is reachable. AI reports and chat are available. '+ontology+'.','is-success');badge.textContent='Qwen connected';}
    else{const reason=data.message||'The model endpoint is not reachable from the application server.';setStatus(status,'AI report/chat unavailable ['+(data.code||'QWEN_NOT_READY')+']: '+reason+' Your personal reading and three-day forecast remain available.','is-error');badge.textContent='Qwen unavailable';}
  }catch(_){setStatus(status,'AI service could not be reached. This does not disable the deterministic personal reading or three-day forecast.','is-error');badge.textContent='Qwen unavailable';}
}
function loadSample() {
  Object.entries(DEMO_PROFILE).forEach(([id,value])=>{if($(id))$(id).value=value;});
  setStatus($('formStatus'),'Sample profile loaded. Press Calculate my chart to see a result.');
}
function downloadChart() {
  if(!chartData)return;
  const blob=new Blob([JSON.stringify(chartData,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=url;anchor.download='shresth-astro-chart.json';anchor.click();URL.revokeObjectURL(url);
}
function dateInTimeZone(timeZone,instant=new Date()) {
  try {
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
      timeZone:timeZone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(instant).filter(item=>item.type!=='literal').map(item=>[item.type,item.value]));
    return [parts.year,parts.month,parts.day].join('-');
  } catch (_) {
    return new Intl.DateTimeFormat('en-CA').format(instant);
  }
}
function selectPlan(plan) {
  $('planId').value=plan;
  $('paymentResult').textContent='Selected plan: '+$('planId').selectedOptions[0].textContent+'. Generate a UPI QR when ready.';
  $('plans').scrollIntoView({behavior:'smooth',block:'center'});
}

$('forecastStartDate').value=new Intl.DateTimeFormat('en-CA').format(new Date());
$('birthForm').addEventListener('submit',async(event)=>{
  event.preventDefault();
  const button=$('calculate');button.disabled=true;button.innerHTML='Calculating chart…';
  setStatus($('formStatus'),'Calculating planetary positions and timing periods…');
  chartData=null;birthInput=null;chatHistory=[];reportMarkdown='';
  $('downloadPdf').disabled=true;
  $('results').classList.add('hidden');
  const payload={
    name:$('name').value.trim(),birthDate:$('birthDate').value,birthTime:$('accuracy').value==='unknown'?null:$('birthTime').value,
    place:$('place').value.trim(),latitude:Number($('latitude').value),longitude:Number($('longitude').value),
    utcOffsetMinutes:Number($('offset').value),timeZone:$('timeZone').value.trim(),timeAccuracy:$('accuracy').value
  };
  try{
    const data=await postJson('/api/calculate',payload);
    birthInput={...payload};
    $('forecastStartDate').value=dateInTimeZone(payload.timeZone);
    chartData=data.chart;chatHistory=[];
    renderChart(chartData,data.personalReading);
    setStatus($('formStatus'),'Your chart has been calculated. Review the result and its method notes below.','is-success');
    $('results').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){setStatus($('formStatus'),error.message,'is-error');}
  finally{button.disabled=false;button.innerHTML='Calculate my chart <span>→</span>';}
});
$('sampleProfile').addEventListener('click',loadSample);
$('accuracy').addEventListener('change',()=>{ $('birthTime').required=$('accuracy').value!=='unknown'; $('birthTime').disabled=$('accuracy').value==='unknown'; });
$('generateThreeDay').addEventListener('click',()=>makeThreeDayReading());
$('downloadPersonalPdf').addEventListener('click',downloadPersonalReadingPdf);
$('generateReport').addEventListener('click',makeReport);
$('downloadPdf').addEventListener('click',downloadPdfFile);
$('vargaSelector').addEventListener('change',()=>{if(chartData)renderVargaTable(chartData,$('vargaSelector').value);});
$('chatForm').addEventListener('submit',sendChat);
$('checkAI').addEventListener('click',checkAI);
$('printReport').addEventListener('click',()=>window.print());
$('downloadChart').addEventListener('click',downloadChart);

document.querySelectorAll('[data-question]').forEach(button=>button.addEventListener('click',()=>{
  if(!chartData){$('chatAnswer').textContent='Calculate a chart first, then select this question again.';return;}
  $('question').value=button.dataset.question;$('question').focus();
}));
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{
  const target=$(link.getAttribute('href').slice(1));
  if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
}));


async function refreshAccount(){
 const panel=$('accountPanel'),button=$('accountButton');
 try{
  const response=await fetch('/api/auth',{credentials:'same-origin'}),data=await response.json().catch(()=>({}));
  if(response.ok&&data.authenticated&&data.user){
   currentUser=data.user;button.textContent='My account';$('accountSummary').textContent=currentUser.displayName+' · '+currentUser.email;
   $('signOut').disabled=false;$('exportAccount').disabled=false;$('deleteAccount').disabled=false;panel.classList.remove('hidden');await loadAccountData();
  }else{currentUser=null;button.textContent=response.status===503?'Accounts offline':'Sign in';panel.classList.add('hidden');$('signOut').disabled=true;$('exportAccount').disabled=true;$('deleteAccount').disabled=true;}
 }catch(_){currentUser=null;button.textContent='Sign in';panel.classList.add('hidden');}
 updateCheckoutStatus();
}
async function loadAccountData(){
 if(!currentUser)return;
 try{
  const data=await (await fetch('/api/account',{credentials:'same-origin'})).json();if(!data.ok)throw new Error(data.error||'Account data unavailable.');
  const profiles=data.profiles||[];
  $('profileList').innerHTML=profiles.length?profiles.map(p=>'<div class="account-list-item"><div><strong>'+safe(p.name)+'</strong><small>'+safe(p.birthData?.birthDate||'Birth date not supplied')+'</small></div><button class="text-button" type="button" data-load-profile="'+safe(p.id)+'">Load</button></div>').join(''):'<p class="empty-note">No saved profiles yet.</p>';
  const events=[...(data.charts||[]).map(x=>({kind:'Chart',date:x.created_at,detail:x.birthData?.name||'Saved chart'})),...(data.reports||[]).map(x=>({kind:'Report · '+x.status,date:x.created_at,detail:'Saved report'})),...(data.orders||[]).map(x=>({kind:'Order · '+x.status,date:x.created_at,detail:x.planId+' · ₹'+(Number(x.amountPaise||0)/100).toFixed(0)}))].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,12);
  $('historyList').innerHTML=events.length?events.map(x=>'<div class="account-list-item"><div><strong>'+safe(x.kind)+'</strong><small>'+safe(x.detail)+' · '+safe(x.date?new Date(x.date).toLocaleString():'')+'</small></div></div>').join(''):'<p class="empty-note">No saved charts, reports or orders yet.</p>';
  document.querySelectorAll('[data-load-profile]').forEach(btn=>btn.addEventListener('click',()=>loadProfile(btn.dataset.loadProfile,profiles)));
 }catch(error){$('profileList').textContent=error.message;$('historyList').textContent='History is unavailable.';}
}
function loadProfile(id,profiles){
 const p=profiles.find(x=>x.id===id);if(!p)return;const b=p.birthData||{};
 const fields={name:'name',birthDate:'birthDate',birthTime:'birthTime',place:'place',latitude:'latitude',longitude:'longitude',timeZone:'timeZone',timeAccuracy:'accuracy'};
 for(const [source,target] of Object.entries(fields))if($(target))$(target).value=b[source]??'';
 $('offset').value=String(b.utcOffsetMinutes??330);$('accuracy').dispatchEvent(new Event('change'));activeProfileId=p.id;
 $('birth').scrollIntoView({behavior:'smooth'});setStatus($('formStatus'),'Loaded saved profile "'+p.name+'". Review its details and calculate again.');
}
function openAuth(mode){
 authMode=mode||'sign-in';$('authTitle').textContent=authMode==='sign-up'?'Create an account':'Sign in';
 $('authIntro').textContent=authMode==='sign-up'?'Verify your email address to activate the account.':'Sign in to save birth profiles and access your history.';
 $('displayNameField').classList.toggle('hidden',authMode!=='sign-up');$('authPassword').autocomplete=authMode==='sign-up'?'new-password':'current-password';
 $('authSubmit').textContent=authMode==='sign-up'?'Create account':'Sign in';$('toggleAuthMode').textContent=authMode==='sign-up'?'I already have an account':'Create account';
 $('forgotPassword').classList.toggle('hidden',authMode==='sign-up');$('authStatus').textContent='Account services require configured PostgreSQL and email delivery.';$('authDialog').showModal();
}
async function saveProfile(){
 if(!currentUser||!birthInput){openAuth('sign-in');return;}
 try{const d=await postJson('/api/profiles',{...birthInput,name:String(birthInput.name||'Birth profile')});activeProfileId=d.profile.id;setStatus($('formStatus'),'Birth profile saved to your account.','is-success');await loadAccountData();}
 catch(e){setStatus($('formStatus'),e.message,'is-error');}
}
async function saveChart(){
 if(!currentUser||!birthInput){openAuth('sign-in');return;}
 try{const d=await postJson('/api/save-chart',{birth:birthInput,profileId:activeProfileId});setStatus($('formStatus'),d.message||'Chart saved.','is-success');await loadAccountData();}
 catch(e){setStatus($('formStatus'),e.message,'is-error');}
}
async function exportAccount(){
 try{const r=await fetch('/api/account',{credentials:'same-origin'}),d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||'Account export failed.');
 const blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='shresth-astro-account-export.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 catch(e){$('accountSummary').textContent=e.message;}
}
async function deleteAccount(){
 const password=window.prompt('Enter your current password to permanently delete this account and all linked records.');if(password===null)return;
 try{const r=await fetch('/api/account',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({password})}),d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||'Account deletion failed.');
 currentUser=null;activeProfileId=null;await refreshAccount();$('accountSummary').textContent='Your account and linked records were deleted.';}
 catch(e){$('accountSummary').textContent=e.message;}
}
async function requestPasswordReset(){
 const email=$('authEmail').value.trim();if(!email){$('authStatus').textContent='Enter your email address first.';return;}
 try{const d=await postJson('/api/auth/recovery',{action:'request-reset',email});$('authStatus').textContent=d.message;}
 catch(e){$('authStatus').textContent=e.message;}
}
async function updateCheckoutStatus(){
 const node=$('checkoutStatus');if(!node)return;
 try{const d=await (await fetch('/api/system-status')).json(),ready=Boolean(d.checks?.payments?.enabled);
 node.textContent=ready?'Payment provider ready. Select a plan to continue.':'Checkout is disabled until PostgreSQL and approved payment-provider credentials are connected.';
 document.querySelectorAll('[data-plan]').forEach(b=>b.disabled=!ready);}
 catch(_){node.textContent='Payment configuration could not be checked.';document.querySelectorAll('[data-plan]').forEach(b=>b.disabled=true);}
}
async function checkoutPlan(plan){
 if(!currentUser){openAuth('sign-in');$('checkoutStatus').textContent='Sign in before checkout.';return;}
 const phone=String($('checkoutPhone').value||'').replace(/\D/g,'');
 try{const d=await postJson('/api/payment/create',{planId:plan,phone});window.location.assign(d.paymentUrl);}
 catch(e){$('checkoutStatus').textContent=e.message;}
}

$('accountButton')?.addEventListener('click',()=>currentUser?$('accountPanel').scrollIntoView({behavior:'smooth'}):openAuth('sign-in'));
$('closeAuth')?.addEventListener('click',()=>$('authDialog').close());
$('toggleAuthMode')?.addEventListener('click',()=>openAuth(authMode==='sign-in'?'sign-up':'sign-in'));
$('forgotPassword')?.addEventListener('click',requestPasswordReset);
$('authForm')?.addEventListener('submit',async event=>{
 event.preventDefault();const b=$('authSubmit');b.disabled=true;
 try{
  const action=authMode==='sign-up'?'sign-up':'sign-in';
  const d=await postJson('/api/auth',{action,email:$('authEmail').value.trim(),password:$('authPassword').value,displayName:$('authDisplayName').value.trim()});
  if(d.verificationRequired){$('authStatus').textContent='Account created. Check your inbox and verify your email before signing in.';return;}
  currentUser=d.user;$('authDialog').close();await refreshAccount();
 }catch(e){$('authStatus').textContent=e.message;}finally{b.disabled=false;}
});
$('signOut')?.addEventListener('click',async()=>{try{await fetch('/api/auth',{method:'DELETE'});}finally{currentUser=null;await refreshAccount();}});
$('saveProfile')?.addEventListener('click',saveProfile);
$('saveChart')?.addEventListener('click',saveChart);
$('exportAccount')?.addEventListener('click',exportAccount);
$('deleteAccount')?.addEventListener('click',deleteAccount);
document.querySelectorAll('[data-plan]').forEach(b=>b.addEventListener('click',()=>checkoutPlan(b.dataset.plan)));
refreshAccount();
