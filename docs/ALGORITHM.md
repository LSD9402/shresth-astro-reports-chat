# Calculation model and limits

- Input birth date/time is interpreted as local wall-clock time; UTC offset is minutes east of UTC.
- Astronomy Engine provides tropical geocentric ecliptic longitudes for Sun, Moon and visible planets.
- Sidereal longitudes subtract a linear modern-era Lahiri/Chitrapaksha approximation.
- Rahu uses a formula-based mean lunar node; Ketu is opposite Rahu.
- Rasi signs use twelve equal 30-degree divisions.
- Nakshatra uses 27 equal divisions of 13°20'; each has four Padas.
- Navamsa uses nine equal 3°20' divisions per Rasi and movable/fixed/dual sign starts.
- Houses are whole-sign from the computed sidereal Ascendant.
- Vimshottari Dasha uses the Moon's Nakshatra and its traversed fraction to calculate first Mahadasha balance; year length is 365.25 days.
- Yoga/Dosha outputs are limited indicators only and omit many degree conditions, exceptions and cancellation rules.

Unknown birth time uses local noon only as a neutral planetary placeholder and suppresses Lagna/houses/Yogas. Approximate birth time flags house-based interpretation as provisional.

Not implemented: full Panchanga, sunrise/sunset, Shadbala, Ashtakavarga, Bhava cusps, full divisional charts, complete Yoga/Dosha cancellation, transits, Guna Milan, persistent report storage.

This is a prototype algorithm, not an ephemeris-grade or commercially validated calculator. Compare 30–50 cases with a trusted reference implementation and obtain practitioner review before charging customers.
