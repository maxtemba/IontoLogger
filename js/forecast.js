/** Keeps the forecast of each area up to date. The model is in model.js. */

import {forecast} from './model.js';
import {activeAreas, state} from './state.js';

/** If the forecast fails, the rest of the app still works. */
export function updatePlans() {
  state.plans = {};
  try {
    for (const {id} of activeAreas()) {
      state.plans[id] = forecast(state.store, state.today, id);
    }
  } catch (err) {
    console.error(err);
  }
}

/** The forecast of an area, and whether a treatment is still due today. */
export function planOf(areaId) {
  const plan = state.plans[areaId] ?? {days: [], next: null};
  const entry = state.store.days[state.today]?.areas[areaId];
  const due = plan.next?.date === state.today && !entry?.ionto.done;
  return {...plan, due};
}
