/**
 * The forecast of an area: how sweaty the next 7 days get, and when the next
 * treatment is due.
 *
 * A small linear model learns from the last 150 days:
 *   sweatiness = usual level + effect of the treatments + extra effect of
 *                the additive + dew point + stress + sport + other
 * Every treatment adds its dose to the effect. The dose is value × minutes,
 * where 1 is the usual dose of that device. Bodies differ, so the effect starts
 * after 1 or 4 days and fades by half in 3, 9 or 27 days. All six are tried,
 * and each counts as much as it explains the days.
 *
 * A treatment is due when the forecast turns sweaty on the day it would start
 * to help, with a day of rest after each. Its value keeps the 3 days from then
 * on at the target on average, within the values used before.
 */

import {
  FLAGS,
  FORECAST_DAYS,
  SWEAT_MAX,
  SWEAT_MIN,
  SWEAT_TARGET,
} from './config.js';
import {addDays} from './dates.js';

/** Saved with every forecast. Raise it when the model changes. */
export const MODEL_VERSION = 4;

/** What the first forecast needs. */
const MIN_DAYS = 14;
const MIN_TREATMENTS = 3;
/** Days it learns from, and the age at which a day counts half. */
const WINDOW = 150;
const HALF_WEIGHT_DAYS = 30;
/** Days until an effect starts, and then until half of it is left. */
const EFFECTS = [1, 4].flatMap((delay) =>
  [3, 9, 27].map((halfLife) => ({delay, halfLife})),
);
/** Keeps the effects small while there are only a few days. */
const PENALTY = 2;
/** How much better than none the treatments have to explain the days. */
const MIN_TRUST = 1.5;
/** The coming days get the average dew point of the last 14. */
const DEW_POINT_DAYS = 14;
/** The forecast turns sweaty this far above the target. */
const SWEATY_ABOVE = 0.3;
/** The value of a treatment is chosen for the first days of its effect. */
const VALUE_DAYS = 3;

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

const mean = (xs) => (xs.length ? sum(xs) / xs.length : null);

function median(xs) {
  const sorted = [...xs].sort((a, b) => a - b);
  const half = xs.length / 2;
  return (sorted[Math.ceil(half) - 1] + sorted[Math.floor(half)]) / 2;
}

/** The nearest whole number in the range. */
const whole = (v, min, max) => Math.min(max, Math.max(min, Math.round(v)));

/**
 * Returns
 *   now: the sweatiness expected today, before it was logged
 *   days: the sweatiness of the next 7 days, empty without a forecast
 *   next: the next treatment with its date, or null
 *   moreDays, moreTreatments: what the first forecast still needs
 */
export function forecast(store, today, areaId) {
  const data = collect(store, today, areaId);
  const {t0, sweat, treatments, last} = data;
  const rated = sweat.filter((v) => v !== null).length;
  const treated = treatments.filter(Boolean).length;
  const result = {
    now: null,
    days: [],
    next: null,
    moreDays: Math.max(0, MIN_DAYS - rated),
    moreTreatments: Math.max(last ? 0 : 1, MIN_TREATMENTS - treated),
  };
  if (result.moreDays || result.moreTreatments) return result;

  const morning = learn(data, t0 - 1);
  // A single odd day does not take the forecast away.
  const model = (sweat[t0] !== null && learn(data, t0)) || morning;
  if (morning) {
    result.now = whole(morning.predict(t0, treatments), SWEAT_MIN, SWEAT_MAX);
  }
  return model ? {...result, ...planAhead(data, morning, model)} : result;
}

/**
 * What the model needs to know, one list per input with a value per day. The
 * day t0 is today, the days after it are empty.
 */
function collect(store, today, areaId) {
  const {track, devices} = store.settings;
  const dates = [];
  for (let n = 1 - WINDOW; n <= 2 * FORECAST_DAYS; n++) {
    dates.push(addDays(today, n));
  }
  const days = dates.map((date) => (date > today ? null : store.days[date]));
  const t0 = WINDOW - 1;
  const entries = days.map((day) => day?.areas[areaId]);
  const sweat = entries.map((entry) => entry?.sweatiness ?? null);
  const treatments = entries.map((e) => (e?.ionto.done ? e.ionto : null));
  const used = treatments.filter(Boolean);
  const hasDevice = (t) =>
    devices.some((d) => d.id === t.device && d.unit === t.unit);
  const last = used.findLast(hasDevice) ?? null;

  const keyOf = (t) => `${t.device} ${t.unit}`;
  const doses = {};
  for (const t of used) (doses[keyOf(t)] ??= []).push(t.value * t.minutes);
  const usual = {};
  for (const [key, list] of Object.entries(doses)) usual[key] = median(list);
  const dose = (t) => (t ? (t.value * t.minutes) / usual[keyOf(t)] : 0);
  // The additive counts once it was used as often as a first forecast needs.
  const withAdditive = used.filter((t) => t.additive).length;
  const additive = track.additive && withAdditive >= MIN_TREATMENTS;
  const extra = (t) => (additive && t?.additive ? dose(t) : 0);

  // Of the coming days only the weather is roughly known.
  const dew = days.map((day) => day?.weather?.dew_point_mean_c ?? null);
  const lately = dew.slice(t0 + 1 - DEW_POINT_DAYS, t0 + 1);
  const flags = FLAGS.filter((flag) => track[flag]);
  const conditions = days.map((day, i) => [
    ...(track.weather ? [dew[i]] : []),
    ...flags.map((flag) => Number(day?.flags[flag] === true)),
  ]);
  const expected = [
    ...(track.weather ? [mean(lately.filter((v) => v !== null))] : []),
    ...flags.map(() => null),
  ];
  return {
    dates,
    t0,
    sweat,
    treatments,
    last,
    dose,
    extra,
    conditions,
    expected,
  };
}

/**
 * Learns from the days up to "until". The model predicts the sweatiness of a
 * day from a schedule of treatments, and knows after how many days one helps.
 * It is null if the treatments explain nothing.
 */
function learn(data, until) {
  const {sweat, treatments, dose, extra, conditions, expected} = data;
  const rows = [...sweat.keys()].filter((i) => i <= until && sweat[i] !== null);
  const y = rows.map((i) => sweat[i]);
  const newest = rows.at(-1);
  const weights = rows.map((i) => 0.5 ** ((newest - i) / HALF_WEIGHT_DAYS));

  const fit = ({delay, halfLife}) => {
    const kept = 0.5 ** (1 / halfLife);
    const effects = (schedule, doseOf) => {
      let effect = 0;
      return schedule.map((_, i) => {
        effect = effect * kept + doseOf(schedule[i - delay]);
        return effect;
      });
    };
    const plain = effects(treatments, dose);
    const more = effects(treatments, extra);
    const x = rows.map((i) => [plain[i], more[i], ...conditions[i]]);
    const line = regression(x, y, weights);
    const predict = (i, schedule) =>
      line.predict([
        effects(schedule, dose)[i],
        effects(schedule, extra)[i],
        ...expected,
      ]);
    return {...line, delay, predict};
  };

  // More treatment has to mean less sweat.
  const models = EFFECTS.map(fit).filter((m) => m.slopes[0] < 0);
  const none = regression(
    rows.map((i) => conditions[i]),
    y,
    weights,
  );
  const trust = models.map((m) => (none.error / m.error) ** (sum(weights) / 2));
  // If all days are the same, this is not even a number.
  if (!(sum(trust) > MIN_TRUST * EFFECTS.length)) return null;
  const average = (of) =>
    sum(models.map((m, k) => trust[k] * of(m))) / sum(trust);
  return {
    predict: (i, schedule) => average((m) => m.predict(i, schedule)),
    delay: Math.round(average((m) => m.delay)),
    additiveHelps: average((m) => m.slopes[1]) < 0,
  };
}

/**
 * Weighted ridge regression on standardized inputs. An input can be null, then
 * it counts as the average.
 */
function regression(rows, y, weights) {
  const average = (xs) => {
    const known = [...xs.keys()].filter((i) => xs[i] !== null);
    const total = sum(known.map((i) => weights[i]));
    return sum(known.map((i) => weights[i] * xs[i])) / total || 0;
  };
  const columns = rows[0].map((_, j) => rows.map((row) => row[j]));
  const centers = columns.map(average);
  const spreads = columns.map((xs, j) => {
    const squares = xs.map((x) => (x === null ? null : (x - centers[j]) ** 2));
    return Math.sqrt(average(squares)) || 1;
  });
  const scale = (row) =>
    row.map((x, j) => (x === null ? 0 : (x - centers[j]) / spreads[j]));
  const z = rows.map(scale);
  const base = average(y);
  const slopes = centers.map(() => 0);
  const errors = y.map((v) => v - base);

  // One slope after the other takes what the others leave, until they settle.
  for (let round = 0; round < 10; round++) {
    slopes.forEach((slope, j) => {
      let top = 0;
      let bottom = PENALTY;
      z.forEach((row, i) => {
        top += weights[i] * row[j] * (errors[i] + slope * row[j]);
        bottom += weights[i] * row[j] ** 2;
      });
      slopes[j] = top / bottom;
      z.forEach((row, i) => (errors[i] -= (slopes[j] - slope) * row[j]));
    });
  }
  return {
    slopes,
    error: average(errors.map((e) => e ** 2)),
    predict: (row) => base + sum(scale(row).map((v, j) => slopes[j] * v)),
  };
}

/** Goes through the next 7 days and adds a treatment wherever one is due. */
function planAhead(data, morning, model) {
  const {dates, t0, treatments, last} = data;
  const {device, unit, minutes} = last;
  const additive = last.additive && model.additiveHelps;
  const values = treatments
    .filter((t) => t?.device === device && t.unit === unit)
    .map((t) => t.value);
  const planned = [...treatments];

  const suggest = (i) => {
    // The sweatiness after a treatment with this value on day i. The model is
    // linear, so two values are enough to know them all.
    const level = (value) => {
      const usual = {device, unit, value, minutes, additive};
      const tried = planned.with(i, usual);
      const after = Array.from(
        {length: VALUE_DAYS},
        (_, n) => i + model.delay + n,
      );
      return mean(after.map((day) => model.predict(day, tried)));
    };
    const none = level(0);
    const share = (SWEAT_TARGET - none) / (level(last.value) - none);
    const low = Math.min(...values);
    const value = whole(share * last.value, low, Math.max(...values));
    return {device, unit, value, minutes, additive};
  };
  const isDue = (i) => {
    if (planned[i] || planned[i - 1]) return false;
    // What is due in the morning stays due, whatever is logged.
    const models = i === t0 ? [morning, model] : [model];
    return models.some(
      (m) => m?.predict(i + m.delay, planned) > SWEAT_TARGET + SWEATY_ABOVE,
    );
  };

  let next = null;
  const days = [];
  for (let i = t0; i < t0 + FORECAST_DAYS; i++) {
    if (isDue(i)) {
      planned[i] = suggest(i);
      next ??= {date: dates[i], ...planned[i]};
    }
    days.push(whole(model.predict(i + 1, planned), SWEAT_MIN, SWEAT_MAX));
  }
  return {days, next};
}
