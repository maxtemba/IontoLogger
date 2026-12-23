/**
 * Saves the data on the device and reads backups. Everything that is read is
 * checked, so the rest of the app can trust it.
 *
 * A store holds the settings, the days and the drafts:
 *   days[date] = {flags, areas: {[areaId]: entry}, weather, updated_at}
 *   entry = {ionto: {done, device, unit, value, minutes, additive},
 *            sweatiness, forecast}
 *   drafts[areaId] = {date, device, unit, value, minutes, additive}
 * An ionto is a treatment, and only a done one has values. Values that were
 * changed before that are in the draft. The forecast is what the app expected
 * for the day, to compare it with what was logged.
 */

import {
  AREAS,
  FLAGS,
  FORECAST_DAYS,
  MAX_DEVICES,
  MINUTES,
  SWEAT_MAX,
  SWEAT_MIN,
  TRACKING,
  UNITS,
} from './config.js';
import {isDate} from './dates.js';

/** Never change it, or the app no longer finds the data of a device. */
const KEY = 'iontolog';
/** Before version 3 sweatiness went from 0 to 10. Those files are not read. */
const VERSION = 3;
const WEATHER_MEANS = ['temp_mean_c', 'humidity_mean_pct', 'dew_point_mean_c'];
const WEATHER_NUMBERS = ['lat', 'lon', 'utc_offset_seconds', ...WEATHER_MEANS];

/** A whole number in the range, or null if it is no number. */
export function clampInt(value, min, max) {
  if (value === null || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n)
    ? Math.min(max, Math.max(min, Math.round(n)))
    : null;
}

function emptyStore() {
  return {
    app: 'IontoLogger',
    version: VERSION,
    settings: {
      setupDone: false,
      areas: AREAS.map((area) => ({...area, on: area.id !== 'underarms'})),
      devices: [{id: 'd1', name: 'My device', unit: 'mA'}],
      track: Object.fromEntries(
        Object.keys(TRACKING).map((key) => [key, true]),
      ),
      location: null,
    },
    days: {},
    drafts: {},
  };
}

export function newDevice(name) {
  return {id: `d${Date.now().toString(36)}`, name, unit: 'mA'};
}

/** Data that cannot be read is copied before the app starts empty. */
export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    return raw ? parseStore(JSON.parse(raw)) : emptyStore();
  } catch (err) {
    console.error(err);
    try {
      // Named by its length, so the next start does not make another copy.
      if (raw) localStorage.setItem(`${KEY}.unreadable.${raw.length}`, raw);
    } catch {
      // Storage is full or blocked.
    }
    return emptyStore();
  }
}

/** Returns false if the device did not save it. */
export function save(store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(compact(store)));
    return true;
  } catch {
    return false;
  }
}

/** Removes all the app saved and returns an empty store. */
export function clearAll() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key === KEY || key.startsWith(`${KEY}.`)) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage is blocked, so there is nothing to remove.
  }
  return emptyStore();
}

export function exportJson(store) {
  const data = {...compact(store), exported_at: new Date().toISOString()};
  return JSON.stringify(data, null, 2);
}

/** The data to send, without places, times of day and names of devices. */
export function anonymousJson(store) {
  const data = structuredClone(compact(store));
  delete data.settings.location;
  data.settings.devices.forEach((device, i) => {
    device.name = `Device ${i + 1}`;
  });
  for (const day of Object.values(data.days)) {
    const {weather} = day;
    const means = WEATHER_MEANS.map((key) => [key, weather?.[key] ?? null]);
    day.weather = Object.fromEntries(means);
    delete day.updated_at;
  }
  return JSON.stringify(data);
}

/** Leaves out what holds nothing, so files stay small. */
function compact(store) {
  const days = {};
  for (const date of Object.keys(store.days).sort()) {
    const day = store.days[date];
    const areas = {};
    for (const [id, entry] of Object.entries(day.areas)) {
      const {ionto, sweatiness, forecast} = entry;
      // The forecast stays, also if the entry was taken back.
      if (!ionto.done && sweatiness === null && !forecast) continue;
      areas[id] = ionto.done ? entry : {...entry, ionto: blankTreatment(ionto)};
    }
    const flagged = FLAGS.some((flag) => day.flags[flag]);
    if (Object.keys(areas).length || flagged || day.weather) {
      days[date] = {...day, areas};
    }
  }
  return {...store, days};
}

/** A treatment that is not done. */
export function blankTreatment({device, unit}) {
  return {
    done: false,
    device,
    unit,
    value: null,
    minutes: null,
    additive: false,
  };
}

/** Checks a saved or loaded file. The app shows its errors as they are. */
export function parseStore(raw) {
  if (!raw?.days || typeof raw.days !== 'object') {
    throw new Error('This file is not an IontoLogger backup');
  }
  if (raw.version !== VERSION) {
    throw new Error('This backup uses the old 0 to 10 scale');
  }
  const store = emptyStore();
  mergeSettings(store.settings, raw.settings || {});
  for (const [date, day] of Object.entries(raw.days)) {
    if (isDate(date) && day && typeof day === 'object') {
      store.days[date] = cleanDay(day);
    }
  }
  for (const {id} of AREAS) {
    const draft = cleanPlanned(raw.drafts?.[id]);
    if (draft) store.drafts[id] = draft;
  }
  return store;
}

function mergeSettings(settings, saved) {
  settings.setupDone = saved.setupDone === true;
  const areas = Array.isArray(saved.areas) ? saved.areas : [];
  for (const area of settings.areas) {
    const match = areas.find((a) => a?.id === area.id);
    if (match) area.on = match.on !== false;
  }
  if (!settings.areas.some((area) => area.on)) settings.areas[0].on = true;

  const devices = Array.isArray(saved.devices) ? saved.devices : [];
  // An id ends up in the page, so it may not hold any HTML.
  const valid = devices.filter((d) => /^[\w-]+$/.test(d?.id ?? ''));
  if (valid.length) {
    settings.devices = valid.slice(0, MAX_DEVICES).map((d) => ({
      id: String(d.id),
      name: String(d.name || 'Device').slice(0, 24),
      unit: Object.hasOwn(UNITS, d.unit) ? d.unit : 'mA',
    }));
  }
  for (const key of Object.keys(TRACKING)) {
    if (typeof saved.track?.[key] === 'boolean') {
      settings.track[key] = saved.track[key];
    }
  }
  settings.location = cleanLocation(saved.location);
}

function cleanLocation(loc) {
  if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lon)) {
    return null;
  }
  return {
    name: String(loc.name || 'Location').slice(0, 60),
    lat: loc.lat,
    lon: loc.lon,
    source: loc.source === 'gps' ? 'gps' : 'city',
  };
}

function cleanDay(day) {
  const areas = {};
  for (const [id, entry] of Object.entries(day.areas || {})) {
    const known = AREAS.some((area) => area.id === id);
    if (known && entry && typeof entry === 'object') {
      areas[id] = cleanEntry(entry);
    }
  }
  const {weather} = day;
  // Data that was sent has no place, so a number may be missing.
  const usable =
    typeof weather === 'object' &&
    WEATHER_NUMBERS.every((key) => Number.isFinite(weather?.[key] ?? 0));
  const clean = {
    flags: Object.fromEntries(FLAGS.map((f) => [f, day.flags?.[f] === true])),
    areas,
    weather: usable ? weather : null,
  };
  if (typeof day.updated_at === 'string') clean.updated_at = day.updated_at;
  return clean;
}

function cleanEntry(entry) {
  const raw = entry.ionto && typeof entry.ionto === 'object' ? entry.ionto : {};
  const ionto = cleanTreatment(raw);
  const done = raw.done === true && hasValues(ionto);
  const clean = {
    ionto: done ? {done: true, ...ionto} : blankTreatment(ionto),
    sweatiness: clampInt(entry.sweatiness, SWEAT_MIN, SWEAT_MAX),
  };
  if (entry.forecast && typeof entry.forecast === 'object') {
    clean.forecast = cleanForecast(entry.forecast);
  }
  return clean;
}

function cleanTreatment(t) {
  const unit = Object.hasOwn(UNITS, t.unit) ? t.unit : 'mA';
  return {
    device: typeof t.device === 'string' ? t.device : 'd1',
    unit,
    value: clampInt(t.value, UNITS[unit].min, UNITS[unit].max),
    minutes: clampInt(t.minutes, MINUTES.min, MINUTES.max),
    additive: t.additive === true,
  };
}

const hasValues = (t) => t.value !== null && t.minutes !== null;

/** A draft or a suggestion, or null if it is not complete. */
function cleanPlanned(t) {
  if (!isDate(t?.date)) return null;
  const values = cleanTreatment(t);
  return hasValues(values) ? {date: t.date, ...values} : null;
}

/** The sweatiness expected that day, the days after it, and the suggestion. */
function cleanForecast(f) {
  const out = {model: clampInt(f.model, 1, 999) ?? 1};
  const now = clampInt(f.sweatiness, SWEAT_MIN, SWEAT_MAX);
  if (now !== null) out.sweatiness = now;
  const ahead = Array.isArray(f.ahead) ? f.ahead : [];
  const days = ahead.map((v) => clampInt(v, SWEAT_MIN, SWEAT_MAX));
  if (days.length === FORECAST_DAYS && !days.includes(null)) out.ahead = days;
  if (f.treatment !== undefined) out.treatment = cleanPlanned(f.treatment);
  return out;
}
