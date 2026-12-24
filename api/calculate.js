'use strict';

const { computeVedicChart } = require('../src/jyotish-engine');
const { resolveLocalDateTime } = require('../src/timezone');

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
    const timeZone = typeof body.timeZone === 'string' ? body.timeZone.trim() : '';

    if (
      !year || !month || !day ||
      (!timeUnknown && (!Number.isFinite(hour) || !Number.isFinite(minute))) ||
      ![latitude, longitude].every(Number.isFinite) ||
      (!timeZone && !Number.isFinite(utcOffsetMinutes))
    ) {
      return res.status(400).json({
        ok: false,
        error: timeUnknown
          ? 'Birth date and coordinates are required. Supply an IANA time zone or UTC offset.'
          : 'Birth date, time and coordinates are required. Supply an IANA time zone or UTC offset.'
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
      (!timeZone && (utcOffsetMinutes < -840 || utcOffsetMinutes > 840))
    ) {
      return res.status(400).json({ ok: false, error: 'Coordinates or UTC offset are out of range.' });
    }

    let resolvedTime;
    if (timeZone) {
      try {
        resolvedTime = resolveLocalDateTime({
          year, month, day, hour, minute,
          timeZone
        });
      } catch (timeZoneError) {
        return res.status(400).json({ ok: false, error: timeZoneError.message });
      }
    } else {
      resolvedTime = {
        utcInstant: new Date(
          Date.UTC(year, month - 1, day, hour, minute) - utcOffsetMinutes * 60000
        ).toISOString(),
        utcOffsetMinutes,
        timeZone: null
      };
    }

    const chart = computeVedicChart({
      ...body,
      birthDate: body.birthDate,
      birthTime: timeUnknown ? null : body.birthTime,
      timeAccuracy: accuracy,
      latitude,
      longitude,
      utcOffsetMinutes: resolvedTime.utcOffsetMinutes,
      timeZone: resolvedTime.timeZone,
      utcInstant: resolvedTime.utcInstant
    });

    return res.status(200).json({ ok: true, chart });
  } catch (error) {
    console.error('Chart calculation failed', error);
    return res.status(500).json({
      ok: false,
      error: 'Calculation failed. Confirm dependencies and birth details.'
    });
  }
};
