'use strict';

let chartData = null;
let chatHistory = [];
const $ = (id) => document.getElementById(id);
const SIGN_NAMES = ['Mesha','Vrishabha','Mithuna','Karka','Simha','Kanya','Tula','Vrischika','Dhanu','Makara','Kumbha','Meena'];
const SHORT_PLANETS = {Sun:'Su',Moon:'Mo',Mars:'Ma',Mercury:'Me',Jupiter:'Ju',Venus:'Ve',Saturn:'Sa',Rahu:'Ra',Ketu:'Ke'};
const DEMO_PROFILE = {name:'Test Profile',birthDate:'1990-01-01',birthTime:'06:30',place:'New Delhi, India',latitude:'28.6139',longitude:'77.2090',offset:'330',accuracy:'exact'};
const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chartContext = () => chartData ? {
  profile:chartData.profile, ascendant:chartData.ascendant, moon:chartData.moon,
  positions:chartData.positions, yogas:chartData.yogas, dasha:chartData.dasha,
  calculation:chartData.calculation, limitations:chartData.limitations, timeWarnings:chartData.timeWarnings
} : null;

function setStatus(element, message, kind='') {
  element.textContent = message;
  element.classList.remove('is-error','is-success');
  if(kind) element.classList.add(kind);
}
async function postJson(url, payload) {
  const response = await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const data = await response.json().catch(()=>({error:'The server returned an unreadable response.'}));
  if(!response.ok || data.ok===false) throw new Error(data.error || data.message || 'The request could not be completed.');
  return data;
}
function degreeText(degree) { return Number(degree || 0).toFixed(2)+'°'; }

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
    ? '<span>CURRENT PERIOD · ESTIMATED</span><strong>'+safe(current.maha)+' Mahādaśā</strong><small>'+safe(current.antara)+' Antardaśā · '+safe(current.mahaStart)+' to '+safe(current.mahaEnd)+'</small>'
    : '<span>DAŚĀ OVERVIEW</span><strong>'+safe(chart.dasha.birthMahadashaLord)+' at birth</strong><small>Current period is outside the displayed cycle or not determined.</small>';
  $('dashaTimeline').innerHTML=chart.dasha.periods.slice(0,8).map(period=>
    '<div class="dasha-row"><strong>'+safe(period.lord)+'</strong><small>'+Number(period.durationYears).toFixed(2)+' years</small><time>'+safe(period.start)+' – '+safe(period.end)+'</time></div>'
  ).join('');
}
function renderYogas(chart) {
  const items=chart.yogas||[];
  $('yogaList').innerHTML=items.length?items.map(item=>
    '<div class="yoga-item"><strong>'+safe(item.name)+'</strong><p>'+safe(item.basis)+' '+(item.status==='review required'?'Regional cancellation rules are not applied.':'This is a limited sign-based rule check.')+'</p></div>'
  ).join(''):'<p class="empty-note">No listed rule matched in this limited check. This is not a complete Yoga or Doṣa assessment.</p>';
}
function renderNavamsa(chart) {
  $('navamsaList').innerHTML=chart.positions.map(p=>
    '<div class="navamsa-item"><span>'+safe(p.planet)+'</span><strong>'+safe(p.navamsaSign)+'</strong></div>'
  ).join('');
}
function renderChart(chart) {
  $('resultTitle').textContent=(chart.profile.name||'Birth chart')+' · Birth chart';
  $('resultMeta').textContent=[chart.profile.birthDate,chart.profile.birthTime,chart.profile.place].filter(Boolean).join(' · ')+' · '+chart.calculation.ayanamsa+' (approx.)';
  $('lagnaValue').textContent=chart.ascendant?.sign||'Not set';
  $('lagnaDegree').textContent=chart.ascendant?'Ascendant '+degreeText(chart.ascendant.degreeInSign):'Birth time unknown';
  $('moonValue').textContent=chart.moon.sign;
  $('moonNak').textContent='Moon placement';
  $('nakValue').textContent=chart.moon.nakshatra;
  $('nakPada').textContent='Pada '+chart.moon.pada+' · '+chart.moon.nakshatraLord+' lord';
  $('dashaValue').textContent=chart.dasha.birthMahadashaLord;
  $('dashaBalance').textContent=Number(chart.dasha.balanceAtBirthYears).toFixed(2)+' years balance at birth';
  $('positions').innerHTML=chart.positions.map(p=>
    '<tr><td>'+safe(p.planet)+'</td><td>'+safe(p.sign)+'</td><td>'+safe(p.degreeFormatted)+'</td><td>'+(p.house?'<span class="house-pill">H'+p.house+'</span>':'—')+'</td><td>'+safe(p.navamsaSign)+'</td></tr>'
  ).join('');
  renderRasi(chart);renderDasha(chart);renderYogas(chart);renderNavamsa(chart);
  const warningText=[...(chart.timeWarnings||[]),...(chart.limitations||[])];
  $('reportStatus').textContent=warningText.length?'Review the calculation notes and limitations below before interpreting the chart.':'Chart calculated. Review the method notes before relying on interpretations.';
  $('reportStatus').classList.remove('is-error','is-success');
  $('results').classList.remove('hidden');
  $('narrative').classList.add('hidden');
  $('narrative').textContent='';
  checkAI();
}
function buildLocalReport(chart) {
  const p=chart.profile,lines=[
    'SHRESTH ASTRO · BIRTH CHART SUMMARY',
    '===================================',
    '',
    'PROFILE',
    'Name: '+(p.name||'Not supplied'),
    'Date: '+p.birthDate+' · Time: '+p.birthTime+' · Place: '+p.place,
    'UTC instant: '+p.utcInstant,
    'Time accuracy: '+p.timeAccuracy,
    '',
    'CALCULATION METHOD',
    'Zodiac: '+chart.calculation.zodiac,
    'Ayanamsa: '+chart.calculation.ayanamsa+' ('+chart.calculation.ayanamsaDegrees+'°; approximate)',
    'House system: '+chart.calculation.houseSystem,
    'Node model: '+chart.calculation.nodeModel,
    '',
    'CORE CHART FACTS',
    'Ascendant: '+(chart.ascendant?chart.ascendant.sign+' '+degreeText(chart.ascendant.degreeInSign):'Not calculated'),
    'Moon sign: '+chart.moon.sign,
    'Nakshatra: '+chart.moon.nakshatra+' · Pada '+chart.moon.pada+' · Lord '+chart.moon.nakshatraLord,
    '',
    'PLANETARY PLACEMENTS'
  ];
  chart.positions.forEach(x=>lines.push(x.planet+': '+x.sign+' '+x.degreeFormatted+' · House '+(x.house||'not calculated')+' · D9 '+x.navamsaSign));
  lines.push('','VIMSHOTTARI MAHADASHA');
  chart.dasha.periods.forEach(x=>lines.push(x.lord+': '+x.start+' to '+x.end+' ('+Number(x.durationYears).toFixed(2)+' years)'));
  lines.push('','RULE-BASED COMBINATIONS');
  (chart.yogas||[]).forEach(x=>lines.push(x.name+': '+x.basis));
  if(!(chart.yogas||[]).length) lines.push('No listed limited rule matched.');
  lines.push('','WARNINGS & LIMITATIONS');
  [...(chart.timeWarnings||[]),...(chart.limitations||[])].forEach(x=>lines.push('• '+x));
  lines.push('','This is a factual summary of the current prototype calculations, not a complete or professionally validated Jyotish reading. Interpretations are traditional and not guaranteed predictions.');
  return lines.join('\n');
}
async function makeReport() {
  if(!chartData)return;
  const button=$('generateReport'),status=$('reportStatus'),output=$('narrative');
  button.disabled=true;button.textContent='Preparing…';
  output.classList.remove('hidden');
  output.textContent=buildLocalReport(chartData);
  $('reportMode').textContent='Built-in chart summary';
  setStatus(status,'A factual chart report has been prepared. Checking whether AI interpretation is available…');
  try{
    const statusResponse=await fetch('/api/llm-status');
    const llm=await statusResponse.json();
    if(statusResponse.ok&&llm.ok){
      const data=await postJson('/api/report',{chart:chartContext()});
      output.textContent=data.report;
      $('reportMode').textContent='AI-assisted interpretation';
      setStatus(status,'AI-assisted report generated. Review calculation assumptions and limitations.','is-success');
    }else{
      setStatus(status,'Showing the built-in chart summary. AI interpretation is not connected yet; the chart facts above are still available.','is-success');
    }
  }catch(error){
    setStatus(status,'Showing the built-in chart summary. AI report service is currently unavailable. '+error.message,'is-success');
  }finally{button.disabled=false;button.textContent='Prepare report';}
}
function localChartAnswer(question) {
  const q=question.toLowerCase(),chart=chartData;
  if(!chart)return 'Calculate your birth chart first. Then I can look up the placements in it.';
  if(q.includes('ascendant')||q.includes('lagna')){
    return chart.ascendant?'Your calculated Ascendant is '+chart.ascendant.sign+' at '+chart.ascendant.degreeFormatted+'. The chart uses whole-sign houses, with this sign as house 1. The Ascendant is sensitive to birth time and location.':'The Ascendant is withheld because the birth time was marked unknown.';
  }
  if(q.includes('nakshatra')||q.includes('nakṣatra')||q.includes('moon')){
    return 'Your Moon is in '+chart.moon.sign+', in '+chart.moon.nakshatra+' Nakshatra, Pada '+chart.moon.pada+'. Its Vimshottari starting lord is '+chart.moon.nakshatraLord+'. This is a placement lookup, not a full interpretive reading.';
  }
  if(q.includes('dasha')||q.includes('daśā')||q.includes('period')||q.includes('antara')){
    const c=chart.dasha.current;
    return 'The birth Mahadasha is '+chart.dasha.birthMahadashaLord+', with approximately '+Number(chart.dasha.balanceAtBirthYears).toFixed(2)+' years remaining at birth. '+(c?'The calculated current period is '+c.maha+' Mahadasha / '+c.antara+' Antardasha.':'The current sub-period is not available in the displayed timeline.');
  }
  if(q.includes('navamsa')||q.includes('navāṁśa')||q.includes('d9')){
    return 'Your D9 Navamsa placements are:\n'+chart.positions.map(x=>x.planet+': '+x.navamsaSign).join('\n');
  }
  const planets=Object.keys(SHORT_PLANETS);
  const found=planets.find(name=>q.includes(name.toLowerCase()));
  if(found){
    const placement=chart.positions.find(x=>x.planet===found);
    if(placement)return placement.planet+' is in '+placement.sign+' at '+placement.degreeFormatted+', house '+(placement.house||'not calculated')+', and D9 '+placement.navamsaSign+'.';
  }
  if(q.includes('yoga')||q.includes('dosha')||q.includes('doṣa')){
    return (chart.yogas&&chart.yogas.length?chart.yogas.map(x=>x.name+': '+x.basis).join('\n'):'No listed combination matched in the limited rule checks.')+'\nThese checks are partial and do not include the full traditional cancellation rules.';
  }
  return 'I can currently look up the computed chart facts without AI: Ascendant '+(chart.ascendant?.sign||'not available')+'; Moon '+chart.moon.sign+'; Nakshatra '+chart.moon.nakshatra+' Pada '+chart.moon.pada+'; birth Mahadasha '+chart.dasha.birthMahadashaLord+'. For wider interpretive questions, connect the configured Qwen GPU inference service.';
}
async function sendChat(event) {
  event.preventDefault();
  const question=$('question').value.trim(),answer=$('chatAnswer'),button=$('chatForm').querySelector('button[type="submit"]');
  if(!question)return;
  answer.textContent='Looking at your chart…';button.disabled=true;
  try{
    const data=await postJson('/api/chat',{question,chart:chartContext(),history:chatHistory});
    answer.textContent=data.answer;
    chatHistory.push({role:'user',content:question},{role:'assistant',content:data.answer});
    $('aiBadge').textContent='AI connected';
  }catch(error){
    const local=localChartAnswer(question);
    answer.textContent=local;
    chatHistory.push({role:'user',content:question},{role:'assistant',content:local});
    $('aiBadge').textContent='Chart facts mode';
  }finally{button.disabled=false;$('question').value='';}
}
async function checkAI() {
  const status=$('aiStatus'),badge=$('aiBadge');
  try{
    const response=await fetch('/api/llm-status'),data=await response.json();
    if(response.ok&&data.ok){const ontology=data.ontology?.ready?'Unity Ontology connected':'Unity Ontology not configured';setStatus(status,'Qwen GPU model is reachable. ASD-STE100-inspired prompt normalisation is active. '+ontology+'.','is-success');badge.textContent='Qwen connected';}
    else{setStatus(status,'AI interpretation is not configured yet. Chart calculation, built-in report and factual chart Q&A work without it.','');badge.textContent='Chart facts mode';}
  }catch(_){setStatus(status,'AI service could not be reached. Factual chart Q&A remains available.','');badge.textContent='Chart facts mode';}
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
function selectPlan(plan) {
  $('planId').value=plan;
  $('paymentResult').textContent='Selected plan: '+$('planId').selectedOptions[0].textContent+'. Generate a UPI QR when ready.';
  $('plans').scrollIntoView({behavior:'smooth',block:'center'});
}

$('birthForm').addEventListener('submit',async(event)=>{
  event.preventDefault();
  const button=$('calculate');button.disabled=true;button.innerHTML='Calculating chart…';
  setStatus($('formStatus'),'Calculating planetary positions and timing periods…');
  const payload={
    name:$('name').value.trim(),birthDate:$('birthDate').value,birthTime:$('birthTime').value,
    place:$('place').value.trim(),latitude:Number($('latitude').value),longitude:Number($('longitude').value),
    utcOffsetMinutes:Number($('offset').value),timeAccuracy:$('accuracy').value
  };
  try{
    const data=await postJson('/api/calculate',payload);
    chartData=data.chart;chatHistory=[];
    renderChart(chartData);
    setStatus($('formStatus'),'Your chart has been calculated. Review the result and its method notes below.','is-success');
    $('results').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){setStatus($('formStatus'),error.message,'is-error');}
  finally{button.disabled=false;button.innerHTML='Calculate my chart <span>→</span>';}
});
$('sampleProfile').addEventListener('click',loadSample);\n$('accuracy').addEventListener('change',()=>{ $('birthTime').required=$('accuracy').value!=='unknown'; $('birthTime').disabled=$('accuracy').value==='unknown'; });\n$('accuracy').dispatchEvent(new Event('change'));
$('generateReport').addEventListener('click',makeReport);
$('chatForm').addEventListener('submit',sendChat);
$('checkAI').addEventListener('click',checkAI);
$('printReport').addEventListener('click',()=>window.print());
$('downloadChart').addEventListener('click',downloadChart);
$('generateQr').addEventListener('click',async()=>{
  const button=$('generateQr'),result=$('paymentResult');
  button.disabled=true;button.textContent='Generating QR…';result.textContent='Creating payment QR…';
  try{
    const data=await postJson('/api/payment/qr',{planId:$('planId').value});
    result.innerHTML='<div class="qr-response"><strong>'+safe(data.plan)+' · ₹'+safe(data.amount)+'</strong><img class="qr-image" alt="UPI payment QR for '+safe(data.plan)+'" src="'+safe(data.qrImage)+'"><span>Reference: '+safe(data.orderId)+'</span><small>'+safe(data.warning||'QR is a payment preview only. Verify receipt manually.')+'</small></div>';
  }catch(error){result.textContent='QR could not be generated. '+error.message;}
  finally{button.disabled=false;button.innerHTML='Generate UPI QR <span>→</span>';}
});
document.querySelectorAll('.plan-select').forEach(button=>button.addEventListener('click',()=>selectPlan(button.dataset.plan)));
document.querySelectorAll('[data-question]').forEach(button=>button.addEventListener('click',()=>{
  if(!chartData){$('chatAnswer').textContent='Calculate a chart first, then select this question again.';return;}
  $('question').value=button.dataset.question;$('question').focus();
}));
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{
  const target=$(link.getAttribute('href').slice(1));
  if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
}));
