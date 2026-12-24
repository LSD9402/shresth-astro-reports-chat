'use strict';

const {
  getKundli,
  Observer,
  getAyanamsa,
  calculateVimshottariDasha,
  getYogasAndDoshas
} = require('@prisri/jyotish');

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
const SIGNS = [
  'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
  'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'
];
const SIGN_LORDS = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'
];

// The classical Shodashavarga set used here. Additional vargas exposed by the
// dependency are deliberately not silently promoted into the report.
const VARGAS = [
  ['d1', 'D1 Rashi', 'Foundational natal chart'],
  ['d2', 'D2 Hora', 'Resources and sustenance'],
  ['d3', 'D3 Drekkana', 'Effort, courage and co-borns'],
  ['d4', 'D4 Chaturthamsha', 'Home, property and foundations'],
  ['d7', 'D7 Saptamsha', 'Progeny and creative continuity'],
  ['d9', 'D9 Navamsha', 'Dharma and relationship significators'],
  ['d10', 'D10 Dashamsha', 'Work, vocation and public role'],
  ['d12', 'D12 Dwadashamsha', 'Parents and lineage'],
  ['d16', 'D16 Shodashamsha', 'Vehicles and comforts'],
  ['d20', 'D20 Vimshamsha', 'Worship and spiritual practice'],
  ['d24', 'D24 Chaturvimshamsha', 'Learning and education'],
  ['d27', 'D27 Bhamsha', 'Strength and resilience'],
  ['d30', 'D30 Trimshamsha', 'Difficulties and vulnerabilities'],
  ['d40', 'D40 Khavedamsha', 'Auspicious and inauspicious tendencies'],
  ['d45', 'D45 Akshavedamsha', 'Character and conduct'],
  ['d60', 'D60 Shashtiamsha', 'Fine-grained traditional analysis']
];

function isoDate(value) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
}

function isoInstant(value) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return null;
  return value.toISOString();
}

function formatLongitudeInSign(longitude) {
  const value = ((longitude % 30) + 30) % 30;
  let totalSeconds = Math.round(value * 3600);
  if (totalSeconds >= 30 * 3600) totalSeconds = 30 * 3600 - 1;
  const degrees = Math.floor(totalSeconds / 3600);
  totalSeconds -= degrees * 3600;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return degrees + '° ' + String(minutes).padStart(2, '0') + "' " + String(seconds).padStart(2, '0') + '"';
}

function signIndex(value) {
  const n = Number(value);
  return Number.isFinite(n) ? ((n - 1) % 12 + 12) % 12 : null;
}

function signLordFromRashi(rashiNumber) {
  const index = signIndex(rashiNumber);
  return index === null ? null : SIGN_LORDS[index];
}

function mapDashaPeriod(period, depth = 0) {
  if (!period || depth > 2) return null;
  const children = Array.isArray(period.antars)
    ? period.antars
    : Array.isArray(period.pratyantars)
      ? period.pratyantars
      : [];
  return {
    lord: String(period.planet || ''),
    durationYears: Number(period.durationYears || 0),
    start: isoDate(period.startTime),
    end: isoDate(period.endTime),
    startInstant: isoInstant(period.startTime),
    endInstant: isoInstant(period.endTime),
    progressPercent: Number.isFinite(period.progressPercent) ? Number(period.progressPercent) : null,
    subPeriods: children.map(child => mapDashaPeriod(child, depth + 1)).filter(Boolean)
  };
}

function mapHouse(house, index, ascendantSignIndex) {
  const rashiNumber = Number(house?.rashi);
  const rashiIndex = signIndex(rashiNumber);
  return {
    number: Number(house?.number || index + 1),
    sign: rashiIndex === null ? null : SIGNS[rashiIndex],
    signIndex: rashiIndex,
    lord: signLordFromRashi(rashiNumber),
    planets: Array.isArray(house?.planets) ? house.planets.slice() : [],
    wholeSignHouse: ascendantSignIndex === null || rashiIndex === null
      ? null
      : ((rashiIndex - ascendantSignIndex + 12) % 12) + 1
  };
}

function mapVargaChart(kundli, key, definition, timeUnknown) {
  const raw = kundli.vargas && kundli.vargas[key];
  if (!raw || !raw.planets) return null;
  const ascRashiIndex = timeUnknown ? null : signIndex(raw.ascendant?.rashi);
  const planets = {};
  for (const name of PLANETS) {
    const item = raw.planets[name];
    if (!item) continue;
    const idx = signIndex(item.rashi);
    planets[name] = {
      sign: item.rashiName || (idx === null ? null : SIGNS[idx]),
      signIndex: idx
    };
  }
  return {
    key,
    name: definition[1],
    traditionalDomain: definition[2],
    ascendant: timeUnknown ? null : {
      sign: raw.ascendant?.rashiName || (ascRashiIndex === null ? null : SIGNS[ascRashiIndex]),
      signIndex: ascRashiIndex
    },
    planets,
    houses: timeUnknown ? [] : (Array.isArray(raw.houses)
      ? raw.houses.map(mapHouse)
      : [])
  };
}

function mapDrishti(kundli, timeUnknown) {
  if (timeUnknown || !kundli.drishti) return null;
  const value = kundli.drishti;
  const planets = Object.entries(value.planetAspects || {}).map(([name, item]) => ({
    planet: name,
    sourceHouse: Number(item.sourceHouse),
    sourceSign: SIGNS[signIndex(item.sourceRashi)] || null,
    aspects: Array.isArray(item.aspectedHouses)
      ? item.aspectedHouses.map(aspect => ({
          house: Number(aspect.house),
          sign: SIGNS[signIndex(aspect.rashi)] || null,
          type: String(aspect.type || '')
        }))
      : [],
    aspectedPlanets: Array.isArray(item.aspectedPlanets)
      ? item.aspectedPlanets.map(aspect => ({
          planet: String(aspect.planet),
          house: Number(aspect.house),
          type: String(aspect.type || '')
        }))
      : []
  }));
  return {
    method: 'Rule-based Parashari sign/house drishti from the calculation library',
    planets,
    mutualAspects: Array.isArray(value.mutualAspects)
      ? value.mutualAspects.map(item => ({
          planet1: item.planet1,
          planet2: item.planet2,
          planet1AspectOnPlanet2: item.planet1AspectOnPlanet2,
          planet2AspectOnPlanet1: item.planet2AspectOnPlanet1
        }))
      : []
  };
}

function mapYogas(kundli, timeUnknown) {
  if (timeUnknown) return [];
  try {
    const report = getYogasAndDoshas(kundli, { lang: 'en' }) || {};
    const groups = [
      ['rajaYogas', 'rule-library match; review conditions'],
      ['dhanaYogas', 'rule-library match; review conditions'],
      ['mahapurushaYogas', 'rule-library match; review conditions'],
      ['specialAuspiciousYogas', 'rule-library match; review conditions'],
      ['vipreetRajYogas', 'rule-library match; review conditions'],
      ['inauspiciousDoshas', 'review required']
    ];
    const output = [];
    for (const [key, status] of groups) {
      for (const item of Array.isArray(report[key]) ? report[key] : []) {
        const name = typeof item === 'string' ? item : item.name;
        if (!name) continue;
        const planets = Array.isArray(item.planets)
          ? item.planets.join(', ')
          : item.planet || '';
        output.push({
          name: String(name),
          category: key,
          basis: String(item.description || item.basis || (planets
            ? 'Rule-library indicator involving ' + planets + '.'
            : 'Rule-library indicator; detailed conditions were not returned.')),
          status,
          sourceDetails: item.conditions || item.details || null
        });
      }
    }
    return output.slice(0, 60);
  } catch (_) {
    return [];
  }
}

/**
 * Deterministic chart adapter. utcInstant must already represent the local
 * birth date/time converted using the IANA time zone or the historical offset
 * in force on the birth date. The library's predictive scores are not used.
 */
function computeVedicChart(input, options = {}) {
  const birthDate = new Date(input.utcInstant);
  if (!Number.isFinite(birthDate.getTime())) throw new Error('A valid UTC birth instant is required.');
  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude is out of range.');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude is out of range.');

  const now = options.asOf instanceof Date ? options.asOf : new Date();
  if (!Number.isFinite(now.getTime())) throw new Error('A valid calculation reference date is required.');
  const timeUnknown = input.timeAccuracy === 'unknown';
  const observer = new Observer(latitude, longitude, 0);
  const kundli = getKundli(birthDate, observer, {
    ayanamsa: 'lahiri',
    houseSystem: 'whole_sign',
    includeChalit: true,
    includeSpecialLagnas: true,
    includeArudhas: true,
    includeReferenceCharts: true
  });

  const moon = kundli.planets.Moon;
  if (!moon || !Number.isFinite(moon.longitude)) throw new Error('The calculation library did not return a valid Moon position.');
  const dashaResult = calculateVimshottariDasha(moon.longitude, birthDate, now);
  const rawVargas = VARGAS
    .map(definition => mapVargaChart(kundli, definition[0], definition, timeUnknown))
    .filter(Boolean);
  const vargas = Object.fromEntries(rawVargas.map(item => [item.key, item]));

  const positions = PLANETS.map(name => {
    const planet = kundli.planets[name];
    if (!planet || !Number.isFinite(planet.longitude)) throw new Error('Missing calculated position for ' + name + '.');
    const d9Planet = vargas.d9?.planets?.[name] || null;
    const house = timeUnknown
      ? null
      : (kundli.houses.find(item => Array.isArray(item.planets) && item.planets.includes(name)) || {}).number || null;
    return {
      planet: name,
      siderealLongitude: Number(planet.longitude.toFixed(8)),
      sign: planet.rashiName,
      signIndex: signIndex(planet.rashi),
      degreeInSign: Number(planet.degree.toFixed(6)),
      degreeFormatted: formatLongitudeInSign(planet.longitude),
      house,
      navamsaSign: d9Planet ? d9Planet.sign : null,
      nakshatra: planet.nakshatra,
      nakshatraLord: planet.nakshatraLord,
      pada: planet.pada,
      isRetrograde: Boolean(planet.isRetrograde),
      isCombust: Boolean(planet.isCombust),
      isVargottama: Boolean(planet.isVargottama),
      dignity: planet.dignity || null
    };
  });

  const ascendant = timeUnknown ? null : {
    planet: 'Ascendant',
    isAscendant: true,
    sign: kundli.ascendant.rashiName,
    signIndex: signIndex(kundli.ascendant.rashi),
    degreeInSign: Number((kundli.ascendant.longitude % 30).toFixed(8)),
    degreeFormatted: formatLongitudeInSign(kundli.ascendant.longitude),
    navamsaSign: vargas.d9?.ascendant?.sign || null,
    house: 1
  };

  const dashaPeriods = Array.isArray(dashaResult.mahadashas) ? dashaResult.mahadashas : [];
  const periods = dashaPeriods.map(period => mapDashaPeriod(period)).filter(Boolean);
  const currentMaha = dashaResult.currentMahadasha;
  const currentAntar = dashaResult.currentAntar;
  const currentPratyantar = dashaResult.currentPratyantar;
  const current = currentMaha ? {
    maha: currentMaha.planet,
    antara: currentAntar?.planet || null,
    pratyantara: currentPratyantar?.planet || null,
    mahaStart: isoDate(currentMaha.startTime),
    mahaEnd: isoDate(currentMaha.endTime),
    antaraStart: isoDate(currentAntar?.startTime),
    antaraEnd: isoDate(currentAntar?.endTime),
    pratyantaraStart: isoDate(currentPratyantar?.startTime),
    pratyantaraEnd: isoDate(currentPratyantar?.endTime)
  } : null;

  const ascendantSignIndex = timeUnknown ? null : signIndex(kundli.ascendant.rashi);
  const houses = timeUnknown ? [] : (Array.isArray(kundli.houses)
    ? kundli.houses.map((house, index) => mapHouse(house, index, ascendantSignIndex))
    : []);
  const ayanamsaDegrees = getAyanamsa(birthDate, 'lahiri');
  const timeWarnings = [];
  if (timeUnknown) {
    timeWarnings.push('Birth time is unknown. A local-noon placeholder is used for time-sensitive planetary values. Ascendant, houses, divisional-chart Ascendants, Chalit, special lagnas, Arudha Padas and Yoga/Doṣa checks are withheld. Moon Nakshatra and Vimshottari periods are provisional until the actual birth time is known.');
  } else if (input.timeAccuracy === 'approximate') {
    timeWarnings.push('Approximate birth time: Ascendant, all divisional-chart Ascendants, house-based interpretation, Chalit and time-sensitive varga boundaries are provisional.');
  }
  if (input.timeAccuracy === 'approximate' || timeUnknown) {
    timeWarnings.push('D30 and D60 are especially sensitive to small longitude/time differences. Do not interpret them as firm when birth-time precision is uncertain.');
  }

  return {
    profile: {
      name: String(input.name || 'Birth Chart').slice(0, 100),
      birthDate: input.birthDate,
      birthTime: timeUnknown ? null : input.birthTime,
      timeAccuracy: input.timeAccuracy || 'exact',
      place: String(input.place || '').slice(0, 120),
      latitude,
      longitude,
      timeZone: input.timeZone || null,
      utcOffsetMinutes: Number(input.utcOffsetMinutes),
      utcInstant: birthDate.toISOString()
    },
    calculation: {
      engine: '@prisri/jyotish 1.1.15 + astronomy-engine',
      engineVersion: '1.1.15',
      zodiac: 'Sidereal',
      ayanamsa: 'Lahiri (Chitrapaksha)',
      ayanamsaDegrees: Number(ayanamsaDegrees.toFixed(8)),
      houseSystem: 'Whole-sign',
      nodeModel: 'Mean lunar node',
      timeZone: input.timeZone || null,
      resolvedUtcOffsetMinutes: Number(input.utcOffsetMinutes),
      dashaYearLengthDays: 365.2425,
      calculationAsOf: now.toISOString(),
      vargaSet: rawVargas.map(item => item.name),
      status: 'Calculated with the pinned Jyotish engine. Independent reference coverage and practitioner review remain separate validation gates.'
    },
    ascendant,
    moon: {
      sign: moon.rashiName,
      siderealLongitude: Number(moon.longitude.toFixed(8)),
      degreeInSign: Number(moon.degree.toFixed(6)),
      nakshatra: moon.nakshatra,
      pada: moon.pada,
      nakshatraLord: moon.nakshatraLord
    },
    positions,
    houses,
    vargas,
    grahaDrishti: mapDrishti(kundli, timeUnknown),
    specialLagnas: timeUnknown ? null : (kundli.specialLagnas || null),
    arudhaPadas: timeUnknown ? null : (kundli.arudhaPadas || null),
    chalit: timeUnknown ? null : (kundli.chalit || null),
    referenceCharts: timeUnknown ? null : {
      chandra: kundli.chandraKundli || null,
      surya: kundli.suryaKundli || null
    },
    yogas: mapYogas(kundli, timeUnknown),
    dasha: {
      system: 'Vimshottari',
      yearLengthDays: 365.2425,
      birthMahadashaLord: dashaPeriods[0] ? dashaPeriods[0].planet : moon.nakshatraLord,
      balanceAtBirthYears: dashaPeriods[0]
        ? Number(dashaPeriods[0].durationYears.toFixed(8))
        : null,
      current,
      periods
    },
    timeWarnings,
    limitations: [
      'Calculation convention: Lahiri Chitrapaksha, mean lunar node and whole-sign houses.',
      'The application exposes the classical Shodashavarga set returned by the pinned calculation library. This is not a substitute for independent numerical validation of every divisional boundary.',
      'Yoga/Doṣa outputs are rule-library indicators. Tradition-specific conditions, cancellations, strength judgements and practitioner interpretation remain review requirements.',
      'D30 and D60 are highly sensitive to exact birth time and longitude. Treat them as provisional when birth-time accuracy is not exact.',
      'Career, marriage, health and wealth outputs are not measured probabilities or guaranteed outcomes. No third-party life-event prediction scores are used.',
      'Panchanga sunrise, local sunrise/sunset and location-specific observables are not included in this chart payload.'
    ]
  };
}

module.exports = { computeVedicChart, formatLongitudeInSign, VARGAS, SIGN_LORDS };
