/** Export a backup, load one, and send the data without its places. */

import {DATA_EMAIL} from './config.js';
import {count} from './dates.js';
import {hasEntries} from './entries.js';
import {isMobile} from './platform.js';
import {resetSession, state} from './state.js';
import {anonymousJson, exportJson, parseStore, save} from './storage.js';
import {ask, render, toast} from './ui.js';
import {refreshWeather} from './weather_sync.js';

const jsonFile = (text, name) =>
  new File([text], name, {type: 'application/json'});

const daysIn = (store) => count(Object.keys(store.days).length, 'day');

/** Returns false if the system cannot share the file. */
async function share(file) {
  if (!navigator.canShare?.({files: [file]})) return false;
  try {
    await navigator.share({files: [file]});
    return true;
  } catch (err) {
    // Closing the share sheet is not a failure.
    return err.name === 'AbortError';
  }
}

function download(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Phones share the backup, computers download it. */
export async function exportBackup() {
  const name = `iontologger-${state.today}.json`;
  const file = jsonFile(exportJson(state.store), name);
  if (!(isMobile() && (await share(file)))) download(file);
}

/**
 * Opens a new email with the data. A link cannot attach a file, so on a phone
 * the data is the text of the email. On a computer some mail apps cut a long
 * text, so there it is downloaded as a file to attach.
 */
export function sendData() {
  const data = anonymousJson(state.store);
  let text = `Here is my IontoLogger data.\n\n${data}`;
  if (!isMobile()) {
    const name = `iontologger-data-${state.today}.json`;
    download(jsonFile(data, name));
    text = `Please attach ${name} from your downloads.`;
  }
  const subject = encodeURIComponent('IontoLogger data');
  const body = encodeURIComponent(text);
  location.href = `mailto:${DATA_EMAIL}?subject=${subject}&body=${body}`;
}

/** Asks first if there is data on the device already. */
export async function loadBackup(file) {
  let backup;
  try {
    backup = parseStore(JSON.parse(await file.text()));
  } catch (err) {
    const syntax = err instanceof SyntaxError;
    toast(syntax ? 'This file is not an IontoLogger backup' : err.message);
    return;
  }
  if (!Object.values(state.store.days).some(hasEntries)) {
    useBackup(backup);
    return;
  }
  state.pendingBackup = backup;
  const text =
    `The backup has ${daysIn(backup)}. ` +
    'It replaces everything on this device.';
  ask('Replace your data?', text, 'Replace', 'data-act="replaceData"');
}

export function useBackup(backup) {
  backup.settings.setupDone = true;
  if (!save(backup)) {
    toast('Could not save the backup on this device');
    return;
  }
  state.store = backup;
  state.view = 'main';
  resetSession();
  render();
  toast(`Loaded ${daysIn(backup)} from the backup`);
  refreshWeather();
}
