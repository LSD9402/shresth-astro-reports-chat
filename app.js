'use strict';

let chartData = null;
let birthInput = null;
let chatHistory = [];
let reportMarkdown = '';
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
function renderChart(chart) {
  reportMarkdown = '';
  $('downloadPdf').disabled = true;
  $('resultTitle').textContent=(chart.profile.name||'Birth chart')+' · Birth chart';
  $('resultMeta').textContent=[chart.profile.birthDate,chart.profile.birthTime,chart.profile.place].filter(Boolean).join(' · ')+' · '+chart.calculation.ayanamsa+' · '+chart.calculation.houseSystem;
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
  renderRasi(chart);renderDasha(chart);renderYogas(chart);renderVargaExplorer(chart);renderHouseTable(chart);renderAshtakavarga(chart);renderBirthPanchanga(chart);renderCalculationNotes(chart);
  const warningText=[...(chart.timeWarnings||[]),...(chart.limitations||[])];
  $('reportStatus').textContent=warningText.length?'Review the calculation notes and limitations below before interpreting the chart.':'Chart calculated. Review the method notes before relying on interpretations.';
  $('reportStatus').classList.remove('is-error','is-success');
  $('results').classList.remove('hidden');
  $('narrative').classList.add('hidden');
  $('narrative').textContent='';
  checkAI();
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
      throw new Error(llm.message||llm.error||'The configured Qwen on Colab model is not ready.');
    }

    const queued=await postJson('/api/report',{birth:birthInput});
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
      qualityDetail=' Completeness: '+error.quality.wordCount+'/'+error.quality.minimumWords+' words. Missing headings: '+missing+'. Sections below minimum length: '+short+'.';
    }
    setStatus(status,'REPORT NOT GENERATED. '+error.message+qualityDetail+' Check that Google Colab remains connected.','is-error');
  }finally{button.disabled=false;button.textContent='Generate AI report';}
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
      body: JSON.stringify({ birth: birthInput, report: reportMarkdown })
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
    const data=await postJson('/api/chat',{question,birth:birthInput,history:chatHistory});
    if(typeof data.answer!=='string'||!data.answer.trim())throw new Error('Qwen returned an empty answer.');
    answer.textContent=data.answer;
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
    if(response.ok&&data.ok){const ontology=data.ontology?.ready?'Unity Ontology connected':'Unity Ontology not configured';setStatus(status,'Qwen GPU model is reachable. ASD-STE100-inspired prompt normalisation is active. '+ontology+'.','is-success');badge.textContent='Qwen connected';}
    else{setStatus(status,'Colab Qwen is unavailable. Chart calculations remain visible, but AI reports and AI chat are disabled until the Colab GPU endpoint is connected.','is-error');badge.textContent='Qwen unavailable';}
  }catch(_){setStatus(status,'AI service could not be reached. AI reports and chat are unavailable; no scripted substitute will be shown.','is-error');badge.textContent='Qwen unavailable';}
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
    chartData=data.chart;chatHistory=[];
    renderChart(chartData);
    setStatus($('formStatus'),'Your chart has been calculated. Review the result and its method notes below.','is-success');
    $('results').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(error){setStatus($('formStatus'),error.message,'is-error');}
  finally{button.disabled=false;button.innerHTML='Calculate my chart <span>→</span>';}
});
$('sampleProfile').addEventListener('click',loadSample);
$('accuracy').addEventListener('change',()=>{ $('birthTime').required=$('accuracy').value!=='unknown'; $('birthTime').disabled=$('accuracy').value==='unknown'; });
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
