# Jyotish calculation model and validation

## Engine and conventions

The application adapter uses the pinned `@prisri/jyotish@1.1.15` package and its `astronomy-engine` dependency. The package is used for astronomical positions and chart structures; the application's report layer does not consume the package's life-event probability or prediction scores.

Default calculation choices:
- Sidereal zodiac with Lahiri / Chitrapaksha ayanamsa.
- Mean lunar nodes (Rahu and Ketu).
- Whole-sign houses for the principal D1 Rashi chart.
- Vimshottari Dasha with the library's 365.2425-day year convention.
- Birth date/time is resolved from the local wall-clock value using an IANA time zone when supplied. The resolver applies the offset in force on the birth date and rejects nonexistent or ambiguous daylight-saving wall times. A fixed UTC offset is accepted only as a fallback.

## Chart structures exposed to the application

The adapter normalises the following data rather than discarding it after calculation:
- D1 planetary positions, houses, sign lords, dignity, retrograde/combust flags, Nakshatra and Pada.
- Twenty divisional charts exposed by the pinned library: D1, D2, D3, D4, D5, D6, D7, D8, D9, D10, D11, D12, D16, D20, D24, D27, D30, D40, D45 and D60.
- The traditional Shodashavarga core is distinguished from the supplementary D5, D6, D8 and D11 divisions in the user interface. The application does not treat all divisional schemes as interchangeable.
- Parashari Graha Drishti, when returned by the library.
- Ashtakavarga BAV/SAV bindu totals and house distribution.
- Chalit placements, special Lagnas and Arudha Padas when birth time is available.
- Vimshottari Mahadasha and Antardasha timeline, plus the current Pratyantardasha when the library returns it.

The divisional planet-sign positions are returned separately from the D1 chart. Varga house placement is derived from the corresponding varga Ascendant. D30 and D60 are especially sensitive to birth-time precision and must be treated cautiously when the recorded time is approximate.

## Birth Panchanga

For exact or approximate birth-time inputs, the adapter also requests the pinned Jyotish library's sunrise-anchored Panchanga for the birth civil date using the resolved local UTC offset. The report payload includes Tithi, sunrise Nakshatra and lord/Pada, Yoga, Karana, Vara, Paksha, Masa, Ritu, Ayana, Samvat, sunrise/sunset and the relevant transition boundaries when returned.

This is a separate sunrise-anchored calendar calculation; it must not be conflated with the Moon's Nakshatra at the exact birth instant. The two can differ because they refer to different instants. The UI displays the Panchanga times using the birth place's IANA time zone. Panchanga is withheld when the birth time is unknown, and is labelled provisional when time accuracy is approximate.

## Unknown and approximate birth time

- Unknown birth time uses a local-noon placeholder for time-sensitive sample positions.
- Lagna, house positions, varga Ascendants, Chalit, special Lagnas, Arudha Padas, Ashtakavarga and Yoga/Doṣa checks are withheld when birth time is unknown.
- Moon Nakshatra, Moon Pada and Vimshottari dates remain provisional until the actual birth time is established.
- With approximate birth time, Ascendant-based analysis, divisional Ascendants, Chalit and time-sensitive boundaries are marked provisional.

## Regression fixtures

The repository has 33 numeric comparison fixtures: three original engine-project reference cases plus 30 additional Swiss Ephemeris 2.10.03 / pyswisseph 2.10.3.2 cases generated with Moshier, Lahiri sidereal positions, mean nodes and whole-sign houses. The expanded cases span 1925–2050 and diverse global coordinates.

Current target tolerances are 0.001° for ayanamsa and 0.01° for Ascendant and planetary longitudes. Tests cover the D1 ayanamsa, Ascendant and nine Graha longitudes for all fixtures. This is a bounded regression suite, not a universal accuracy guarantee. Independent varga-boundary references, more retrograde-station cases and practitioner review are still required. Record each reference source, calculation convention, expected output, observed output and tolerance.

## Server-side chart authority

The browser sends the original birth date, time, location, time accuracy and timezone to the API. Chart calculation, report generation and chat use the same server-side chart service. Report/chat endpoints recalculate from birth details for each request and ignore browser-supplied chart JSON, preventing edited client values from becoming report evidence. The model receives the server-computed result and is explicitly prohibited from changing chart facts.

## Report and interpretation controls

- Report generation receives calculated placements, house lordship, supported divisional charts, aspects, Ashtakavarga, rule-library Yoga/Doṣa indicators and the supplied Vimshottari timeline.
- The report prompt must cite chart evidence for chart-specific interpretations and must not recalculate or override placements or dates.
- A report is rejected unless all required analytical headings are present and it passes the minimum-length completeness check. No local canned summary is labelled as an AI report.
- Yoga/Doṣa outputs are rule-library indicators, not final adjudications. Tradition-specific conditions, cancellation rules and practitioner review remain necessary.
- No guaranteed predictions, fear-based language, paid-remedy pressure, or medical, legal or investment advice.

## Remaining validation work

- Independent varga-boundary reference suite, additional retrograde-station cases and practitioner review.
- Practitioner review of all Yoga/Doṣa definitions, cancellations and interpretations.
- Verification of every supported Varga output against an independent reference implementation.
- Add separate golden reference cases for Panchanga boundaries and sunrise transitions. The current unit tests check that the calculated Panchanga fields are present; they do not yet provide a full independent accuracy suite for every Panchanga transition.
