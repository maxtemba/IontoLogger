/**
 * Keeps the weather of the days up to date. It runs in the background and draws
 * the main screen again when new weather arrives.
 */

import {dayOf, hasEntries} from './entries.js';
import {settings, state} from './state.js';
import {save} from './storage.js';
import {closeSheet, isLocationOpen, render, toast} from './ui.js';
import {
  currentPosition,
  dayIsOver,
  fetchDayWeather,
  needsRefresh,
  searchCity,
} from './weather.js';

/**
 * Loads the weather of a day if it is missing or old. A day that is already
 * loading is not asked for again, unless there is a new place. Then only the
 * newest answer counts. Resolves to false if there is no weather.
 */
export function ensureWeather(date, {place = null, force = false} = {}) {
  if (!settings().track.weather) return Promise.resolve(false);
  const weather = state.store.days[date]?.weather;
  if (!force && !needsRefresh(weather)) return Promise.resolve(true);
  const jobs = state.weatherJobs;
  if (!place && jobs.has(date)) return jobs.get(date);
  const isNewest = () => jobs.get(date) === job;
  const job = loadWeather(date, place, isNewest).finally(() => {
    if (isNewest()) jobs.delete(date);
  });
  jobs.set(date, job);
  return job;
}

async function loadWeather(date, newPlace, isNewest) {
  const known = state.store.days[date]?.weather;
  let place = newPlace ?? placeOf(known);
  if (!place) {
    place = settings().location;
    if (place?.source === 'gps' && date === state.today) {
      // A phone moves. Without a new position the last one stays.
      place = await currentPosition(place).catch(() => place);
      if (!isNewest()) return true;
      settings().location = place;
    }
  }
  if (!place) return false;
  const weather = await fetchDayWeather(date, place);
  if (!isNewest()) return true;
  if (weather) {
    dayOf(date).weather = weather;
  } else if (newPlace || !known) {
    // Without a connection the day keeps its place, for its weather later.
    const {name, lat, lon, source} = place;
    dayOf(date).weather = {location: name, lat, lon, location_source: source};
  }
  save(state.store);
  if (state.view === 'main' && date === state.selected) render();
  return weather !== null;
}

/** The place a day already has, or null. */
function placeOf(weather) {
  if (!weather?.location) return null;
  const {location: name, lat, lon, location_source: source} = weather;
  return {name, lat, lon, source};
}

/** Past days whose weather is missing or was not final yet, 7 per run. */
async function finalizePending() {
  const pending = Object.keys(state.store.days)
    .sort()
    .filter((date) => {
      const day = state.store.days[date];
      if (date >= state.today) return false;
      if (day.weather?.temp_mean_c == null) return hasEntries(day);
      const {is_final: isFinal, utc_offset_seconds: offset} = day.weather;
      return !isFinal && dayIsOver(date, offset);
    });
  for (const date of pending.slice(-7)) {
    await ensureWeather(date, {force: true});
  }
}

/** Loads all weather the main screen still needs. */
export async function refreshWeather() {
  if (state.view !== 'main' || !settings().track.weather) return;
  await ensureWeather(state.today);
  if (state.selected !== state.today) await ensureWeather(state.selected);
  await finalizePending();
}

/** A place set for today also counts for the days after it. */
async function setPlace(place) {
  // Closing the sheet before the place is found cancels it.
  if (!isLocationOpen()) return;
  closeSheet();
  if (state.selected === state.today) {
    settings().location = place;
    save(state.store);
  }
  render();
  const found = await ensureWeather(state.selected, {place, force: true});
  if (!found) toast('Weather is not available right now');
  refreshWeather();
}

export async function findCity(text) {
  if (!text) return;
  try {
    const place = await searchCity(text);
    if (place) setPlace(place);
    else toast(`No place called "${text}"`);
  } catch {
    toast('No connection');
  }
}

export async function useMyLocation() {
  try {
    setPlace(await currentPosition(settings().location));
  } catch (err) {
    const why =
      err.message === 'denied'
        ? 'Location access is off'
        : 'Location not found';
    toast(`${why}. Enter a city instead.`);
  }
}
