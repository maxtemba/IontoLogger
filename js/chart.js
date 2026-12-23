/**
 * The forecast on the main screen: a small chart per area with the last days,
 * today and the days ahead. Above the line is sweaty, below it is dry.
 */

import {button, classes, esc} from './components.js';
import {DAYS_AHEAD, DAYS_BACK, SWEAT_LABELS, SWEAT_TARGET} from './config.js';
import {addDays, count, formatDate, weekdayLetter} from './dates.js';
import {entryOf, isTreated} from './entries.js';
import {planOf} from './forecast.js';
import {ICONS} from './icons.js';
import {state} from './state.js';

/** The days of the chart, counted from today. */
const DAYS = [];
for (let n = -DAYS_BACK; n <= DAYS_AHEAD; n++) DAYS.push(n);

/** How far one sweatiness is from the next, in percent of the height. */
const STEP = 20;

/** Where a sweatiness is, in percent from the top. */
const topOf = (value) => 50 - (value - SWEAT_TARGET) * STEP;

/** The charts of all areas, and on top of them a button per day. */
export const forecastChart = (areas) => `
  <section class="forecast">
    <h2 class="section-title">Forecast</h2>
    <div class="chart-card">${areas.map(chart).join('')}</div>
    <div class="chart-days">
      ${DAYS.map((n) => dayColumn(n, areas)).join('')}
    </div>
  </section>`;

function chart(area) {
  const days = DAYS.map((n, i) => ({n, x: i + 0.5, value: valueOn(n, area)}));
  const known = days.filter((day) => day.value !== null);
  const logged = known.filter((day) => day.n <= 0);
  const ahead = known.filter((day) => day.n > 0);
  // The forecast goes on from the last day logged.
  if (ahead.length) ahead.unshift(...logged.slice(-1));
  return `
    <div class="chart-row">
      <div class="chart-name">
        ${esc(area.name)}<span class="chart-note">${note(area)}</span>
      </div>
      <svg class="chart-plot" viewBox="0 0 ${DAYS.length} 100"
        preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="50" x2="${DAYS.length}" y2="50"/>
        ${line(ahead, 'ahead')}${line(logged, 'logged')}
      </svg>
    </div>`;
}

function line(days, className) {
  const points = days.map(({x, value}) => `${x},${topOf(value)}`).join(' ');
  return `<polyline class="${className}" points="${points}"/>`;
}

/** The sweatiness logged on day n from today, or the forecast. */
function valueOn(n, area) {
  if (n > 0) return planOf(area.id).days[n - 1] ?? null;
  return entryOf(addDays(state.today, n), area.id)?.sweatiness ?? null;
}

/** What the forecast still needs. Nothing once it is there. */
function note(area) {
  const {days, moreDays, moreTreatments} = planOf(area.id);
  if (moreDays) return `Log ${count(moreDays, 'more day')}`;
  if (moreTreatments) return `Log ${count(moreTreatments, 'more treatment')}`;
  return days.length ? '' : 'No clear effect yet';
}

/** A tap opens the day, anywhere from its letter down to the last area. */
function dayColumn(n, areas) {
  const date = addDays(state.today, n);
  const className = classes(
    'chart-day',
    n === 0 && 'today',
    n > 0 && 'ahead',
    date === state.selected && 'selected',
  );
  const words = areas.map((area) => {
    const value = valueOn(n, area);
    return value === null ? '' : `, ${area.name} ${SWEAT_LABELS[value]}`;
  });
  const label = `aria-label="${formatDate(date)}${esc(words.join(''))}"`;
  const attrs = `data-act="openDay" data-date="${date}" ${label}`;
  const marks = areas.map((area) => dayMarks(n, date, area)).join('');
  return button(
    className,
    n > 0 ? `${attrs} disabled` : attrs,
    `<span class="chart-letter">${weekdayLetter(date)}</span>
    <span class="chart-box">${marks}</span>`,
  );
}

/** A dot for the sweatiness, and a bolt on its free side for a treatment. */
function dayMarks(n, date, area) {
  const value = valueOn(n, area);
  const done = isTreated(date, area.id);
  let html = '';
  if (value !== null) {
    const top = `style="top: ${topOf(value)}%"`;
    html += `<span class="chart-dot sweat-${value}" ${top}></span>`;
  }
  if (done || planOf(area.id).next?.date === date) {
    const dry = value !== null && value < SWEAT_TARGET;
    const className = classes('chart-bolt', done && 'done', dry && 'above');
    html += `<span class="${className}">${ICONS.treatment}</span>`;
  }
  return `<span class="chart-cell" data-area="${area.id}">${html}</span>`;
}
