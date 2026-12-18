'use strict';

const SIGNS = [
  'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
  'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'
];
const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni',
  'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha',
  'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha',
  'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati'
];
const DASHA_LORDS = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'];
const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
const NAKSHATRA_SPAN = 360 / 27;
const PADA_SPAN = NAKSHATRA_SPAN / 4;
const DAY_MS = 86400000;
function wrap360(degrees) { return ((degrees % 360) + 360) % 360; }
function signFromLongitude(longitude) {
  const value = wrap360(longitude), index = Math.floor(value / 30);
  return { index, name: SIGNS[index], degree: value - index * 30 };
}
function formatDegrees(value) {
  const safe = Math.max(0, Math.min(29.999999, value));
  const degrees = Math.floor(safe), totalMinutes = Math.floor((safe - degrees) * 60);
  const seconds = Math.round((safe - degrees) * 60 % 1 * 60);
  return `${degrees}° ${totalMinutes}' ${seconds}"`;
}
function nakshatraFromLongitude(longitude) {
  const value = wrap360(longitude), index = Math.min(26, Math.floor(value / NAKSHATRA_SPAN));
  const within = value - index * NAKSHATRA_SPAN;
  return { index, name: NAKSHATRAS[index], pada: Math.min(4, Math.floor(within / PADA_SPAN) + 1), lord: DASHA_LORDS[index % 9], progress: within / NAKSHATRA_SPAN };
}
function navamsaSign(longitude) {
  const value = wrap360(longitude), rasi = Math.floor(value / 30);
  const part = Math.min(8, Math.floor(value % 30 / (30 / 9)));
  const modality = rasi % 3;
  const start = modality === 0 ? rasi : modality === 1 ? (rasi + 8) % 12 : (rasi + 4) % 12;
  const index = (start + part) % 12;
  return { index, name: SIGNS[index], part };
}
function houseFromSign(signIndex, ascendantSignIndex) { return ((signIndex - ascendantSignIndex + 12) % 12) + 1; }
function addYears(date, years) { return new Date(date.getTime() + years * 365.25 * DAY_MS); }
function toIsoDate(date) { return date.toISOString().slice(0, 10); }
function vimshottariTimeline(moonSiderealLongitude, birthDate, now = new Date(), majorCount = 9) {
  const nak = nakshatraFromLongitude(moonSiderealLongitude);
  const firstLordIndex = DASHA_LORDS.indexOf(nak.lord);
  const firstFullYears = DASHA_YEARS[nak.lord];
  const elapsedAtBirthYears = firstFullYears * nak.progress;
  const firstBalanceYears = firstFullYears - elapsedAtBirthYears;
  const periods = [];
  let current = null;
  let mahaStart = addYears(birthDate, -elapsedAtBirthYears);
  for (let i = 0; i < majorCount; i += 1) {
    const lord = DASHA_LORDS[(firstLordIndex + i) % 9];
    const fullDurationYears = DASHA_YEARS[lord];
    const mahaEnd = addYears(mahaStart, fullDurationYears);
    const visibleStart = i === 0 ? new Date(birthDate.getTime()) : new Date(mahaStart.getTime());
    const subPeriods = [];
    let rawSubCursor = new Date(mahaStart.getTime());
    const startIndex = DASHA_LORDS.indexOf(lord);
    for (let j = 0; j < 9; j += 1) {
      const subLord = DASHA_LORDS[(startIndex + j) % 9];
      const subYears = fullDurationYears * DASHA_YEARS[subLord] / 120;
      const rawSubEnd = addYears(rawSubCursor, subYears);
      if (rawSubEnd > birthDate) {
        const clippedStart = rawSubCursor < birthDate ? new Date(birthDate.getTime()) : new Date(rawSubCursor.getTime());
        subPeriods.push({ lord: subLord, start: toIsoDate(clippedStart), end: toIsoDate(rawSubEnd) });
        if (now >= rawSubCursor && now < rawSubEnd) current = { maha: lord, antara: subLord, mahaStart, mahaEnd };
      }
      rawSubCursor = rawSubEnd;
    }
    if (mahaEnd > birthDate) periods.push({ lord, durationYears: i === 0 ? firstBalanceYears : fullDurationYears, start: toIsoDate(visibleStart), end: toIsoDate(mahaEnd), subPeriods });
    mahaStart = mahaEnd;
  }
  return {
    system:'Vimshottari', yearLengthDays:365.25, birthNakshatra:nak.name, birthNakshatraPada:nak.pada,
    birthMahadashaLord:nak.lord, nakshatraProgress:Number(nak.progress.toFixed(6)),
    elapsedAtBirthYears:Number(elapsedAtBirthYears.toFixed(6)), balanceAtBirthYears:Number(firstBalanceYears.toFixed(6)),
    current:current ? { maha:current.maha, antara:current.antara, mahaStart:toIsoDate(current.mahaStart), mahaEnd:toIsoDate(current.mahaEnd) } : null,
    periods
  };
}
function detectSimpleYogas(positions) {
  const byName = Object.fromEntries(positions.map(p => [p.planet,p]));
  const moon=byName.Moon,sun=byName.Sun,mars=byName.Mars,jupiter=byName.Jupiter,mercury=byName.Mercury;
  const asc=positions.find(p=>p.isAscendant);
  if (!moon || !sun || !mars || !jupiter || !mercury || !asc) return [];
  const moonToJupiter=houseFromSign(jupiter.signIndex,moon.signIndex);
  const marsFromAsc=houseFromSign(mars.signIndex,asc.signIndex);
  const results=[];
  if ([1,4,7,10].includes(moonToJupiter)) results.push({name:'Gaja-Kesari Yoga',basis:'Jupiter is in a kendra (1st, 4th, 7th or 10th) from the Moon by sign.',status:'rule matched'});
  if (sun.signIndex===mercury.signIndex) results.push({name:'Budha-Aditya Yoga',basis:'Sun and Mercury occupy the same sidereal sign.',status:'rule matched'});
  if (moon.signIndex===mars.signIndex) results.push({name:'Chandra-Mangala Yoga',basis:'Moon and Mars occupy the same sidereal sign.',status:'rule matched'});
  if ([1,2,4,7,8,12].includes(marsFromAsc)) results.push({name:'Kuja / Mangala Dosha indicator',basis:'Mars occupies a commonly assessed house from Lagna; regional cancellation rules are not applied.',status:'review required'});
  return results;
}
module.exports={SIGNS,NAKSHATRAS,DASHA_LORDS,DASHA_YEARS,wrap360,signFromLongitude,formatDegrees,nakshatraFromLongitude,navamsaSign,houseFromSign,vimshottariTimeline,detectSimpleYogas};
