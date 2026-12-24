'use strict';

/*
 * Structure-aware retrieval for the Shresth Astro knowledge layer.
 * The STAIR paper describes a trained generative retriever whose output is a
 * valid document section identifier constrained by a section-title trie.
 * This module implements deterministic ToC routing and exact section-ID
 * validation. It does not claim that a separately fine-tuned STAIR model
 * has been trained or deployed.
 */

const STOP_WORDS=new Set(['a','an','the','and','or','to','of','in','on','for','from','with','about','my','me','is','are','was','were','what','when','where','how','why','tell','explain','please','chart','birth','vedic']);
const SECTIONS=Object.freeze([
{id:'calculation.conventions',title:'Calculation conventions and uncertainty',path:['Calculation basis','Conventions'],tags:['lahiri','ayanamsa','sidereal','whole sign','mean nodes','utc','timezone','time accuracy'],text:'The application uses Lahiri/Chitrapaksha sidereal positions, mean lunar nodes and whole-sign D1 houses. Birth local time is resolved through an IANA timezone when supplied. Unknown or approximate birth times reduce the reliability of time-sensitive structures. The calculated chart, not a language model, is the source of planetary positions and timing dates.'},
{id:'chart.grahas',title:'Graha placements and significations',path:['Birth chart','Graha analysis'],tags:['sun','moon','mars','mercury','jupiter','venus','saturn','rahu','ketu','graha','planet','dignity','retrograde','combust','nakshatra','pada'],text:'Graha interpretation combines the supplied planetary sign, degree, house, dignity, retrograde or combustion state, Nakshatra and Pada. Natural significations are traditional symbolic reference labels. Interpretations must cite the exact calculated placement and must not be treated as a measured probability or guaranteed event.'},
{id:'chart.houses',title:'Bhava signs, occupants and house lords',path:['Birth chart','Bhava and lordship'],tags:['bhava','house','lagna','ascendant','lord','lordship','kendra','trikona','upachaya','dusthana','occupants','aspects'],text:'The D1 whole-sign houses are read through the house sign, its lord, the lord actual placement, occupying Grahas and returned aspects. House themes are traditional symbolic categories. The engine must not invent a lord placement, aspect, or house occupant that is absent from the supplied chart.'},
{id:'chart.vargas',title:'Divisional charts and Varga interpretation',path:['Birth chart','Varga system'],tags:['varga','divisional','d1','d2','d3','d4','d5','d6','d7','d8','d9','d10','d11','d12','d16','d20','d24','d27','d30','d40','d45','d60','navamsa','dashamsha'],text:'Divisional chart positions are derived from the same sidereal longitudes. D9 and D10 are prioritised for traditional relationship and work themes. Varga ascendants and house positions require reliable birth time. D30 and D60 are sensitive to birth-time uncertainty and require careful qualification.'},
{id:'timing.vimshottari',title:'Vimshottari Dasha and sub-periods',path:['Timing systems','Vimshottari'],tags:['vimshottari','dasha','mahadasha','antardasha','pratyantardasha','period','timeline','dates','timing'],text:'Vimshottari interpretation uses the server-computed Mahadasha, Antardasha and Pratyantardasha sequence. Start and end dates and the Moon Nakshatra are authoritative engine outputs. Do not invent an event date, change a period boundary or promise an outcome.'},
{id:'calendar.panchanga',title:'Birth Panchanga and sunrise observables',path:['Calendar','Birth Panchanga'],tags:['panchanga','tithi','nakshatra','yoga','karana','vara','paksha','masa','ritu','ayana','sunrise','sunset','samvat'],text:'Birth Panchanga values are sunrise-anchored local calendar observables. They are distinct from the Moon Nakshatra at the exact birth instant. The report must preserve the supplied basis and provisional flag. If the engine withholds Panchanga, the report must state that it was not evaluated.'},
{id:'rules.yoga_dosha',title:'Yoga and Dosha rule assessment',path:['Rule library','Yoga and Dosha'],tags:['yoga','dosha','dosa','combination','condition','cancellation','neecha bhanga','raja yoga','manglik','mangal'],text:'Yoga and Dosha outputs are rule-library indicators, not a complete classical adjudication. A finding requires supplied rule evidence. Missing, withheld and unavailable assessments must not be presented as a negative finding. Any missing condition or cancellation rule must be disclosed.'},
{id:'strength.ashtakavarga',title:'Ashtakavarga and supporting strength systems',path:['Strength systems','Ashtakavarga'],tags:['ashtakavarga','bindu','bav','sav','strength','shadbala','bhavabala','ishtaphala','kashtaphala'],text:'Ashtakavarga values are supporting traditional strength indicators when returned by the calculation engine. The report must use only supplied totals and distributions. Shadbala, Bhavabala, Ishta/Kashta and planetary war must be marked unavailable when not calculated.'},
{id:'interpretation.integration',title:'Integrated interpretation and evidence quality',path:['Interpretation method','Evidence synthesis'],tags:['synthesis','integrated','supporting','conflicting','evidence','uncertainty','method','limitations','interpretation'],text:'Integrated interpretation compares supporting and conflicting chart factors. Each chart-specific claim must cite an exact supplied placement, house, aspect, Varga or Dasha period. Traditional symbolic meanings are not empirical proof, and the interpretation must remain non-fatalistic.'},
{id:'report.structure',title:'Comprehensive report structure',path:['Product report','Report sections'],tags:['report','executive summary','profile','career','education','marriage','wealth','business','favourable periods','transit','remedy','format'],text:'The original Shresth report uses a structured sequence: executive summary; calculation basis; birth Panchanga; Lagna, Bhava and lords; Graha analysis; divisional charts; Yoga and Dosha assessment; Vimshottari timing; integrated interpretation; and uncertainty/limitations. It may include domain themes only where chart evidence exists.'}
]);
const VALID_IDS=new Set(SECTIONS.map(section=>section.id));
const TOKEN_RE=/[\p{L}\p{N}]+/gu;
function tokens(value){return (String(value||'').toLowerCase().match(TOKEN_RE)||[]).filter(item=>item.length>1&&!STOP_WORDS.has(item));}
function scoreSection(section,queryTokens){
  if(!queryTokens.length)return 0;
  const title=tokens(section.title+' '+section.path.join(' '));
  const tags=tokens(section.tags.join(' '));
  const body=tokens(section.text);
  let score=0;
  for(const token of queryTokens){
    if(title.includes(token))score+=4;
    if(tags.includes(token))score+=3;
    score+=Math.min(2,body.filter(item=>item===token).length*.5);
  }
  return score/Math.sqrt(Math.max(1,body.length));
}
function buildTableOfContents(){
  const tree={};
  for(const section of SECTIONS){let node=tree;for(const part of section.path)node=node[part]||(node[part]={});node.$sectionId=section.id;}
  return tree;
}
function chartEvidence(id,chart){
  if(!chart)return null;
  if(id==='chart.grahas')return chart.positions||[];
  if(id==='chart.houses')return chart.houses||[];
  if(id==='chart.vargas')return chart.vargas||{};
  if(id==='timing.vimshottari')return chart.dasha||null;
  if(id==='calendar.panchanga')return chart.birthPanchanga||null;
  if(id==='rules.yoga_dosha')return {assessment:chart.yogaAssessment||{status:'unavailable'},indicators:chart.yogas||[]};
  if(id==='strength.ashtakavarga')return chart.ashtakavarga||null;
  return null;
}
function retrieveStair(query,options={}){
  const queryTokens=tokens(query);
  const ranked=SECTIONS.map(section=>({section,score:scoreSection(section,queryTokens)}))
    .filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.section.id.localeCompare(b.section.id))
    .slice(0,Math.max(1,Math.min(Number(options.topK)||4,8))).filter(item=>VALID_IDS.has(item.section.id));
  return {
    engine:'STAIR-style structural section retrieval',mode:'deterministic-index',
    trainedGenerativeRetriever:false,tableOfContents:buildTableOfContents(),
    sections:ranked.map(({section,score})=>({sectionId:section.id,title:section.title,path:section.path,score:Number(score.toFixed(4)),evidence:section.text,chartEvidence:chartEvidence(section.id,options.chart),source:'Shresth Astro curated product knowledge index'}))
  };
}
function validateRetrievedSections(sections){return Array.isArray(sections)&&sections.every(item=>item&&VALID_IDS.has(item.sectionId)&&SECTIONS.some(section=>section.id===item.sectionId));}
module.exports={SECTIONS,VALID_IDS,buildTableOfContents,retrieveStair,validateRetrievedSections};
