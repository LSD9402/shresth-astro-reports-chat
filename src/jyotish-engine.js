'use strict';

const {
  getKundli,
  Observer,
  getAyanamsa,
  calculateVimshottariDasha,
  getYogasAndDoshas
} = require('@prisri/jyotish');

const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

function isoDate(value) {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return null;
  return value.toISOString().slice(0, 10);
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

function mapDashaPeriod(period) {
  return {
    lord: period.planet,
    durationYears: Number(period.durationYears || 0),
    start: isoDate(period.startTime),
    end: isoDate(period.endTime),
    subPeriods: Array.isArray(period.antars)
      ? period.antars.map(antar => ({
          lord: antar.planet,
          durationYears: Number(antar.durationYears || 0),
          start: isoDate(antar.startTime),
          end: isoDate(antar.endTime)
        }))
      : []
  };
}

function mapYogas(kundli, timeUnknown) {
  if (timeUnknown) return [];
  try {
    const report = getYogasAndDoshas(kundli, { lang: 'en' });
    const groups = [
      ['rajaYogas', 'rule matched'],
      ['dhanaYogas', 'rule matched'],
      ['mahapurushaYogas', 'rule matched'],
      ['specialAuspiciousYogas', 'rule matched'],
      ['vipreetRajYogas', 'rule matched'],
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
          basis: planets
            ? 'Rule-library indicator involving ' + planets + '.'
            : 'Rule-library indicator; see the calculation notes.',
          status
        });
      }
    }
    return output.slice(0, 30);
  } catch (error) {
    // A yoga detector failure must not invalidate an otherwise valid chart.
    return [];
  }
}

/**
 * Deterministic chart adapter. utcInstant must already represent the user's
 * local birth date/time converted using the UTC offset in force at birth.
 * The library is used for astronomical and classical chart calculations only;
 * its life-event prediction scores are deliberately not used.
 */
function computeVedicChart(input, options = {}) {
  const birthDate = new Date(input.utcInstant);
  if (!Number.isFinite(birthDate.getTime())) throw new Error('A valid UTC birth instant is required.');
  const latitude = Number(input.latitude);
  const longitude = Number(input.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude is out of range.');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude is out of range.');

  const now = options.asOf instanceof Date ? options.asOf : new Date();
  const timeUnknown = input.timeAccuracy === 'unknown';
  const observer = new Observer(latitude, longitude, 0);
  const kundli = getKundli(birthDate, observer, {
    ayanamsa: 'lahiri',
    houseSystem: 'whole_sign'
  });

  const moon = kundli.planets.Moon;
  const dashaResult = calculateVimshottariDasha(moon.longitude, birthDate, now);
  const positions = PLANETS.map(name => {
    const planet = kundli.planets[name];
    const d9Planet = kundli.vargas && kundli.vargas.d9 && kundli.vargas.d9.planets
      ? kundli.vargas.d9.planets[name]
      : null;
    const house = timeUnknown
      ? null
      : (kundli.houses.find(item => Array.isArray(item.planets) && item.planets.includes(name)) || {}).number || null;
    return {
      planet: name,
      siderealLongitude: Number(planet.longitude.toFixed(8)),
      sign: planet.rashiName,
      signIndex: planet.rashi - 1,
      degreeInSign: Number(planet.degree.toFixed(6)),
      degreeFormatted: formatLongitudeInSign(planet.longitude),
      house,
      navamsaSign: d9Planet ? d9Planet.rashiName : null,
      nakshatra: planet.nakshatra,
      nakshatraLord: planet.nakshatraLord,
      pada: planet.pada,
      isRetrograde: Boolean(planet.isRetrograde),
      dignity: planet.dignity
    };
  });

  const ascendant = timeUnknown ? null : {
    planet: 'Ascendant',
    isAscendant: true,
    sign: kundli.ascendant.rashiName,
    signIndex: kundli.ascendant.rashi - 1,
    degreeInSign: Number(kundli.ascendant.longitude % 30),
    degreeFormatted: formatLongitudeInSign(kundli.ascendant.longitude),
    navamsaSign: kundli.vargas && kundli.vargas.d9
      ? kundli.vargas.d9.ascendant.rashiName
      : null,
    house: 1
  };

  const mahadashas = Array.isArray(dashaResult.mahadashas)
    ? dashaResult.mahadashas
    : [];
  const periods = mahadashas.map(mapDashaPeriod);
  const currentMaha = dashaResult.currentMahadasha;
  const currentAntar = dashaResult.currentAntar;
  const current = currentMaha && currentAntar
    ? {
        maha: currentMaha.planet,
        antara: currentAntar.planet,
        mahaStart: isoDate(currentMaha.startTime),
        mahaEnd: isoDate(currentMaha.endTime)
      }
    : null;

  const ayanamsaDegrees = getAyanamsa(birthDate, 'lahiri');
  const timeWarnings = [];
  if (timeUnknown) {
    timeWarnings.push('Birth time is unknown. Planet positions and Moon Nakshatra use a local-noon placeholder. Lagna, houses and Yoga/Doṣa checks are withheld. Moon Nakshatra and Vimshottari periods are provisional until the actual birth time is known.');
  } else if (input.timeAccuracy === 'approximate') {
    timeWarnings.push('Approximate birth time: Ascendant, divisional ascendants and house-based interpretation are provisional.');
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
      status: 'Swiss Ephemeris reference fixtures are supplied by the engine project; this application still requires its own regression and practitioner review.'
    },
    ascendant,
    moon: {
      sign: moon.rashiName,
      nakshatra: moon.nakshatra,
      pada: moon.pada,
      nakshatraLord: moon.nakshatraLord
    },
    positions,
    yogas: mapYogas(kundli, timeUnknown),
    dasha: {
      system: 'Vimshottari',
      birthMahadashaLord: dashaResult.mahadashas[0] ? dashaResult.mahadashas[0].planet : moon.nakshatraLord,
      balanceAtBirthYears: dashaResult.mahadashas[0]
        ? Number(dashaResult.mahadashas[0].durationYears.toFixed(8))
        : null,
      current,
      periods: periods.slice(0, 12)
    },
    timeWarnings,
    limitations: [
      'Calculation convention: Lahiri Chitrapaksha, mean lunar node and whole-sign houses.',
      'The engine package includes three committed Swiss Ephemeris comparison fixtures; Shresth Astro must independently expand this to a broader date, location and boundary test set.',
      'Yoga/Doṣa checks are rule-library indicators. Tradition-specific conditions, cancellation rules and strength judgements require practitioner review.',
      'Career, marriage, health and wealth scores from third-party prediction modules are not used as measured probabilities or guaranteed outcomes.',
      'Birth time and historical UTC offset must be correct. The application currently accepts a manually supplied UTC offset and does not automatically resolve historical daylight-saving rules.'
    ]
  };
}

module.exports = { computeVedicChart, formatLongitudeInSign };
