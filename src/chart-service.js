'use strict';

const { computeVedicChart } = require('./jyotish-engine');
const { resolveLocalDateTime } = require('./timezone');

class ChartInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ChartInputError';
    this.statusCode = 400;
  }
}

function calculateChartFromBirthInput(input, options = {}) {
  const body = input && typeof input === 'object' ? input : {};
  const [year, month, day] = String(body.birthDate || '').split('-').map(Number);
  const accuracy = ['exact', 'approximate', 'unknown'].includes(body.timeAccuracy)
    ? body.timeAccuracy
    : 'exact';
  const timeUnknown = accuracy === 'unknown';
  const timeParts = timeUnknown
    ? [12, 0]
    : String(body.birthTime || '').split(':').map(Number);
  const [hour, minute] = timeParts;
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const utcOffsetMinutes = Number(body.utcOffsetMinutes);
  const timeZone = typeof body.timeZone === 'string' ? body.timeZone.trim() : '';

  if (
    !Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) ||
    year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31 ||
    (!timeUnknown && (!Number.isFinite(hour) || !Number.isFinite(minute))) ||
    ![latitude, longitude].every(Number.isFinite) ||
    (!timeZone && !Number.isFinite(utcOffsetMinutes))
  ) {
    throw new ChartInputError(timeUnknown
      ? 'Birth date and coordinates are required. Supply an IANA time zone or UTC offset.'
      : 'Birth date, time and coordinates are required. Supply an IANA time zone or UTC offset.');
  }

  const dateCheck = new Date(0);
  dateCheck.setUTCHours(0, 0, 0, 0);
  dateCheck.setUTCFullYear(year, month - 1, day);
  if (
    dateCheck.getUTCFullYear() !== year ||
    dateCheck.getUTCMonth() !== month - 1 ||
    dateCheck.getUTCDate() !== day ||
    hour < 0 || hour > 23 || minute < 0 || minute > 59
  ) {
    throw new ChartInputError('Invalid birth date or time.');
  }

  if (
    latitude < -90 || latitude > 90 ||
    longitude < -180 || longitude > 180 ||
    (!timeZone && (utcOffsetMinutes < -840 || utcOffsetMinutes > 840))
  ) {
    throw new ChartInputError('Coordinates or UTC offset are out of range.');
  }

  let resolvedTime;
  if (timeZone) {
    try {
      resolvedTime = resolveLocalDateTime({ year, month, day, hour, minute, timeZone });
    } catch (error) {
      throw new ChartInputError(error.message);
    }
  } else {
    resolvedTime = {
      utcInstant: new Date(
        Date.UTC(0, month - 1, day, hour, minute) -
        utcOffsetMinutes * 60000
      ).toISOString(),
      utcOffsetMinutes,
      timeZone: null
    };
    // Date.UTC treats years 0–99 as 1900–1999; rebuild those rare historical dates.
    if (year < 100) {
      const local = new Date(0);
      local.setUTCHours(hour, minute, 0, 0);
      local.setUTCFullYear(year, month - 1, day);
      resolvedTime.utcInstant = new Date(local.getTime() - utcOffsetMinutes * 60000).toISOString();
    } else {
      resolvedTime.utcInstant = new Date(
        Date.UTC(year, month - 1, day, hour, minute) - utcOffsetMinutes * 60000
      ).toISOString();
    }
  }

  return computeVedicChart({
    ...body,
    birthDate: body.birthDate,
    birthTime: timeUnknown ? null : body.birthTime,
    timeAccuracy: accuracy,
    latitude,
    longitude,
    utcOffsetMinutes: resolvedTime.utcOffsetMinutes,
    timeZone: resolvedTime.timeZone,
    utcInstant: resolvedTime.utcInstant
  }, options);
}

module.exports = { calculateChartFromBirthInput, ChartInputError };
