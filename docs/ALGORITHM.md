# Calculation model and validation

## Engine
The application adapter uses `@prisri/jyotish@1.1.15` with `astronomy-engine`. The upstream project is ISC-licensed. Shresth Astro uses only core chart calculation outputs and rule indicators; it does not use the package's life-event prediction scores as measured probabilities.

## Default conventions
- Sidereal zodiac, Lahiri/Chitrapaksha ayanamsa.
- Mean Rahu/Ketu.
- Whole-sign houses.
- D1 Rāśi and D9 Navāṁśa outputs.
- Vimśottarī Daśā using 365.2425 days per year.
- Birth input is converted from local wall-clock time to UTC with the user-supplied offset in effect at birth.

## Regression fixtures
The upstream engine project publishes three numeric comparison fixtures generated with Swiss Ephemeris 2.10.03 / pyswisseph 2.10.3.2 using Moshier, Lahiri sidereal positions, mean node and whole-sign houses. The fixtures cover:
- 15 May 1998, 09:00 UTC, 25.872° N / 82.685° E.
- 1 January 2000, 12:00 UTC, 28.6139° N / 77.209° E.
- 4 November 2026, 00:00 UTC, 33.8688° S / 151.2093° E.

The application adds regression tests for ayanamsa, Ascendant and seven classical planets plus mean Rahu. The target tolerances are 0.001° for ayanamsa and 0.01° for positions. Tests must pass in CI before deployment. Three fixtures are only a start; add independent cases across more historical dates, high latitudes, sign boundaries, retrograde stations and DST transitions.

## Time handling
The API accepts a UTC offset in minutes. It does not yet resolve an IANA timezone and historical DST rules from birthplace. Users must supply the offset that applied at the date of birth. For unknown birth time, the service uses local noon as a placeholder for sample positions; it withholds Lagna and houses and labels Moon Nakshatra/Daśā provisional.

## Interpretation limits
- Yoga/Doṣa items are rule-library indicators, not final adjudications. Cancellation conditions and tradition-specific rules require qualified practitioner review.
- Do not use third-party career, marriage, wealth, health, fertility or gemstone scores as calibrated predictions.
- The LLM may interpret supplied chart facts, but must not calculate or override placements, degrees, houses or Daśā dates.
- No guaranteed predictions, medical, legal or investment advice.

## Remaining calculation work
- Wider independent reference-chart suite and review against a second source.
- Historical timezone resolution (IANA + date-specific DST).
- More complete Panchanga and sunrise-based observables where the report requires them.
- Practitioner-reviewed definitions, exclusions and cancellation rules for each Yoga/Doṣa.
