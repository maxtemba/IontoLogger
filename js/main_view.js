/** The main screen: the day, two cards per area, and the forecast. */

import {forecastChart} from './chart.js';
import {
  button,
  chip,
  classes,
  esc,
  expandCard,
  iconButton,
  stepper,
} from './components.js';
import {
  FLAGS,
  SWEAT_LABELS,
  SWEAT_MAX,
  SWEAT_MIN,
  SWEAT_TARGET,
  TRACKING,
  UNITS,
} from './config.js';
import {daysBetween, formatDate} from './dates.js';
import {
  cardKey,
  entryOf,
  isTreated,
  limitsOf,
  shownTreatment,
  suggestionFor,
} from './entries.js';
import {planOf} from './forecast.js';
import {ICONS} from './icons.js';
import {activeAreas, settings, state} from './state.js';

/** How many areas fit side by side. */
export function columnsFor(count) {
  const fit = innerWidth >= 1100 ? 3 : innerWidth >= 720 ? 2 : 1;
  return Math.min(count, fit);
}

/** For example "13 mA" or "Level 4". */
const valueText = ({unit, value}) =>
  unit === 'Level' ? `Level ${value}` : `${value} ${UNITS[unit].short}`;

/** For example "13 mA + additive". */
const doseText = (t) => valueText(t) + (t.additive ? ' + additive' : '');

export function mainView() {
  const areas = activeAreas();
  const columns = columnsFor(areas.length);
  const template = Array(columns).fill('1fr').join(' 1px ');
  const grid = `style="grid-template-columns: ${template}"`;
  const divider = '<div class="area-divider" aria-hidden="true"></div>';
  const rows = [];
  for (let i = 0; i < areas.length; i += columns) {
    const cells = areas.slice(i, i + columns).map(areaHtml);
    rows.push(`<div class="area-row" ${grid}>${cells.join(divider)}</div>`);
  }
  return {
    className: columns >= 3 ? 'app wide' : 'app',
    html: `
      ${header()}
      ${dayRow()}
      <section class="areas" data-columns="${columns}">
        ${rows.join(divider)}
      </section>
      ${forecastChart(areas)}`,
  };
}

/** The place, the date and the way to Settings. */
function header() {
  const {selected, today} = state;
  let place = '';
  if (settings().track.weather) {
    const weather = state.store.days[selected]?.weather;
    const name = weather?.location || settings().location?.name;
    const className = classes('location-btn', !name && 'unset');
    const text = `<span>${esc(name || 'Set location')}</span>${ICONS.open}`;
    place = `${button(className, 'data-act="openLocation"', text)}
      <span class="title-dot">·</span>`;
  }
  const date = `${selected === today ? 'Today, ' : ''}${formatDate(selected)}`;
  return `
    <header class="header">
      <h1 class="page-title">
        ${place}
        <label class="date-btn"><span>${date}</span>${ICONS.open}
          <input type="date" class="date-input" value="${selected}"
            max="${today}" aria-label="Open another day">
        </label>
      </h1>
      ${iconButton('data-act="openSettings"', 'sliders', 'Settings')}
    </header>`;
}

/** The weather of the day and its flags. */
function dayRow() {
  const {track} = settings();
  const day = state.store.days[state.selected];
  const chips = [];
  if (track.weather) {
    // Weather is measured, so it looks selected but has no check box.
    const measured = (icon, value, unit) => {
      const text = value == null ? '—' : Math.round(value);
      return `<span class="chip on static">${ICONS[icon]}${text}${unit}</span>`;
    };
    chips.push(
      measured('temperature', day?.weather?.temp_mean_c, '°C'),
      measured('humidity', day?.weather?.humidity_mean_pct, '%'),
    );
  }
  for (const flag of FLAGS.filter((f) => track[f])) {
    const attrs = `data-act="toggleFlag" data-flag="${flag}"`;
    chips.push(chip(day?.flags[flag] === true, attrs, TRACKING[flag]));
  }
  return chips.length ? `<div class="day-row">${chips.join('')}</div>` : '';
}

const areaHtml = (area) => `
  <div class="area" data-area="${area.id}">
    <h2 class="section-title">${esc(area.name)}</h2>
    ${treatmentCard(area)}
    ${sweatinessCard(area)}
  </div>`;

function treatmentCard(area) {
  const {selected, today} = state;
  const done = isTreated(selected, area.id);
  const plan = planOf(area.id);
  const due = selected === today && plan.due;
  const shown = shownTreatment(area, selected);
  const suggestion = suggestionFor(area, selected);
  const key = cardKey(selected, area.id, 'ionto');

  let status = '';
  if (done) {
    const values = `${doseText(shown)} · ${shown.minutes} min`;
    status = `<span class="card-value">${values}</span>`;
  } else if (due) {
    // What the box would log. Only a suggested value is green.
    const dose = doseText(shown);
    const own = dose === doseText(suggestion) ? dose : `<span>${dose}</span>`;
    status = `<span class="card-plan due">Due today · ${own}</span>`;
  } else if (selected === today && plan.days.length) {
    status = `<span class="card-plan">${planNote(plan)}</span>`;
  }

  return expandCard({
    key,
    act: 'treat',
    area: area.id,
    icon: 'treatment',
    title: 'Treatment',
    status,
    stage: done ? 'active' : due ? 'due' : '',
    open: state.openCards.has(key),
    drawer: treatmentDrawer(area, shown, suggestion),
  });
}

/** When the next treatment is due. */
function planNote({next}) {
  if (!next) return 'Not due soon';
  const days = daysBetween(state.today, next.date);
  const when = days === 1 ? 'Tomorrow' : `In about ${days} days`;
  return `${when} · ${valueText(next)}`;
}

/** A suggested value is green, any other has the suggestion next to it. */
function treatmentDrawer(area, shown, suggestion) {
  const sameUnit = suggestion?.unit === shown.unit;
  const isSuggested = (field) =>
    shown[field] === suggestion?.[field] && (field !== 'value' || sameUnit);
  const hint = (field) => {
    if (!suggestion || isSuggested(field)) return '';
    const text = {
      value: sameUnit ? suggestion.value : valueText(suggestion),
      minutes: suggestion.minutes,
      additive: suggestion.additive ? 'with additive' : 'without additive',
    }[field];
    return `<span class="hint">Predicted ${text}</span>`;
  };

  const attrs = `data-area="${area.id}"`;
  const number = (field, label, unit) => {
    const stepAttrs = `${attrs} data-field="${field}"`;
    const limits = limitsOf(shown.unit, field);
    return `
      <div class="field">
        <span class="field-label">${label}${hint(field)}</span>
        ${stepper(stepAttrs, shown[field], unit, limits, isSuggested(field))}
      </div>`;
  };
  const unit = UNITS[shown.unit];
  let html = `
    <div class="field-row">
      ${number('value', unit.label, unit.short)}
      ${number('minutes', 'Duration', 'min')}
    </div>`;

  const {devices, track} = settings();
  if (devices.length > 1) {
    const chips = devices.map((d) => {
      const pick = `data-act="pickDevice" ${attrs} data-device="${d.id}"`;
      return chip(shown.device === d.id, pick, d.name, 'radio');
    });
    html += `
      <div class="drawer-section">
        <span class="field-label">Device</span>
        <div class="chip-row">${chips.join('')}</div>
      </div>`;
  }
  if (track.additive) {
    const toggle = `data-act="toggleAdditive" ${attrs}`;
    const className =
      shown.additive && isSuggested('additive') ? 'suggested' : '';
    const additive = chip(shown.additive, toggle, 'Additive', className);
    html += `
      <div class="drawer-section">
        <div class="chip-row">${additive}${hint('additive')}</div>
      </div>`;
  }
  return html;
}

function sweatinessCard(area) {
  const {selected} = state;
  const entry = entryOf(selected, area.id);
  const value = entry?.sweatiness ?? null;
  const logged = value !== null;
  // Before it is logged, the forecast stays out of sight.
  const guess = logged ? (entry.forecast?.sweatiness ?? null) : null;
  const key = cardKey(selected, area.id, 'sweat');
  const values = Object.keys(SWEAT_LABELS).map(Number);

  const step = (v) => {
    const className = classes(
      `scale-step sweat-${v}`,
      v === SWEAT_TARGET && 'target',
      v === guess && 'predicted',
      v === value && 'selected',
    );
    const attrs = `data-act="rate" data-area="${area.id}" data-value="${v}"`;
    const label = `aria-label="${v} ${SWEAT_LABELS[v]}"`;
    return button(className, `${attrs} ${label}`, '<span class="tick"></span>');
  };
  const number = (v) =>
    `<span class="${v === SWEAT_TARGET ? 'target' : ''}">${v}</span>`;

  // First what the scale means, then what was picked.
  let words = [SWEAT_MIN, SWEAT_TARGET, SWEAT_MAX]
    .map((v) => `<span>${SWEAT_LABELS[v]}</span>`)
    .join('');
  let status = '';
  if (logged) {
    const score = `${value} / ${SWEAT_MAX}`;
    const colored = (className, text) =>
      `<span class="${className} sweat-${value}">${text}</span>`;
    const word = colored('sweat-word', SWEAT_LABELS[value]);
    status = colored('card-value sweat-score', score);
    words = `<span><strong>${score}</strong> · ${word}</span>`;
    if (guess !== null && guess !== value) {
      words += `<span class="hint">Predicted ${guess}</span>`;
    }
  }

  return expandCard({
    key,
    act: 'askSweatiness',
    area: area.id,
    icon: 'drop',
    title: 'Sweatiness',
    status,
    stage: logged ? 'active' : '',
    open: state.openCards.has(key),
    drawer: `
      <div class="scale-words">${words}</div>
      <div class="scale" data-area="${area.id}">
        ${values.map(step).join('')}
      </div>
      <div class="scale-numbers">${values.map(number).join('')}</div>`,
  });
}
