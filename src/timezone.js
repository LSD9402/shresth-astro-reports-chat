'use strict';

const MINUTE_MS = 60000;
const HOUR_MS = 60 * MINUTE_MS;

function localPartsAt(instantMs, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(instantMs))
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, Number(part.value)])
  );
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second || 0
  };
}

function offsetMinutesAt(instantMs, timeZone) {
  const local = localPartsAt(instantMs, timeZone);
  const representedAsUtc = Date.UTC(
    local.year, local.month - 1, local.day,
    local.hour, local.minute, local.second
  );
  return Math.round((representedAsUtc - instantMs) / MINUTE_MS);
}

function sameLocalTime(actual, wanted) {
  return actual.year === wanted.year &&
    actual.month === wanted.month &&
    actual.day === wanted.day &&
    actual.hour === wanted.hour &&
    actual.minute === wanted.minute &&
    actual.second === 0;
}

/**
 * Resolve a wall-clock birth time in an IANA timezone.
 * Rejects nonexistent DST times and ambiguous repeated DST times rather
 * than silently assigning an incorrect UTC instant.
 */
function resolveLocalDateTime({ year, month, day, hour, minute, timeZone }) {
  if (typeof timeZone !== 'string' || !timeZone.trim() || timeZone.length > 80) {
    throw new Error('A valid IANA time zone is required.');
  }

  const wanted = { year, month, day, hour, minute, second: 0 };
  const wallClockAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0);

  // Sampling both sides of the date captures offsets on either side of
  // daylight-saving transitions and historical offset changes.
  const offsets = new Set();
  for (let delta = -48 * HOUR_MS; delta <= 48 * HOUR_MS; delta += 6 * HOUR_MS) {
    offsets.add(offsetMinutesAt(wallClockAsUtc + delta, timeZone));
  }

  const matches = [];
  for (const offsetMinutes of offsets) {
    const instantMs = wallClockAsUtc - offsetMinutes * MINUTE_MS;
    if (sameLocalTime(localPartsAt(instantMs, timeZone), wanted)) {
      matches.push({ instantMs, offsetMinutes });
    }
  }

  if (matches.length === 0) {
    throw new Error('This local birth time does not exist in ' + timeZone + ' because the clock changes at that time. Check the recorded time.');
  }
  if (matches.length > 1) {
    throw new Error('This local birth time occurs twice in ' + timeZone + ' because the clock moves back. Enter the exact UTC offset at birth instead.');
  }

  return {
    utcInstant: new Date(matches[0].instantMs).toISOString(),
    utcOffsetMinutes: matches[0].offsetMinutes,
    timeZone
  };
}

module.exports = { resolveLocalDateTime, offsetMinutesAt };
