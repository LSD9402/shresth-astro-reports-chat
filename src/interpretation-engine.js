'use strict';

const SIGN_ATTRIBUTES = {
  Mesha: { element: 'Fire', modality: 'Movable', lord: 'Mars' },
  Vrishabha: { element: 'Earth', modality: 'Fixed', lord: 'Venus' },
  Mithuna: { element: 'Air', modality: 'Dual', lord: 'Mercury' },
  Karka: { element: 'Water', modality: 'Movable', lord: 'Moon' },
  Simha: { element: 'Fire', modality: 'Fixed', lord: 'Sun' },
  Kanya: { element: 'Earth', modality: 'Dual', lord: 'Mercury' },
  Tula: { element: 'Air', modality: 'Movable', lord: 'Venus' },
  Vrischika: { element: 'Water', modality: 'Fixed', lord: 'Mars' },
  Dhanu: { element: 'Fire', modality: 'Dual', lord: 'Jupiter' },
  Makara: { element: 'Earth', modality: 'Movable', lord: 'Saturn' },
  Kumbha: { element: 'Air', modality: 'Fixed', lord: 'Saturn' },
  Meena: { element: 'Water', modality: 'Dual', lord: 'Jupiter' }
};

const HOUSE_THEMES = {
  1: 'body, temperament, identity and the approach to life',
  2: 'speech, family resources, accumulated wealth and values',
  3: 'initiative, communication, skills, effort and siblings',
  4: 'home, mother, belonging, education and inner security',
  5: 'learning, discernment, creativity, children and prior merit',
  6: 'service, work routines, debts, disputes and obstacles',
  7: 'partnerships, agreements, clients and public interaction',
  8: 'shared resources, inheritance, vulnerability, research and transformation',
  9: 'principles, higher learning, teachers, fortune and long journeys',
  10: 'work, responsibility, public contribution and reputation',
  11: 'networks, gains, communities and fulfilment of aims',
  12: 'expenditure, retreat, sleep, foreign residence and release'
};

const GRAHA_SIGNIFICATIONS = {
  Sun: ['identity and authority', 'vitality and purpose', 'leadership and responsibility'],
  Moon: ['mind and habitual responses', 'nourishment and care', 'public and social responsiveness'],
  Mars: ['initiative and courage', 'technical action and competition', 'siblings and land-related themes'],
  Mercury: ['reasoning and learning', 'speech and communication', 'trade, analysis and adaptability'],
  Jupiter: ['knowledge and counsel', 'ethics and teachers', 'teaching, growth and children'],
  Venus: ['relationships and agreements', 'aesthetics and creativity', 'comforts and enjoyment'],
  Saturn: ['discipline and responsibility', 'labour, time and structure', 'endurance and boundaries'],
  Rahu: ['amplified worldly ambition', 'unconventional or foreign themes', 'novelty and intensification'],
  Ketu: ['detachment and simplification', 'specialisation and inward inquiry', 'non-attachment and unusual expertise']
};

function buildInterpretationEvidence(chart) {
  const positions = Array.isArray(chart?.positions) ? chart.positions : [];
  const byPlanet = Object.fromEntries(positions.map(item => [item.planet, item]));
  const houses = Array.isArray(chart?.houses) ? chart.houses : [];
  const houseRows = houses.map(house => {
    const lordPlacement = byPlanet[house.lord] || null;
    const aspects = (chart.grahaDrishti?.planets || [])
      .flatMap(item => (item.aspects || [])
        .filter(aspect => Number(aspect.house) === Number(house.number))
        .map(aspect => ({ planet: item.planet, aspectType: aspect.type || null })));
    return {
      house: house.number,
      sign: house.sign,
      signLord: house.lord,
      classicalTheme: HOUSE_THEMES[house.number] || null,
      category: {
        kendra: [1, 4, 7, 10].includes(Number(house.number)),
        trikona: [1, 5, 9].includes(Number(house.number)),
        upachaya: [3, 6, 10, 11].includes(Number(house.number)),
        dusthana: [6, 8, 12].includes(Number(house.number))
      },
      occupants: (house.planets || []).slice(),
      aspects,
      lordPlacement: lordPlacement ? {
        sign: lordPlacement.sign,
        house: lordPlacement.house,
        degree: lordPlacement.degreeFormatted,
        dignity: lordPlacement.dignity || null,
        retrograde: Boolean(lordPlacement.isRetrograde),
        combust: Boolean(lordPlacement.isCombust)
      } : null
    };
  });

  const grahaRows = positions.map(item => ({
    planet: item.planet,
    sign: item.sign,
    signAttributes: SIGN_ATTRIBUTES[item.sign] || null,
    degree: item.degreeFormatted,
    house: item.house,
    houseTheme: item.house ? HOUSE_THEMES[item.house] : null,
    naturalSignifications: GRAHA_SIGNIFICATIONS[item.planet] || [],
    dignity: item.dignity || null,
    retrograde: Boolean(item.isRetrograde),
    combust: Boolean(item.isCombust),
    nakshatra: item.nakshatra || null,
    nakshatraPada: item.pada || null,
    nakshatraLord: item.nakshatraLord || null,
    navamsaSign: item.navamsaSign || null,
    vargaPlacements: Object.values(chart.vargas || {})
      .filter(varga => varga.key !== 'd1' && varga.planets?.[item.planet])
      .map(varga => ({
        chart: varga.key,
        name: varga.name,
        traditionalDomain: varga.traditionalDomain,
        sign: varga.planets[item.planet].sign,
        house: varga.planets[item.planet].house
      }))
  }));

  return {
    interpretationBoundary: 'Traditional symbolic reference labels only. Not a prediction, score, probability or substitute for practitioner judgement.',
    houseClassificationMethod: 'Whole-sign D1 houses; Kendra 1/4/7/10, Trikona 1/5/9, Upachaya 3/6/10/11 and Dusthana 6/8/12.',
    houseLordship: houseRows,
    grahaEvidence: grahaRows,
    aspectEvidence: chart.grahaDrishti || null,
    dashaTimeline: chart.dasha || null,
    birthPanchanga: chart.birthPanchanga || null,
    uncertainty: {
      timeWarnings: chart.timeWarnings || [],
      limitations: chart.limitations || []
    }
  };
}

module.exports = {
  SIGN_ATTRIBUTES,
  HOUSE_THEMES,
  GRAHA_SIGNIFICATIONS,
  buildInterpretationEvidence
};
