/**
 * What each control does. A control names its action in data-act. An action
 * changes the state and draws the page with render(), or with commit() if there
 * is something to save.
 */

import {exportBackup, sendData, useBackup} from './backup.js';
import {esc} from './components.js';
import {
  cardKey,
  isRated,
  isTreated,
  logTreatment,
  rate,
  stepTreatment,
  switchDevice,
  toggleAdditive,
  toggleFlag,
  undoTreatment,
} from './entries.js';
import {stayInBrowser} from './platform.js';
import {SETUP_STEPS} from './settings_view.js';
import {
  activeAreas,
  areaById,
  deviceById,
  resetSession,
  settings,
  state,
} from './state.js';
import {clearAll, newDevice} from './storage.js';
import {
  ask,
  closeSheet,
  commit,
  openLocation,
  render,
  reveal,
  toast,
} from './ui.js';
import {ensureWeather, refreshWeather, useMyLocation} from './weather_sync.js';

/** Opens another day. Only today keeps its cards open. */
export function showDay(date) {
  if (date === state.selected) return;
  for (const key of state.openCards) {
    if (!key.startsWith(`${state.today}|`)) state.openCards.delete(key);
  }
  state.selected = date;
  render();
  ensureWeather(date);
}

function openCard(key) {
  if (state.openCards.has(key)) return;
  state.openCards.add(key);
  render();
  reveal(key);
}

/** The switch already moved, so its attribute follows before the redraw. */
function commitSwitch(el) {
  el.defaultChecked = el.checked;
  commit();
}

/** The area of a control, and the day on screen. */
const areaAndDay = (el) => [areaById(el.dataset.area), state.selected];

export const ACTIONS = {
  // First start
  async install() {
    await state.installPrompt?.prompt();
    state.installPrompt = null;
    render();
  },
  continueInBrowser() {
    stayInBrowser();
    state.view = settings().setupDone ? 'main' : 'setup';
    render();
    refreshWeather();
  },
  nextStep() {
    if (state.setupStep === 0 && !activeAreas().length) {
      toast('Pick at least one area');
      return;
    }
    if (state.setupStep < SETUP_STEPS.length - 1) {
      state.setupStep += 1;
      render();
      return;
    }
    settings().setupDone = true;
    state.view = 'main';
    state.selected = state.today;
    commit();
    if (settings().track.weather && !settings().location) openLocation();
    navigator.storage?.persist?.();
  },
  previousStep() {
    state.setupStep -= 1;
    render();
  },

  // Settings
  openSettings() {
    // A step in the history, so a swipe from the edge leaves it.
    if (history.state !== 'settings') history.pushState('settings', '');
    state.view = 'settings';
    render();
  },
  closeSettings: () => history.back(),
  toggleArea(el) {
    const area = areaById(el.dataset.area);
    const last = area.on && activeAreas().length === 1;
    if (state.view === 'settings' && last) {
      el.checked = true;
      toast('Keep at least one area');
      return;
    }
    area.on = el.checked;
    commitSwitch(el);
  },
  pickUnit(el) {
    deviceById(el.dataset.device).unit = el.dataset.unit;
    commit();
  },
  addDevice() {
    const {devices} = settings();
    const name =
      devices.length === 1 ? 'Travel device' : `Device ${devices.length + 1}`;
    devices.push(newDevice(name));
    commit();
  },
  askRemoveDevice(el) {
    const {id, name} = deviceById(el.dataset.device);
    const text = 'Treatments you logged with it stay in your days.';
    const attrs = `data-act="removeDevice" data-device="${id}"`;
    ask(`Remove ${esc(name)}?`, text, 'Remove', attrs);
  },
  removeDevice(el) {
    closeSheet();
    const {device} = el.dataset;
    settings().devices = settings().devices.filter((d) => d.id !== device);
    commit();
  },
  toggleTracking(el) {
    settings().track[el.dataset.key] = el.checked;
    commitSwitch(el);
  },
  exportBackup,
  loadBackup: () => document.getElementById('fileInput').click(),
  replaceData() {
    const backup = state.pendingBackup;
    closeSheet();
    useBackup(backup);
  },
  sendData,
  askDeleteData() {
    const text =
      'All days and settings on this device are deleted. ' +
      'Export a backup first to keep them.';
    ask('Delete all data?', text, 'Delete', 'data-act="deleteData"');
  },
  deleteData() {
    closeSheet();
    state.store = clearAll();
    state.view = 'setup';
    resetSession();
    render();
  },

  // Main screen
  openDay: (el) => showDay(el.dataset.date),
  toggleCard(el) {
    const key = el.closest('[data-card]').dataset.card;
    if (state.openCards.delete(key)) render();
    else openCard(key);
  },
  toggleFlag(el) {
    toggleFlag(state.selected, el.dataset.flag);
    commit();
  },
  treat(el) {
    const [area, date] = areaAndDay(el);
    if (isTreated(date, area.id)) undoTreatment(area, date);
    else logTreatment(area, date);
    commit();
  },
  step(el) {
    const {field, delta} = el.dataset;
    stepTreatment(...areaAndDay(el), field, Number(delta));
    commit();
  },
  pickDevice(el) {
    switchDevice(...areaAndDay(el), el.dataset.device);
    commit();
  },
  toggleAdditive(el) {
    toggleAdditive(...areaAndDay(el));
    commit();
  },
  askSweatiness(el) {
    // Only the person knows how sweaty it was, so the box asks for a value.
    const [area, date] = areaAndDay(el);
    if (!isRated(date, area.id)) {
      openCard(cardKey(date, area.id, 'sweat'));
      return;
    }
    rate(area, date, null);
    commit();
  },
  rate(el) {
    rate(...areaAndDay(el), Number(el.dataset.value));
    commit();
  },

  // Sheets
  openLocation,
  useMyLocation,
  closeSheet,
};
