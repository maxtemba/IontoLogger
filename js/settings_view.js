/** Settings, the first setup, and the screen that asks to install the app. */

import {actionRow, button, esc, iconButton, switchRow} from './components.js';
import {MAX_DEVICES, TRACKING, UNITS} from './config.js';
import {ICONS} from './icons.js';
import {isAndroid, isIOS} from './platform.js';
import {settings, state} from './state.js';

export const SETUP_STEPS = [
  {title: 'Which areas do you treat?', body: areaList},
  {title: 'Which device do you use?', body: deviceList},
  {title: 'What do you want to track?', body: trackingList},
];

function areaList() {
  const rows = settings().areas.map(({id, name, on}) =>
    switchRow(on, `data-act="toggleArea" data-area="${id}"`, id, name),
  );
  return `<div class="set-list">${rows.join('')}</div>`;
}

/** One device always stays. */
function deviceList() {
  const {devices} = settings();
  const rows = devices.map(({id, name, unit}) => {
    const units = Object.keys(UNITS).map((u) => {
      const attrs = `data-act="pickUnit" data-device="${id}" data-unit="${u}"`;
      return button(u === unit ? 'on' : '', attrs, u);
    });
    const ask = `data-act="askRemoveDevice" data-device="${id}"`;
    const remove =
      devices.length > 1 ? iconButton(ask, 'close', 'Remove device') : '';
    return `
      <div class="device-row">
        <input class="text-input" id="device-${id}" data-device-name="${id}"
          value="${esc(name)}" maxlength="24" aria-label="Device name">
        <div class="segments" role="group" aria-label="Unit">
          ${units.join('')}
        </div>
        ${remove}
      </div>`;
  });
  let add = '';
  if (devices.length < MAX_DEVICES) {
    add = button('add-btn', 'data-act="addDevice"', '+ Add device');
  }
  return `<div class="set-list">${rows.join('')}</div>${add}`;
}

function trackingList() {
  const {track} = settings();
  const rows = Object.entries(TRACKING).map(([key, title]) =>
    switchRow(
      track[key],
      `data-act="toggleTracking" data-key="${key}"`,
      key,
      title,
    ),
  );
  return `<div class="set-list">${rows.join('')}</div>`;
}

const section = (title, body) => `
  <section class="set-section">
    <h2 class="section-title">${title}</h2>
    ${body}
  </section>`;

export function settingsView() {
  const data = `
    <div class="set-list">
      ${actionRow('exportBackup', 'export', 'Export backup')}
      ${actionRow('loadBackup', 'load', 'Load backup')}
      ${actionRow('sendData', 'mail', 'Send data')}
      ${actionRow('askDeleteData', 'trash', 'Delete all data', 'danger')}
    </div>
    <p class="set-note">Send data opens an email with your days, to improve the
      forecast. Your location and device names are not in it.</p>`;
  return {
    className: 'app narrow',
    html: `
      <header class="header">
        <h1 class="page-title">Settings</h1>
        ${iconButton('data-act="closeSettings"', 'done', 'Done')}
      </header>
      ${section('Areas', areaList())}
      ${section('Devices', deviceList())}
      ${section('Tracking', trackingList())}
      ${section('Data', data)}`,
  };
}

export function setupView() {
  const step = state.setupStep;
  const {title, body} = SETUP_STEPS[step];
  const last = step === SETUP_STEPS.length - 1;
  const bars = SETUP_STEPS.map(
    (_, i) => `<span class="${i <= step ? 'on' : ''}"></span>`,
  );
  const back = button('btn', 'data-act="previousStep"', 'Back');
  const next = last ? 'Start tracking' : 'Next';
  const load = button('link-btn', 'data-act="loadBackup"', 'Load backup');
  return {
    className: 'app narrow',
    html: `
      <div class="progress">${bars.join('')}</div>
      <h1 class="setup-title">${title}</h1>
      ${body()}
      <div class="btn-row">
        ${step > 0 ? back : ''}
        ${button('btn primary', 'data-act="nextStep"', next)}
      </div>
      ${step > 0 ? '' : load}`,
  };
}

export function installView() {
  let steps = [
    'Click the install icon in the address bar, or in Safari choose ' +
      '<b>File › Add to Dock</b>',
    'Open IontoLogger from your apps',
  ];
  if (isIOS()) {
    steps = [
      `Tap ${ICONS.share} <b>Share</b>, often in the browser menu`,
      'Choose <b>Add to Home Screen</b>',
      'Open IontoLogger from your Home Screen',
    ];
  } else if (isAndroid()) {
    steps = [
      'Open the browser menu',
      'Tap <b>Install app</b> or <b>Add to Home screen</b>',
      'Open IontoLogger from your Home Screen',
    ];
  }
  const list = steps.map((text) => `<li>${text}</li>`).join('');
  const install = state.installPrompt
    ? button('btn primary', 'data-act="install"', 'Install')
    : `<ol class="install-steps">${list}</ol>`;
  const browser = 'data-act="continueInBrowser"';
  return {
    className: 'app narrow',
    html: `
      <div class="install">
        <img class="install-icon" src="icons/icon-180.png" alt="">
        <h1 class="setup-title">Add IontoLogger to your Home Screen</h1>
        <p class="lead">Your data is stored on this device. In a browser tab it
          can get lost, so install the app first.</p>
        ${install}
        ${button('link-btn', browser, 'Continue in browser')}
      </div>`,
  };
}
