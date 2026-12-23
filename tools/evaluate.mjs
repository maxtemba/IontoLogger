/**
 * Shows how good the forecasts in a backup were, or in the text of an email
 * from Send data:
 *   node tools/evaluate.mjs iontologger-2026-12-31.json
 *
 * For each area it prints the error of the forecast for the day itself and for
 * each day ahead, next to the simple guess "same as the last day". Then how
 * often suggested treatments were followed, and how many days were perfect
 * before the first forecast and since.
 */

import {readFileSync} from 'node:fs';
import {AREAS, FORECAST_DAYS, SWEAT_TARGET} from '../js/config.js';
import {addDays} from '../js/dates.js';
import {parseStore} from '../js/storage.js';

const text = readFileSync(process.argv[2], 'utf8');
// An email has words around the data.
const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
const {days} = parseStore(JSON.parse(json));

const isHit = (error) => error === 0;

const share = (list, test) =>
  list.length
    ? `${Math.round((100 * list.filter(test).length) / list.length)}%`
    : '-';

function summary(errors) {
  const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
  return `${mean.toFixed(2)}  ${share(errors, isHit).padStart(4)}`;
}

function report({id, name}) {
  const entry = (date) => days[date]?.areas[id];
  const sweat = (date) => entry(date)?.sweatiness ?? null;
  const dates = Object.keys(days).sort();
  const kept = dates.filter((date) => entry(date)?.forecast);
  if (!kept.length) return;

  // Forecasts of older versions of the model say nothing about this one.
  const version = Math.max(...kept.map((date) => entry(date).forecast.model));
  const shown = kept.filter((date) => entry(date).forecast.model === version);
  console.log(`\n${name}: model ${version} on ${shown.length} days`);
  console.log('  ahead  days  error exact  same as last day');
  for (let n = 0; n <= FORECAST_DAYS; n++) {
    const forecast = [];
    const simple = [];
    for (const date of shown) {
      const {sweatiness, ahead} = entry(date).forecast;
      const guess = n === 0 ? sweatiness : ahead?.[n - 1];
      const actual = sweat(addDays(date, n));
      const last = sweat(addDays(date, -1));
      if ([guess ?? null, actual, last].includes(null)) continue;
      forecast.push(Math.abs(guess - actual));
      simple.push(Math.abs(last - actual));
    }
    if (!forecast.length) continue;
    const count = String(forecast.length).padStart(4);
    console.log(
      `  ${n}      ${count}  ${summary(forecast)}   ${summary(simple)}`,
    );
  }

  const suggested = shown.filter(
    (date) =>
      entry(date).ionto.done && entry(date).forecast.treatment?.date === date,
  );
  const followed = suggested.filter((date) => {
    const {ionto, forecast} = entry(date);
    return Object.keys(ionto).every(
      (key) => key === 'done' || ionto[key] === forecast.treatment[key],
    );
  });
  console.log(`  Suggested ${suggested.length}, followed ${followed.length}`);

  const rated = dates.filter((date) => sweat(date) !== null);
  const isPerfect = (date) => sweat(date) === SWEAT_TARGET;
  const before = rated.filter((date) => date < kept[0]);
  const since = rated.filter((date) => date >= kept[0]);
  console.log(
    `  Perfect before ${share(before, isPerfect)}, ` +
      `since ${share(since, isPerfect)}`,
  );
}

AREAS.forEach(report);
