/** What the app knows right now. Only the store is saved. */

import {currentDay} from './dates.js';
import {load} from './storage.js';

export const state = {
  /** Settings and days, see storage.js. */
  store: load(),
  today: currentDay(),
  /** The day on screen. */
  selected: currentDay(),
  /** One of 'install', 'setup', 'main' or 'settings'. */
  view: 'main',
  setupStep: 0,
  /** The forecast of each area, by area id. */
  plans: {},
  /** The newest weather request of each day, by date. */
  weatherJobs: new Map(),
  /** The keys of the open cards, see cardKey in entries.js. */
  openCards: new Set(),
  /** A loaded backup that waits for a yes. */
  pendingBackup: null,
  /** The install prompt of the browser, where there is one. */
  installPrompt: null,
};

/** Forgets what was not saved, for a new store. */
export function resetSession() {
  state.selected = state.today;
  state.setupStep = 0;
  state.openCards.clear();
  state.weatherJobs.clear();
}

export const settings = () => state.store.settings;

export const activeAreas = () => settings().areas.filter((area) => area.on);

export const areaById = (id) => settings().areas.find((area) => area.id === id);

export const deviceById = (id) => settings().devices.find((d) => d.id === id);
