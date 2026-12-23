/**
 * Keeps a copy of the app on the device, so it also opens without a connection.
 * Opening the app looks for an update first. The copy is only replaced as a
 * whole, so files of two versions never run together.
 */

const CACHE = 'iontologger';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/actions.js',
  'js/backup.js',
  'js/chart.js',
  'js/components.js',
  'js/config.js',
  'js/dates.js',
  'js/entries.js',
  'js/forecast.js',
  'js/icons.js',
  'js/main.js',
  'js/main_view.js',
  'js/model.js',
  'js/platform.js',
  'js/settings_view.js',
  'js/state.js',
  'js/storage.js',
  'js/ui.js',
  'js/weather.js',
  'js/weather_sync.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
/** After this long the app opens with the copy it has. */
const TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(update().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const {request} = event;
  const own = new URL(request.url).origin === self.location.origin;
  if (request.method === 'GET' && own) event.respondWith(answer(request));
});

/** Loads all files again. If one fails, the copy stays as it was. */
async function update(signal) {
  const cache = await caches.open(CACHE);
  // Asks the server whether a file changed, whatever the browser remembers.
  const options = {cache: 'no-cache', signal};
  await cache.addAll(SHELL.map((url) => new Request(url, options)));
}

async function answer(request) {
  if (request.mode === 'navigate') {
    await update(AbortSignal.timeout(TIMEOUT_MS)).catch(() => {});
  }
  const cache = await caches.open(CACHE);
  const file = await cache.match(request, {ignoreSearch: true});
  return file ?? fetch(request);
}
