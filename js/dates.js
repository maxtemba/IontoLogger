/** Dates are YYYY-MM-DD strings in the time zone of the device. */

import {DAY_START_HOUR} from './config.js';

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, '0');

/** Noon is never skipped or doubled when the clock changes. */
const noon = (iso) => new Date(`${iso}T12:00:00`);

function toIso(date) {
  const month = pad(date.getMonth() + 1);
  return `${date.getFullYear()}-${month}-${pad(date.getDate())}`;
}

/** Today, which starts at DAY_START_HOUR. */
export function currentDay() {
  const now = new Date();
  now.setHours(now.getHours() - DAY_START_HOUR);
  return toIso(now);
}

export function addDays(iso, days) {
  const date = noon(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

/** Whether it is a day that exists. */
export function isDate(text) {
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && addDays(text, 0) === text;
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/** For example "19 Dec". */
export function formatDate(iso) {
  const [, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

export const weekdayLetter = (iso) => 'SMTWTFS'[noon(iso).getDay()];

/** For example "1 day" or "6 days". */
export const count = (n, thing) => `${n} ${thing}${n === 1 ? '' : 's'}`;
