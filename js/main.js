/** Starts the app and connects the page to the actions. */

import {ACTIONS, showDay} from './actions.js';
import {loadBackup} from './backup.js';
import {BACK_TO_TODAY_MS} from './config.js';
import {currentDay, isDate} from './dates.js';
import {columnsFor} from './main_view.js';
import {isStandalone, staysInBrowser} from './platform.js';
import {
  activeAreas,
  deviceById,
  resetSession,
  settings,
  state,
} from './state.js';
import {load, save} from './storage.js';
import {closeSheet, render} from './ui.js';
import {findCity, refreshWeather} from './weather_sync.js';

const app = document.getElementById('app');
const sheet = document.getElementById('sheet');
const fileInput = document.getElementById('fileInput');

/** When the app went to the background. */
let hiddenAt = 0;

/** Data in a browser tab can get lost, so the app asks to be installed. */
function firstView() {
  if (!isStandalone() && !staysInBrowser()) return 'install';
  return settings().setupDone ? 'main' : 'setup';
}

/**
 * Returns whether the date changed. An installed app stays open for days, and
 * after a flight to the west the date can also go back.
 */
function rollDate() {
  const now = currentDay();
  const {selected, today} = state;
  if (now === today) return false;
  if (selected === today || selected > now) state.selected = now;
  state.today = now;
  return true;
}

for (const root of [app, sheet]) {
  root.addEventListener('click', (event) => {
    const el = event.target.closest('[data-act]');
    if (el) ACTIONS[el.dataset.act](el);
  });
}

sheet.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.getElementById('cityInput');
  // Closes the keyboard, which would cover a message at the bottom.
  input.blur();
  findCity(input.value.trim());
});

// A device name is saved while it is typed. The page is not drawn again, so the
// field keeps its focus.
app.addEventListener('input', (event) => {
  const id = event.target.dataset.deviceName;
  if (!id) return;
  const device = deviceById(id);
  const number = settings().devices.indexOf(device) + 1;
  device.name = event.target.value.trim() || `Device ${number}`;
  save(state.store);
});

app.addEventListener('change', (event) => {
  const field = event.target;
  const id = field.dataset.deviceName;
  // Shows the default name if the field was left empty.
  if (id) field.value = deviceById(id).name;
  if (!field.classList.contains('date-input')) return;
  if (isDate(field.value) && field.value <= state.today) showDay(field.value);
  else field.value = state.selected;
});

fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (file) loadBackup(file);
});

addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSheet();
});

// Done in Settings, or a swipe from the edge, for which iOS already moved the
// screen.
addEventListener('popstate', (event) => {
  const first = firstView();
  state.view = first === 'main' ? (event.state ?? first) : first;
  closeSheet();
  render(!event.hasUAVisualTransition);
  refreshWeather();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    return;
  }
  rollDate();
  // After a while nothing should land on an old day by accident.
  if (Date.now() - hiddenAt > BACK_TO_TODAY_MS) {
    state.selected = state.today;
    state.openCards.clear();
  }
  if (state.view === 'main') render();
  refreshWeather();
});

// While the app is open, a new day can begin, and weather that could not be
// loaded is asked for again.
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  if (rollDate() && state.view === 'main') render();
  refreshWeather();
}, 60 * 1000);

addEventListener('online', refreshWeather);

// Another window of the app saved a change, or deleted all data.
addEventListener('storage', () => {
  state.store = load();
  if (!settings().setupDone) {
    state.view = firstView();
    resetSession();
  }
  render();
});

addEventListener('resize', () => {
  const shown = app.querySelector('.areas')?.dataset.columns;
  if (shown && Number(shown) !== columnsFor(activeAreas().length)) render();
});

addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  state.installPrompt = event;
  if (state.view === 'install') render();
});

// iOS only shows :active styles when a touch listener exists.
document.addEventListener('touchstart', () => {}, {passive: true});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
if (isStandalone()) navigator.storage?.persist?.();

state.view = firstView();
render();
refreshWeather();
