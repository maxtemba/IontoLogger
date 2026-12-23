/**
 * Logs treatments, sweatiness and flags.
 *
 * The card of a treatment that is not done shows its draft, else what is due
 * today, else the values used last time. A draft holds values that were changed
 * before the treatment is logged, or taken back. Each area keeps only its
 * newest one.
 */

import {FLAGS, MINUTES, UNITS} from './config.js';
import {planOf} from './forecast.js';
import {forecast, MODEL_VERSION} from './model.js';
import {blankTreatment, clampInt} from './storage.js';
import {deviceById, settings, state} from './state.js';

/** The key of a card in state.openCards. The card is 'ionto' or 'sweat'. */
export const cardKey = (date, areaId, card) => `${date}|${areaId}|${card}`;

const valuesOf = ({device, unit, value, minutes, additive}) => ({
  device,
  unit,
  value,
  minutes,
  additive,
});

/** The day, created if it is new. */
export function dayOf(date) {
  const flags = Object.fromEntries(FLAGS.map((flag) => [flag, false]));
  state.store.days[date] ??= {flags, areas: {}, weather: null};
  return state.store.days[date];
}

function changedDay(date) {
  const day = dayOf(date);
  day.updated_at = new Date().toISOString();
  return day;
}

/** Whether anything was logged that day. The weather does not count. */
export function hasEntries(day) {
  const entries = Object.values(day.areas);
  return (
    FLAGS.some((flag) => day.flags[flag]) ||
    entries.some((e) => e.ionto.done || e.sweatiness !== null)
  );
}

export const entryOf = (date, areaId) =>
  state.store.days[date]?.areas[areaId] ?? null;

/** The entry to change, created if it is new. */
function writableEntry(date, areaId) {
  const device = settings().devices[0];
  const ionto = blankTreatment({device: device.id, unit: device.unit});
  const {areas} = changedDay(date);
  areas[areaId] ??= {ionto, sweatiness: null};
  return areas[areaId];
}

export const isTreated = (date, areaId) =>
  entryOf(date, areaId)?.ionto.done === true;

export const isRated = (date, areaId) =>
  (entryOf(date, areaId)?.sweatiness ?? null) !== null;

/** Whether the device of a treatment is still there, with the same unit. */
const hasDevice = (t) => deviceById(t.device)?.unit === t.unit;

/** The values used last time, with a picked device or with any. */
function startValues(area, date, picked = null) {
  const last = Object.keys(state.store.days)
    .filter((day) => day < date && isTreated(day, area.id))
    .sort()
    .map((day) => entryOf(day, area.id).ionto)
    .findLast((t) => hasDevice(t) && (!picked || t.device === picked.id));
  const device = picked ?? deviceById(last?.device) ?? settings().devices[0];
  return {
    device: device.id,
    unit: device.unit,
    value: last?.value ?? UNITS[device.unit].start ?? area.value,
    minutes: last?.minutes ?? area.minutes,
    additive: false,
  };
}

function draftOf(area, date) {
  const draft = state.store.drafts[area.id];
  if (draft?.date !== date || !hasDevice(draft)) return null;
  const additive = draft.additive && settings().track.additive;
  return {...valuesOf(draft), additive};
}

function keepDraft(area, date, values) {
  state.store.drafts[area.id] = {date, ...values};
}

/** The treatment the card of the day shows. */
export function shownTreatment(area, date) {
  const entry = entryOf(date, area.id);
  if (entry?.ionto.done) return entry.ionto;
  return (
    draftOf(area, date) ?? suggestionFor(area, date) ?? startValues(area, date)
  );
}

/**
 * The treatment suggested for the day, or null. Once a treatment is done, the
 * suggestion is the one that was kept with it.
 */
export function suggestionFor(area, date) {
  const entry = entryOf(date, area.id);
  if (entry?.ionto.done) {
    const kept = entry.forecast?.treatment;
    return kept?.date === date ? kept : null;
  }
  const plan = planOf(area.id);
  return date === state.today && plan.due ? plan.next : null;
}

/** The lowest and the highest value of 'value' or 'minutes'. */
export function limitsOf(unit, field) {
  const range = field === 'value' ? UNITS[unit] : MINUTES;
  return [range.min, range.max];
}

export function logTreatment(area, date) {
  const values = valuesOf(shownTreatment(area, date));
  const entry = writableEntry(date, area.id);
  // Kept to compare the treatment with. Only today has a suggestion.
  if (date === state.today && planOf(area.id).days.length) {
    const treatment = suggestionFor(area, date);
    entry.forecast ??= {model: MODEL_VERSION};
    entry.forecast.treatment ??= treatment;
  }
  entry.ionto = {done: true, ...values};
}

export function undoTreatment(area, date) {
  const entry = writableEntry(date, area.id);
  keepDraft(area, date, valuesOf(entry.ionto));
  entry.ionto = blankTreatment(entry.ionto);
  if (entry.forecast) delete entry.forecast.treatment;
}

/** Changes a done treatment, or the draft of one that is not done yet. */
function changeTreatment(area, date, change) {
  const values = change(valuesOf(shownTreatment(area, date)));
  if (isTreated(date, area.id)) {
    Object.assign(writableEntry(date, area.id).ionto, values);
  } else {
    keepDraft(area, date, values);
  }
}

export function stepTreatment(area, date, field, delta) {
  changeTreatment(area, date, (t) => {
    const [min, max] = limitsOf(t.unit, field);
    return {...t, [field]: clampInt(t[field] + delta, min, max)};
  });
}

/** A device with another unit starts with the value used with it last time. */
export function switchDevice(area, date, deviceId) {
  const device = deviceById(deviceId);
  changeTreatment(area, date, (t) => {
    const value =
      t.unit === device.unit ? t.value : startValues(area, date, device).value;
    return {...t, device: device.id, unit: device.unit, value};
  });
}

export function toggleAdditive(area, date) {
  changeTreatment(area, date, (t) => ({...t, additive: !t.additive}));
}

/**
 * Logs a sweatiness, null takes it back. The forecast made from the days before
 * stays with it, so the two can be compared.
 */
export function rate(area, date, value) {
  const entry = writableEntry(date, area.id);
  const {now, days} = forecast(state.store, date, area.id);
  if (now !== null && entry.forecast?.sweatiness === undefined) {
    const kept = {model: MODEL_VERSION, sweatiness: now, ahead: days};
    entry.forecast = {...entry.forecast, ...kept};
  }
  entry.sweatiness = value;
}

export function toggleFlag(date, flag) {
  const {flags} = changedDay(date);
  flags[flag] = !flags[flag];
}
