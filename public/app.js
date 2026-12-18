'use strict';
let chart=null,history=[];
const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function context(){return chart?{ascendant:chart.ascendant,moon:chart.moon,positions:chart.positions,yogas:chart.yogas,dasha:chart.dasha,calculation:chart.calculation,limitations:chart.limitations,timeWarnings:chart.timeWarnings}:null;}
$('birthForm').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('calculate');b.disabled=true;b.textContent='Calculating…';$('formStatus').textContent='Computing planetary positions…';
 const body={name:$('name').value,birthDate:$('birthDate').value,birthTime:$('birthTime').value,place:$('place').value,latitude:Number($('latitude').value),longitude:Number($('longitude').value),utcOffsetMinutes:Number($('offset').value),timeAccuracy:$('accuracy').value};
 try{const r=await fetch('/api/calculate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Calculation failed');chart=d.chart;
 $('chartSummary').textContent='Lagna: '+(chart.ascendant?.sign||'Withheld')+' · Moon: '+chart.moon.sign+' · Nakshatra: '+chart.moon.nakshatra+' Pada '+chart.moon.pada+'\n'+chart.calculation.status+'\n'+(chart.timeWarnings||[]).join('\n');
 $('positions').innerHTML=chart.positions.map(p=>'<tr><td>'+safe(p.planet)+'</td><td>'+safe(p.sign)+'</td><td>'+safe(p.degreeFormatted)+'</td><td>'+safe(p.navamsaSign)+'</td><td>'+(p.house??'—')+'</td></tr>').join('');
 $('dasha').textContent='Birth Mahadasha: '+chart.dasha.birthMahadashaLord+' · Balance: '+Number(chart.dasha.balanceAtBirthYears).toFixed(2)+' years\n'+chart.dasha.periods.slice(0,4).map(p=>p.lord+': '+p.start+' – '+p.end).join('\n');
 $('generateReport').disabled=false;$('formStatus').textContent='Chart calculated. Review the prototype limitations before relying on the results.';
 }catch(err){$('formStatus').textContent=err.message;}finally{b.disabled=false;b.textContent='Calculate my chart';}
});
$('checkAI').addEventListener('click',async()=>{const s=$('aiStatus');s.textContent='Checking FreeLLMAPI…';try{const r=await fetch('/api/llm-status'),d=await r.json();if(!r.ok||!d.ok)throw Error(d.message||'AI not connected');s.textContent='✓ '+d.message;}catch(e){s.textContent='Not connected: '+e.message;}});
$('generateReport').addEventListener('click',async()=>{if(!chart)return;const el=$('narrative');el.classList.remove('hidden');el.textContent='Generating report…';try{const r=await fetch('/api/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({chart:context()})}),d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Report failed');el.textContent=d.report;}catch(e){el.textContent='AI report unavailable: '+e.message;}});
$('chatForm').addEventListener('submit',async e=>{e.preventDefault();const q=$('question').value.trim();if(!q)return;$('chatAnswer').textContent='Thinking…';try{const r=await fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:q,chart:context(),history})}),d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Chat failed');$('chatAnswer').textContent=d.answer;history.push({role:'user',content:q},{role:'assistant',content:d.answer});$('question').value='';}catch(e){$('chatAnswer').textContent='AI unavailable: '+e.message;}});
