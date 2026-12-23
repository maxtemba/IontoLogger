/**
 * Puts the state on screen: the page, sheets and toasts. Every change makes the
 * whole page again, so nothing on screen can drift from the data.
 */

import {button, iconButton} from './components.js';
import {updatePlans} from './forecast.js';
import {ICONS} from './icons.js';
import {mainView} from './main_view.js';
import {installView, settingsView, setupView} from './settings_view.js';
import {save} from './storage.js';
import {state} from './state.js';
import {canLocate} from './weather.js';

const app = document.getElementById('app');
const sheet = document.getElementById('sheet');
const toastBox = document.getElementById('toast');

const VIEWS = {
  install: installView,
  setup: setupView,
  settings: settingsView,
  main: mainView,
};
const FADE_MS = 200;
const TOAST_MS = 2800;

let shownScreen = '';
let toastTimer = 0;

/** Draws the page. A new screen starts at the top and fades in. */
export function render(fade = true) {
  if (state.view === 'main') updatePlans();
  const {className, html} = VIEWS[state.view]();
  const page = document.createElement('template');
  page.innerHTML = html;
  app.className = className;
  const screen =
    state.view === 'setup' ? `setup-${state.setupStep}` : state.view;
  if (screen === shownScreen) {
    update(app, page.content);
    return;
  }
  app.replaceChildren(page.content);
  if (shownScreen && fade) fadeIn(app);
  shownScreen = screen;
  scrollTo(0, 0);
}

/**
 * Replaces only what differs. So a button under a finger, the focus and an open
 * date picker stay, also when the weather arrives in between.
 */
function update(shown, next) {
  const nodes = [...next.childNodes];
  if (nodes.length !== shown.childNodes.length) {
    shown.replaceChildren(...nodes);
    return;
  }
  nodes.forEach((node, i) => {
    const old = shown.childNodes[i];
    if (old.isEqualNode(node)) return;
    // The same element with the same attributes only differs inside.
    if (old.cloneNode().isEqualNode(node.cloneNode())) update(old, node);
    else old.replaceWith(node);
  });
}

/** Saves the store and draws the page again. */
export function commit() {
  if (!save(state.store)) toast('Could not save. Storage is full or blocked.');
  render();
}

/** Fades in the drawer of a card that just opened. */
export function reveal(key) {
  const drawer = app.querySelector(`[data-card="${key}"] .card-drawer`);
  if (drawer) fadeIn(drawer);
}

function fadeIn(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{opacity: 0}, {opacity: 1}], {
    duration: FADE_MS,
    easing: 'ease-out',
  });
}

/** Shows a short message at the bottom of the screen. */
export function toast(message) {
  toastBox.textContent = message;
  toastBox.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBox.classList.remove('show'), TOAST_MS);
}

/** The page behind a sheet cannot be used until it is closed. */
function openSheet(html) {
  const backdrop = '<div class="sheet-backdrop" data-act="closeSheet"></div>';
  sheet.innerHTML = backdrop + html;
  app.inert = true;
}

/** Closes the sheet. A backup that waited for a yes is dropped. */
export function closeSheet() {
  sheet.innerHTML = '';
  app.inert = false;
  state.pendingBackup = null;
}

/** Asks for the place of the weather. */
export function openLocation() {
  const gps = `${ICONS.pin}Use my location`;
  openSheet(`
    <div class="sheet" role="dialog" aria-modal="true"
      aria-labelledby="sheetTitle">
      <div class="sheet-head">
        <h2 class="page-title" id="sheetTitle">Location</h2>
        ${iconButton('data-act="closeSheet"', 'close', 'Close')}
      </div>
      <form class="city-form">
        <input class="text-input" id="cityInput" placeholder="City"
          autocomplete="off" enterkeyhint="search">
        <button type="submit" class="small-btn">Set</button>
      </form>
      ${canLocate() ? button('btn', 'data-act="useMyLocation"', gps) : ''}
    </div>`);
  document.getElementById('cityInput').focus();
}

export const isLocationOpen = () =>
  document.getElementById('cityInput') !== null;

/** Asks before data is lost. The attributes are those of the red button. */
export function ask(title, text, label, attrs) {
  openSheet(`
    <div class="sheet question" role="alertdialog" aria-modal="true"
      aria-labelledby="sheetTitle" aria-describedby="sheetText">
      <h2 class="page-title" id="sheetTitle">${title}</h2>
      <p class="sheet-text" id="sheetText">${text}</p>
      <div class="btn-row">
        ${button('btn', 'data-act="closeSheet"', 'Cancel')}
        ${button('btn danger', attrs, label)}
      </div>
    </div>`);
}
