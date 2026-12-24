'use strict';

const Astronomy = require('astronomy-engine');
const core = require('../src/vedic-core');

function ayanamsa(date) {
  const year = date.getUTCFullYear() + (date.getUTCMonth() + 0.5) / 12;
  return 23.85675 + (year - 2000) * 0.013968;
}

function meanNode(date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  return core.wrap360(125.04452 - 1934.136261 * t + 0.0020708 * t * t + t * t * t / 450000);
}

function tropical(body, date) {
  if (body === 'Sun') return Astronomy.SunPosition(date).elon;
  if (body === 'Moon') return Astronomy.EclipticGeoMoon(date).lon;
  return Astronomy.Ecliptic(Astronomy.GeoVector(body, date, true)).elon;
}

function ascendant(date, latitude, longitude) {
  const theta = core.wrap360(Astronomy.SiderealTime(date) * 15 + longitude) * Math.PI / 180;
  const phi = latitude * Math.PI / 180;
  const centuries = (date.getTime() / 86400000 + 2440587.5 - 2451545) / 36525;
  const obliquity = (23.439291 - 0.0130042 * centuries) * Math.PI / 180;
  return core.wrap360(
    Math.atan2(-Math.cos(theta), Math.sin(obliquity) * Math.tan(phi) + Math.cos(obliquity) * Math.sin(theta)) * 180 / Math.PI
  );
}

module.exports = function (req, res) {
  if (req.method !== 'POST') {
    if (typeof res.setHeader === 'function') res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'POST required' });
  }

  try {
    const body = req.body || {};
    const [year, month, day] = String(body.birthDate || '').split('-').map(Number);
    const accuracy = ['exact', 'approximate', 'unknown'].includes(body.timeAccuracy)
      ? body.timeAccuracy
      : 'exact';
    const timeUnknown = accuracy === 'unknown';
    const [hour, minute] = timeUnknown
      ? [12, 0]
      : String(body.birthTime || '').split(':').map(Number);

    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const utcOffsetMinutes = Number(body.utcOffsetMinutes);

    if (
      !year || !month || !day ||
      (!timeUnknown && (!Number.isFinite(hour) || !Number.isFinite(minute))) ||
      ![latitude, longitude, utcOffsetMinutes].every(Number.isFinite)
    ) {
      return res.status(400).json({
        ok: false,
        error: timeUnknown
          ? 'Birth date, coordinates and UTC offset are required when birth time is unknown.'
          : 'Birth date, time, coordinates and UTC offset are required.'
      });
    }

    const dateCheck = new Date(Date.UTC(year, month - 1, day));
    if (
      dateCheck.getUTCFullYear() !== year ||
      dateCheck.getUTCMonth() !== month - 1 ||
      dateCheck.getUTCDate() !== day ||
      hour < 0 || hour > 23 || minute < 0 || minute > 59
    ) {
      return res.status(400).json({ ok: false, error: 'Invalid birth date or time.' });
    }

    if (
      latitude < -90 || latitude > 90 ||
      longitude < -180 || longitude > 180 ||
      utcOffsetMinutes < -840 || utcOffsetMinutes > 840
    ) {
      return res.status(400).json({ ok: false, error: 'Coordinates or UTC offset are out of range.' });
    }

    const utcDate = new Date(
      Date.UTC(year, month - 1, day, hour, minute) - utcOffsetMinutes * 60000
    );
    const ayanamsaDegrees = ayanamsa(utcDate);
    const tropicalAscendant = timeUnknown ? null : ascendant(utcDate, latitude, longitude);
    const siderealAscendant = tropicalAscendant === null
      ? null
      : core.wrap360(tropicalAscendant - ayanamsaDegrees);
    const ascendantSign = siderealAscendant === null
      ? null
      : core.signFromLongitude(siderealAscendant);

    const bodies = [
      ['Sun', Astronomy.Body.Sun],
      ['Moon', Astronomy.Body.Moon],
      ['Mars', Astronomy.Body.Mars],
      ['Mercury', Astronomy.Body.Mercury],
      ['Jupiter', Astronomy.Body.Jupiter],
      ['Venus', Astronomy.Body.Venus],
      ['Saturn', Astronomy.Body.Saturn]
    ];

    function makePosition(name, tropicalLongitude, ascendantIndex, alreadySidereal = false) {
      const siderealLongitude = core.wrap360(
        alreadySidereal ? tropicalLongitude : tropicalLongitude - ayanamsaDegrees
      );
      const sign = core.signFromLongitude(siderealLongitude);
      return {
        planet: name,
        tropicalLongitude: alreadySidereal ? null : Number(tropicalLongitude.toFixed(6)),
        siderealLongitude: Number(siderealLongitude.toFixed(6)),
        sign: sign.name,
        signIndex: sign.index,
        degreeInSign: Number(sign.degree.toFixed(4)),
        degreeFormatted: core.formatDegrees(sign.degree),
        navamsaSign: core.navamsaSign(siderealLongitude).name,
        house: ascendantIndex === undefined
          ? null
          : core.houseFromSign(sign.index, ascendantIndex)
      };
    }

    const positions = bodies.map(([name, body]) =>
      makePosition(name, tropical(body, utcDate), ascendantSign?.index)
    );
    const rahuLongitude = core.wrap360(meanNode(utcDate) - ayanamsaDegrees);
    positions.push(
      makePosition('Rahu', rahuLongitude, ascendantSign?.index, true),
      makePosition('Ketu', core.wrap360(rahuLongitude + 180), ascendantSign?.index, true)
    );

    const ascendantData = ascendantSign
      ? {
          planet: 'Ascendant',
          isAscendant: true,
          sign: ascendantSign.name,
          signIndex: ascendantSign.index,
          degreeInSign: Number(ascendantSign.degree.toFixed(4)),
          degreeFormatted: core.formatDegrees(ascendantSign.degree),
          navamsaSign: core.navamsaSign(siderealAscendant).name,
          house: 1
        }
      : null;

    const moon = positions.find(position => position.planet === 'Moon');
    const nakshatra = core.nakshatraFromLongitude(moon.siderealLongitude);
    const dasha = core.vimshottariTimeline(moon.siderealLongitude, utcDate, new Date());

    return res.status(200).json({
      ok: true,
      chart: {
        profile: {
          name: String(body.name || 'Birth Chart').slice(0, 100),
          birthDate: body.birthDate,
          birthTime: timeUnknown ? null : body.birthTime,
          timeAccuracy: accuracy,
          place: String(body.place || '').slice(0, 120),
          latitude,
          longitude,
          utcOffsetMinutes,
          utcInstant: utcDate.toISOString()
        },
        calculation: {
          engine: 'Astronomy Engine + independent Vedic rules',
          zodiac: 'Sidereal',
          ayanamsa: 'Lahiri linear approximation',
          ayanamsaDegrees: Number(ayanamsaDegrees.toFixed(6)),
          houseSystem: 'Whole-sign',
          nodeModel: 'Mean lunar node',
          status: 'Beta calculation; reference-chart validation is incomplete.'
        },
        ascendant: ascendantData,
        moon: {
          sign: moon.sign,
          nakshatra: nakshatra.name,
          pada: nakshatra.pada,
          nakshatraLord: nakshatra.lord
        },
        positions,
        yogas: ascendantData
          ? core.detectSimpleYogas([...positions, { ...ascendantData, signIndex: ascendantData.signIndex }])
          : [],
        dasha,
        timeWarnings: timeUnknown
          ? ['Birth time is unknown. A noon placeholder is used for time-independent planetary positions; Lagna, houses and Yogas are withheld. Moon Nakshatra and Dasha may vary with the actual time.']
          : accuracy === 'approximate'
            ? ['Approximate birth time: Ascendant and house interpretations are provisional.']
            : [],
        limitations: [
          'Approximate Lahiri ayanamsa and mean lunar node.',
          'No full Panchanga, Shadbala, Ashtakavarga or Bhava cusps.',
          'Yoga/Doṣa checks are partial and omit cancellation rules.',
          'The calculation engine has not completed independent reference-chart validation.'
        ]
      }
    });
  } catch (error) {
    console.error('Chart calculation failed', error);
    return res.status(500).json({
      ok: false,
      error: 'Calculation failed. Confirm dependencies and birth details.'
    });
  }
};
