/** Small pieces of HTML that the screens share. */

import {CHECK, ICONS} from './icons.js';

const ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Makes a text safe inside HTML. */
export const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Joins class names and leaves out the empty ones. */
export const classes = (...names) => names.filter(Boolean).join(' ');

export const button = (className, attrs, content) =>
  `<button type="button" class="${className}" ${attrs}>${content}</button>`;

export function iconButton(attrs, icon, label) {
  const named = `${attrs} aria-label="${label}" title="${label}"`;
  return button('icon-btn', named, ICONS[icon]);
}

/** A toggle with a small check box. */
export function chip(on, attrs, text, extraClass = '') {
  const className = classes('chip', extraClass, on && 'on');
  const box = `<span class="box">${CHECK}</span>`;
  return button(className, `${attrs} aria-pressed="${on}"`, box + esc(text));
}

/** Minus, the value with its unit, plus. */
export function stepper(attrs, value, unit, [min, max], suggested) {
  const step = (delta, label, sign, disabled) => {
    const action = `data-act="step" ${attrs} data-delta="${delta}"`;
    const state = `aria-label="${label}"${disabled ? ' disabled' : ''}`;
    return button('step-btn', `${action} ${state}`, sign);
  };
  const shown = `${value}<span class="step-unit">${unit}</span>`;
  return `
    <div class="${classes('stepper', suggested && 'suggested')}">
      ${step(-1, 'Less', '−', value <= min)}
      <span class="step-value">${shown}</span>
      ${step(1, 'More', '+', value >= max)}
    </div>`;
}

const rowContent = (icon, title) =>
  `<span class="set-icon">${ICONS[icon]}</span>
  <span class="set-title">${esc(title)}</span>`;

/** A row of Settings with a switch. The switch attribute is for iPhones. */
export function switchRow(on, attrs, icon, title) {
  return `
    <label class="set-row">
      ${rowContent(icon, title)}
      <input type="checkbox" role="switch" switch class="switch" ${attrs}
        ${on ? 'checked' : ''}>
    </label>`;
}

/** A row of Settings that does something. */
export const actionRow = (act, icon, title, extraClass = '') =>
  button(
    classes('set-row', extraClass),
    `data-act="${act}"`,
    rowContent(icon, title),
  );

/**
 * A card of the main screen. Its header opens the drawer with the values, its
 * check box logs the entry or takes it back. The stage is 'active' once it is
 * logged, 'due' while the forecast suggests it for today, else empty.
 */
export function expandCard(card) {
  const {key, act, area, icon, title, stage, open} = card;
  const header =
    `<span class="card-title">${ICONS[icon]}<span>${title}</span></span>` +
    card.status;
  const toggle = `data-act="toggleCard" aria-expanded="${open}"`;
  const log =
    `data-act="${act}" data-area="${area}" role="checkbox" ` +
    `aria-checked="${stage === 'active'}" aria-label="${title} logged"`;
  return `
    <div class="${classes('card', stage, open && 'open')}" data-card="${key}">
      <div class="card-header">
        ${button('card-main', toggle, header)}
        ${button('card-check', log, `<span class="check-box">${CHECK}</span>`)}
      </div>
      <div class="card-drawer">${card.drawer}</div>
    </div>`;
}
