/** Daily weather from Open-Meteo, which needs no key, and places by name. */

import {currentDay, daysBetween} from './dates.js';

const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
/** Names the area around a position. Free for lookups from the browser. */
const AREA = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

const HOURLY = [
  'temperature_2m',
  'relative_humidity_2m',
  'dew_point_2m',
  'apparent_temperature',
].join(',');

/**
 * The forecast API also knows the last 3 months. Within that time every day
 * comes from the same source as today.
 */
const FORECAST_MAX_DAYS_AGO = 85;
/** A day that is not over yet is refreshed every hour. */
const PROVISIONAL_TTL_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 10 * 1000;

const numbers = (list) => (list ?? []).filter((v) => typeof v === 'number');

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

const round = (v, digits = 1) => Math.round(v * 10 ** digits) / 10 ** digits;

async function getJson(url, params) {
  const query = new URLSearchParams(params);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  const response = await fetch(`${url}?${query}`, {signal});
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

/** Browsers only allow the location on HTTPS pages. */
export const canLocate = () =>
  window.isSecureContext && 'geolocation' in navigator;

/** Whether the day is over at the place, plus 2 hours for the last update. */
export function dayIsOver(date, offsetSeconds = 0) {
  const ms = Date.now() + offsetSeconds * 1000 - 2 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10) > date;
}

/** Whether the weather of a day should be fetched again. */
export function needsRefresh(weather) {
  if (weather?.temp_mean_c == null) return true;
  if (weather.is_final) return false;
  return !(Date.now() - Date.parse(weather.fetched_at) < PROVISIONAL_TTL_MS);
}

/** The weather of one local day, or null if no source has it. */
export async function fetchDayWeather(date, place) {
  const sources = [
    ['forecast', FORECAST],
    ['archive', ARCHIVE],
  ];
  const age = daysBetween(date, currentDay());
  if (age > FORECAST_MAX_DAYS_AGO) sources.reverse();
  for (const [api, url] of sources) {
    try {
      const data = await getJson(url, {
        latitude: place.lat,
        longitude: place.lon,
        hourly: HOURLY,
        start_date: date,
        end_date: date,
        timezone: 'auto',
      });
      const temps = numbers(data.hourly?.temperature_2m);
      if (temps.length) return summary(date, place, data, temps, api);
    } catch {
      // Offline or the source is down. The next one may work.
    }
  }
  return null;
}

/** The app uses the averages. The rest is there to look at later. */
function summary(date, place, data, temps, api) {
  const hums = numbers(data.hourly.relative_humidity_2m);
  const dews = numbers(data.hourly.dew_point_2m);
  const feels = numbers(data.hourly.apparent_temperature);
  const offset = Number(data.utc_offset_seconds) || 0;
  return {
    location: place.name,
    lat: place.lat,
    lon: place.lon,
    location_source: place.source,
    timezone: data.timezone ?? null,
    utc_offset_seconds: offset,
    temp_mean_c: round(mean(temps)),
    temp_min_c: round(Math.min(...temps)),
    temp_max_c: round(Math.max(...temps)),
    humidity_mean_pct: hums.length ? Math.round(mean(hums)) : null,
    humidity_max_pct: hums.length ? Math.round(Math.max(...hums)) : null,
    dew_point_mean_c: dews.length ? round(mean(dews)) : null,
    apparent_temp_max_c: feels.length ? round(Math.max(...feels)) : null,
    is_final: api === 'archive' || dayIsOver(date, offset),
    api,
    fetched_at: new Date().toISOString(),
  };
}

/** The first city found, or null. Open-Meteo does not know "Tokyo, Japan". */
export async function searchCity(text) {
  for (const name of new Set([text, text.split(',')[0].trim()])) {
    if (name.length < 2) continue;
    const params = {name, count: 1, language: 'en', format: 'json'};
    const top = (await getJson(GEOCODE, params)).results?.[0];
    if (top) {
      const lat = round(top.latitude, 4);
      const lon = round(top.longitude, 4);
      return {name: top.name, lat, lon, source: 'city'};
    }
  }
  return null;
}

/**
 * The position of the device, rounded to about 1 km, with the name of its area.
 * The name is not asked for again while the device stays at the last place.
 * Fails with "denied" or "unavailable".
 */
export async function currentPosition(last) {
  const {coords} = await new Promise((resolve, reject) => {
    if (!canLocate()) {
      reject(new Error('unavailable'));
      return;
    }
    const fail = (err) => {
      const denied = err.code === err.PERMISSION_DENIED;
      reject(new Error(denied ? 'denied' : 'unavailable'));
    };
    navigator.geolocation.getCurrentPosition(resolve, fail, {
      timeout: 10000,
      maximumAge: 30 * 60 * 1000,
    });
  });
  const lat = round(coords.latitude, 2);
  const lon = round(coords.longitude, 2);
  const known =
    last?.source === 'gps' &&
    last.lat === lat &&
    last.lon === lon &&
    last.name !== 'My location';
  const name = known ? last.name : await areaName(lat, lon);
  return {name, lat, lon, source: 'gps'};
}

async function areaName(lat, lon) {
  const params = {latitude: lat, longitude: lon, localityLanguage: 'en'};
  try {
    const area = await getJson(AREA, params);
    return area.locality || area.city || 'My location';
  } catch {
    return 'My location';
  }
}
