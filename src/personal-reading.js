'use strict';

const { HOUSE_THEMES, GRAHA_SIGNIFICATIONS } = require('./interpretation-engine');

function byPlanet(chart) {
  return Object.fromEntries((chart?.positions || []).map(item => [item.planet, item]));
}

function placementLine(planet) {
  if (!planet) return 'The relevant planetary placement was not returned by the calculation engine.';
  const house = planet.house ? ' in house ' + planet.house : '';
  const retrograde = planet.isRetrograde ? ', retrograde' : '';
  const combust = planet.isCombust ? ', combust' : '';
  return planet.planet + ' is in ' + planet.sign + ' at ' + (planet.degreeFormatted || 'an unformatted degree') +
    house + retrograde + combust + (planet.nakshatra ? ', in ' + planet.nakshatra : '') + '.';
}

function houseSnapshot(chart, number) {
  const house = (chart?.houses || []).find(item => Number(item.number) === number);
  if (!house) return null;
  const planets = byPlanet(chart);
  const lord = planets[house.lord] || null;
  return {
    number,
    sign: house.sign || null,
    lord: house.lord || null,
    occupants: (house.planets || []).slice(),
    aspects: (house.aspects || []).slice(),
    lordPlacement: lord ? {
      planet: lord.planet, sign: lord.sign, house: lord.house,
      degreeFormatted: lord.degreeFormatted, dignity: lord.dignity,
      isRetrograde: Boolean(lord.isRetrograde), isCombust: Boolean(lord.isCombust)
    } : null
  };
}

function houseSentence(chart, number) {
  const item = houseSnapshot(chart, number);
  if (!item) return 'House ' + number + ' is withheld because an exact Ascendant-based chart is not available.';
  const theme = HOUSE_THEMES[number] || 'its traditional life themes';
  const occupants = item.occupants.length ? ' It contains ' + item.occupants.join(', ') + '.' : ' No Graha occupies it in the supplied D1 chart.';
  const lord = item.lordPlacement
    ? ' Its lord ' + item.lord + ' is placed in ' + item.lordPlacement.sign +
      (item.lordPlacement.house ? ', house ' + item.lordPlacement.house : '') +
      (item.lordPlacement.dignity ? ' (' + item.lordPlacement.dignity + ')' : '') + '.'
    : ' Its lord placement was not returned.';
  return 'House ' + number + ' (' + theme + ') is ' + item.sign + ' and ruled by ' + item.lord + '.' + occupants + lord;
}

function dashaLine(chart) {
  const current = chart?.dasha?.current;
  if (!current?.maha) return 'A current Vimshottari period was not returned by the calculation engine.';
  return 'At the report reference time, the running period is ' + current.maha +
    (current.antara ? ' Mahadasha / ' + current.antara + ' Antardasha' : ' Mahadasha') +
    (current.pratyantara ? ' / ' + current.pratyantara + ' Pratyantardasha' : '') +
    (current.mahaStart && current.mahaEnd ? ' (' + current.mahaStart + ' to ' + current.mahaEnd + ')' : '') + '.';
}

function buildPersonalReading(chart) {
  if (!chart || !Array.isArray(chart.positions) || !chart.moon) {
    throw new Error('A server-calculated birth chart is required to build a personal reading.');
  }
  const planets = byPlanet(chart);
  const lagna = chart.ascendant;
  const moon = planets.Moon;
  const d9 = chart.vargas?.d9;
  const d10 = chart.vargas?.d10;
  const ascLord = lagna ? planets[chart.houses?.[0]?.lord] : null;
  const tenth = houseSnapshot(chart, 10);
  const second = houseSnapshot(chart, 2);
  const seventh = houseSnapshot(chart, 7);
  const eleventh = houseSnapshot(chart, 11);
  const fifth = houseSnapshot(chart, 5);
  const ninth = houseSnapshot(chart, 9);
  const sixth = houseSnapshot(chart, 6);
  const twelfth = houseSnapshot(chart, 12);
  const d10Asc = d10?.ascendant?.sign || null;
  const d9Asc = d9?.ascendant?.sign || null;

  const identityParts = [];
  if (lagna) {
    identityParts.push('Your Ascendant is ' + lagna.sign + ' at ' + (lagna.degreeFormatted || 'a calculated degree') + '.');
    if (ascLord) identityParts.push('Its ruler ' + ascLord.planet + ' is in ' + ascLord.sign +
      (ascLord.house ? ', house ' + ascLord.house : '') + ', linking the way you approach life with ' +
      (HOUSE_THEMES[ascLord.house] || 'the ruler’s traditional significations') + '.');
  } else {
    identityParts.push('Your birth time is unknown, so the Ascendant and house-based personality analysis is withheld. The Moon sign and Nakshatra remain available as a more limited basis.');
  }
  if (moon) identityParts.push('Your natal Moon is in ' + moon.sign + ', in ' +
    (moon.nakshatra || chart.moon.nakshatra || 'an unavailable Nakshatra') +
    (moon.pada ? ', Pada ' + moon.pada : '') + '. This is the emotional and habitual-response anchor used in the reading.');
  if (chart.timeWarnings?.length) identityParts.push('Birth-time qualification: ' + chart.timeWarnings.join(' '));

  const careerParts = [
    houseSentence(chart, 10),
    houseSentence(chart, 6),
    houseSentence(chart, 11)
  ];
  if (tenth?.lordPlacement) {
    const significations = GRAHA_SIGNIFICATIONS[tenth.lord] || [];
    careerParts.push('The 10th-house ruler ' + tenth.lord + ' carries the traditional themes of ' +
      significations.join(', ') + '. Its placement is the main chart-specific clue for how professional responsibilities may be approached.');
  }
  if (d10) careerParts.push('The D10 (Dashamsha) is available' +
    (d10Asc ? ' with a ' + d10Asc + ' divisional Ascendant' : '') +
    '. It is used here as a secondary career lens, not as a standalone guarantee of job title or promotion.');
  else careerParts.push('A D10 career division was not supplied; the career interpretation therefore relies on D1 house and lord evidence.');

  const moneyParts = [
    houseSentence(chart, 2),
    houseSentence(chart, 11),
    houseSentence(chart, 12)
  ];
  const moneyLords = [second?.lord, eleventh?.lord].filter(Boolean);
  if (moneyLords.length) moneyParts.push('The resource and gains axis is ruled by ' +
    [...new Set(moneyLords)].join(' and ') + '. Compare the actual lord placements above before drawing conclusions about earning, saving or business capacity.');
  moneyParts.push('This is a symbolic reading of resource themes, not a recommendation to buy, sell, borrow or invest.');

  const relationshipParts = [
    houseSentence(chart, 7),
    houseSentence(chart, 5)
  ];
  const venus = planets.Venus;
  if (venus) relationshipParts.push(placementLine(venus) + ' Venus is a natural relationship significator in this interpretive framework; its house and sign must be read alongside the 7th lord, not in isolation.');
  if (d9) relationshipParts.push('The D9 (Navamsha)' + (d9Asc ? ' has ' + d9Asc + ' rising' : '') +
    ' and is included as a supporting relationship and dharma lens. It does not establish whether or when a person will marry.');
  else relationshipParts.push('D9 Navamsha data was not supplied, so this reading does not claim divisional-chart confirmation.');

  const growthParts = [
    houseSentence(chart, 4),
    houseSentence(chart, 5),
    houseSentence(chart, 9)
  ];
  const mercury = planets.Mercury, jupiter = planets.Jupiter;
  if (mercury) growthParts.push(placementLine(mercury) + ' Mercury adds a learning, analysis and communication lens.');
  if (jupiter) growthParts.push(placementLine(jupiter) + ' Jupiter adds a knowledge, counsel and higher-learning lens.');

  const dasha = dashaLine(chart);
  const current = chart.dasha?.current;
  const dashaLord = current?.maha ? planets[current.maha] : null;
  const wellbeingParts = [houseSentence(chart,1),houseSentence(chart,6),houseSentence(chart,8),houseSentence(chart,12)];
  const saturn=planets.Saturn,moonForWellbeing=planets.Moon,mars=planets.Mars;
  if(saturn)wellbeingParts.push(placementLine(saturn)+' Saturn is read as a symbol for duty, endurance and sustained effort; balance it with realistic recovery time.');
  if(moonForWellbeing)wellbeingParts.push(placementLine(moonForWellbeing)+' The Moon adds a traditional lens on habits, comfort and emotional rhythms.');
  if(mars)wellbeingParts.push(placementLine(mars)+' Mars adds a traditional lens on effort, pace and how energy is directed.');
  wellbeingParts.push('This section is a symbolic discussion of routines, workload, rest and resilience. It is not a health assessment or a medical diagnosis. Do not use astrology to delay appropriate medical care.');

  const timingParts = [dasha];
  if (dashaLord) timingParts.push('The running Mahadasha lord ' + current.maha + ' is placed in ' + dashaLord.sign +
    (dashaLord.house ? ', house ' + dashaLord.house : '') + '. The period is therefore interpreted through that natal placement and the houses it rules.');
  if (current?.antara && planets[current.antara]) timingParts.push('The Antardasha lord ' + current.antara + ' is in ' +
    planets[current.antara].sign + (planets[current.antara].house ? ', house ' + planets[current.antara].house : '') + '.');
  timingParts.push('Period themes are traditional timing symbolism. They are not a promise that a particular event will occur on a particular date.');

  const keyFacts = [
    lagna ? 'Ascendant: ' + lagna.sign : 'Ascendant: withheld',
    'Moon: ' + chart.moon.sign,
    'Nakshatra: ' + (chart.moon.nakshatra || moon?.nakshatra || 'not supplied'),
    tenth ? '10th house: ' + tenth.sign + ', lord ' + tenth.lord : '10th house: withheld',
    current?.maha ? 'Running Mahadasha: ' + current.maha : 'Running Mahadasha: unavailable'
  ];

  return {
    reportType: 'Personal Vedic chart reading',
    title: 'Your chart, explained in plain language',
    summary: identityParts.slice(0, 3).join(' '),
    keyFacts,
    sections: [
      { id: 'identity', title: 'Personality and life direction', answer: identityParts.join(' '), evidence: [lagna && 'Ascendant ' + lagna.sign, ascLord && placementLine(ascLord), moon && placementLine(moon)].filter(Boolean) },
      { id: 'career', title: 'Career, work and education', answer: careerParts.join('\n\n'), evidence: [houseSentence(chart, 10), houseSentence(chart, 6), houseSentence(chart, 11)] },
      { id: 'money', title: 'Money, wealth and business', answer: moneyParts.join('\n\n'), evidence: [houseSentence(chart, 2), houseSentence(chart, 11), houseSentence(chart, 12)] },
      { id: 'relationships', title: 'Relationships and partnership', answer: relationshipParts.join('\n\n'), evidence: [houseSentence(chart, 7), houseSentence(chart, 5), venus && placementLine(venus)].filter(Boolean) },
      { id: 'growth', title: 'Home, learning and personal growth', answer: growthParts.join('\n\n'), evidence: [houseSentence(chart, 4), houseSentence(chart, 5), houseSentence(chart, 9)] },
      { id: 'wellbeing', title: 'Wellbeing, routines and resilience', answer: wellbeingParts.join('\n\n'), evidence: [houseSentence(chart,1),houseSentence(chart,6),houseSentence(chart,8),houseSentence(chart,12),saturn&&placementLine(saturn),moonForWellbeing&&placementLine(moonForWellbeing)].filter(Boolean) },
      { id: 'timing', title: 'Your current timing period', answer: timingParts.join('\n\n'), evidence: [dasha, dashaLord && placementLine(dashaLord)].filter(Boolean) }
    ],
    method: {
      engine: chart.calculation?.engine || 'Pinned Jyotisha calculation engine',
      zodiac: chart.calculation?.zodiac || 'Sidereal',
      ayanamsa: chart.calculation?.ayanamsa || 'Lahiri (Chitrapaksha)',
      houseSystem: chart.calculation?.houseSystem || 'Whole-sign',
      birthTimeAccuracy: chart.profile?.timeAccuracy || 'not supplied',
      limitations: [
        'This is an evidence-led traditional Jyotisha interpretation, not an empirically validated prediction.',
        'House-based sections are withheld when birth time is unknown.',
        'Planetary positions and Dasha dates are taken from the server-calculated chart; no dates or placements are invented.'
      ]
    }
  };
}

module.exports = { buildPersonalReading, houseSnapshot, houseSentence, dashaLine };
