'use strict';

const {
  getKundli,
  Observer,
  getAyanamsa,
  calculateVimshottariDasha,
  getYogasAndDoshas,
  getPanchangam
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
  ['d1', 'D1 Rashi', 'Foundational natal chart', 'core'],
  ['d2', 'D2 Hora', 'Resources and sustenance', 'core'],
  ['d3', 'D3 Drekkana', 'Effort, courage and co-borns', 'core'],
  ['d4', 'D4 Chaturthamsha', 'Home, property and foundations', 'core'],
  ['d5', 'D5 Panchamsha', 'Authority and distinction; supplementary division', 'supplementary'],
  ['d6', 'D6 Shashthamsha', 'Challenges and service; supplementary division', 'supplementary'],
  ['d7', 'D7 Saptamsha', 'Progeny and creative continuity', 'core'],
  ['d8', 'D8 Ashtamsha', 'Transformative themes; supplementary division', 'supplementary'],
  ['d9', 'D9 Navamsha', 'Dharma and relationship significators', 'core'],
  ['d10', 'D10 Dashamsha', 'Work, vocation and public role', 'core'],
  ['d11', 'D11 Rudramsha', 'Obstacles and disruptive themes; supplementary division', 'supplementary'],
  ['d12', 'D12 Dwadashamsha', 'Parents and lineage', 'core'],
  ['d16', 'D16 Shodashamsha', 'Vehicles and comforts', 'core'],
  ['d20', 'D20 Vimshamsha', 'Worship and spiritual practice', 'core'],
  ['d24', 'D24 Chaturvimshamsha', 'Learning and education', 'core'],
  ['d27', 'D27 Bhamsha', 'Strength and resilience', 'core'],
  ['d30', 'D30 Trimshamsha', 'Difficulties and vulnerabilities', 'core'],
  ['d40', 'D40 Khavedamsha', 'Auspicious and inauspicious tendencies', 'core'],
  ['d45', 'D45 Akshavedamsha', 'Character and conduct', 'core'],
  ['d60', 'D60 Shashtiamsha', 'Fine-grained traditional analysis', 'core']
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
  // Keep the report payload bounded: Mahadasha -> Antardasha is retained
  // for the complete timeline; the active Pratyantardasha is returned separately.
  const children = depth === 0 && Array.isArray(period.antars) ? period.antars : [];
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
    planets: Array.isArray(house?.planets) ? house.planets.filter(name => PLANETS.includes(name)) : [],
    wholeSignHouse: !Number.isInteger(ascendantSignIndex) || rashiIndex === null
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
      signIndex: idx,
      house: ascRashiIndex === null || idx === null ? null : ((idx - ascRashiIndex + 12) % 12) + 1
    };
  }
  return {
    key,
    name: definition[1],
    traditionalDomain: definition[2],
    classification: definition[3],
    ascendant: timeUnknown ? null : {
      sign: raw.ascendant?.rashiName || (ascRashiIndex === null ? null : SIGNS[ascRashiIndex]),
      signIndex: ascRashiIndex
    },
    planets
  };
}

function mapAshtakavarga(kundli, timeUnknown) {
  if (timeUnknown || !kundli.ashtakavarga) return null;
  const source = kundli.ashtakavarga;
  const bav = source.bav || {};
  const planets = Object.entries(bav).map(([name, item]) => ({
    planet: name,
    totalBindus: Number(item.totalBindus || 0),
    bySign: Array.isArray(item.byRashi) ? item.byRashi.slice(0, 12) : [],
    byHouse: Array.isArray(item.byHouse) ? item.byHouse.slice(0, 12) : []
  }));
  const sav = source.sav || {};
  return {
    method: 'Ashtakavarga bindu totals returned by the calculation library',
    planets,
    sarva: {
      totalBindus: Number(sav.totalBindus || 0),
      bySign: Array.isArray(sav.byRashi) ? sav.byRashi.slice(0, 12) : [],
      byHouse: Array.isArray(sav.byHouse) ? sav.byHouse.slice(0, 12) : [],
      strongestHouse: Number.isFinite(sav.strongestHouse) ? sav.strongestHouse : null,
      weakestHouse: Number.isFinite(sav.weakestHouse) ? sav.weakestHouse : null,
      averageBindus: Number.isFinite(sav.averageBindus) ? sav.averageBindus : null,
      houseStrengths: Array.isArray(sav.houseStrengths) ? sav.houseStrengths.map(item => ({
        house: Number(item.house),
        sign: SIGNS[signIndex(item.rashi)] || null,
        bindus: Number(item.bindus),
        strength: String(item.strength || ''),
        category: String(item.category || '')
      })) : []
    }
  };
}

function mapSpecialLagnas(kundli, timeUnknown) {
  if (timeUnknown || !kundli.specialLagnas) return null;
  const result = {};
  for (const [key, item] of Object.entries(kundli.specialLagnas)) {
    if (!item || typeof item !== 'object') continue;
    const rashi = Number(item.rashi);
    const idx = signIndex(rashi);
    result[key] = {
      sign: item.rashiName || (idx === null ? null : SIGNS[idx]),
      signIndex: idx,
      longitude: Number.isFinite(item.longitude) ? Number(item.longitude) : null,
      degree: Number.isFinite(item.degree) ? Number(item.degree) : null,
      minute: Number.isFinite(item.minute) ? Number(item.minute) : null,
      totalKalas: Number.isFinite(item.totalKalas) ? Number(item.totalKalas) : null
    };
  }
  return result;
}

function mapArudhaPadas(kundli, timeUnknown) {
  if (timeUnknown || !kundli.arudhaPadas) return null;
  const source = kundli.arudhaPadas;
  const values = Array.isArray(source.all) ? source.all : Object.values(source);
  return values.filter(item => item && typeof item === 'object' && Number.isFinite(Number(item.rashi)))
    .map(item => ({
      pada: Number(item.pada),
      code: String(item.code || ''),
      name: String(item.name || ''),
      sign: item.rashiName || SIGNS[signIndex(item.rashi)] || null,
      houseNumber: Number.isFinite(Number(item.houseNumber)) ? Number(item.houseNumber) : null,
      lord: item.lord || null
    }));
}

function mapChalit(kundli, timeUnknown) {
  if (timeUnknown || !kundli.chalit) return null;
  const source = kundli.chalit;
  return {
    system: source.system || null,
    ascendant: source.ascendant ? {
      sign: source.ascendant.rashiName || SIGNS[signIndex(source.ascendant.rashi)] || null,
      longitude: Number.isFinite(source.ascendant.longitude) ? Number(source.ascendant.longitude) : null
    } : null,
    planets: Array.isArray(source.planets) ? source.planets.map(item => ({
      planet: item.name,
      rashi: item.rashiName || SIGNS[signIndex(Number(item.rashi) + 1)] || null,
      rashiHouse: Number.isFinite(item.rashiHouse) ? item.rashiHouse : null,
      house: Number.isFinite(item.house) ? item.house : null,
      shifted: Number.isFinite(item.shifted) ? item.shifted : null,
      housePositionDegree: Number.isFinite(item.housePositionDegree) ? item.housePositionDegree : null
    })) : [],
    houses: Array.isArray(source.housesCusps) ? source.housesCusps.map(item => ({
      house: Number(item.houseNumber),
      sign: item.rashiName || SIGNS[signIndex(item.rashi)] || null,
      startLongitude: Number.isFinite(item.startLongitude) ? item.startLongitude : null,
      endLongitude: Number.isFinite(item.endLongitude) ? item.endLongitude : null
    })) : []
  };
}

function mapBirthPanchanga(date, observer, timezoneOffsetMinutes, timeAccuracy) {
  if (timeAccuracy === 'unknown' || typeof getPanchangam !== 'function') return null;
  try {
    const p = getPanchangam(date, observer, {
      timezoneOffset: Number(timezoneOffsetMinutes),
      lang: 'en'
    });
    if (!p) return null;
    return {
      basis: 'Local sunrise-anchored Panchanga for the birth civil date',
      provisional: timeAccuracy !== 'exact',
      tithi: { number: Number(p.tithi), name: p.tithiName || null },
      nakshatra: { number: Number(p.nakshatra), name: p.nakshatraName || null, lord: p.nakshatraLord || null, pada: Number(p.nakshatraPada) || null },
      yoga: { number: Number(p.yoga), name: p.yogaName || null },
      karana: p.karana || null,
      vara: { number: Number(p.vara), name: p.varaName || null },
      paksha: p.paksha || null,
      masa: p.masa ? { name: p.masa.name || null, isAdhika: Boolean(p.masa.isAdhika) } : null,
      ritu: p.ritu || null,
      ayana: p.ayanaName || null,
      samvat: p.samvat ? {
        vikram: Number(p.samvat.vikram) || null,
        shaka: Number(p.samvat.shaka) || null,
        samvatsara: p.samvat.samvatsara || null
      } : null,
      sunrise: isoInstant(p.sunrise),
      sunset: isoInstant(p.sunset),
      tithiStart: isoInstant(p.tithiStartTime),
      tithiEnd: isoInstant(p.tithiEndTime),
      nakshatraStart: isoInstant(p.nakshatraStartTime),
      nakshatraEnd: isoInstant(p.nakshatraEndTime),
      yogaEnd: isoInstant(p.yogaEndTime),
      sunriseBasedSpecialYogas: Array.isArray(p.specialYogas)
        ? p.specialYogas.map(item => typeof item === 'string' ? item : item.name || JSON.stringify(item)).slice(0, 20)
        : []
    };
  } catch (error) {
    return {
      basis: 'Birth Panchanga unavailable for this date/location',
      provisional: timeAccuracy !== 'exact',
      error: error?.message || 'Panchanga calculation unavailable'
    };
  }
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
  if (timeUnknown) {
    return {
      items: [],
      status: 'withheld_unknown_birth_time',
      message: 'Yoga and Doṣa assessment is withheld because the birth time is unknown.'
    };
  }
  try {
    const report = getYogasAndDoshas(kundli, { lang: 'en' });
    if (!report || typeof report !== 'object') {
      return {
        items: [],
        status: 'unavailable',
        message: 'The calculation library did not return a Yoga and Doṣa assessment.'
      };
    }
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
    const items = output.slice(0, 60);
    return {
      items,
      status: 'evaluated',
      message: items.length
        ? 'The rule library returned indicators. Each requires review of full classical conditions and cancellations.'
        : 'The rule library returned no matches. This is not proof that no Yoga or Doṣa exists.'
    };
  } catch (_) {
    return {
      items: [],
      status: 'unavailable',
      message: 'Yoga and Doṣa assessment could not be completed by the calculation library.'
    };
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
  const yogaAssessment = mapYogas(kundli, timeUnknown);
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
    birthPanchanga: mapBirthPanchanga(birthDate, observer, input.utcOffsetMinutes, input.timeAccuracy || 'exact'),
    vargas,
    grahaDrishti: mapDrishti(kundli, timeUnknown),
    specialLagnas: mapSpecialLagnas(kundli, timeUnknown),
    arudhaPadas: mapArudhaPadas(kundli, timeUnknown),
    chalit: mapChalit(kundli, timeUnknown),
    ashtakavarga: mapAshtakavarga(kundli, timeUnknown),
    referenceCharts: timeUnknown ? null : { chandra: 'Derived from D1 Moon sign', surya: 'Derived from D1 Sun sign' },
    yogas: yogaAssessment.items,
    yogaAssessment: { status: yogaAssessment.status, message: yogaAssessment.message },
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
