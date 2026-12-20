/**
 * service-worker.js  (template: becomes dist/sw.js at build time)
 * Makes AirSlide work with no internet after the first visit. The build
 * (see vite.config.js) replaces __BUILD_ID__ and __PRECACHE__ with a hash
 * and the list of every built file: the app, the hand model, the MediaPipe
 * WASM and the pdf.js assets. Nothing is ever fetched from another site.
 *
 * Strategy:
 *  - page (navigation): network first, so a new deploy shows up at once;
 *    offline → the cached page.
 *  - everything else from our own site: cache first, then network.
 */
const BUILD_ID = '__BUILD_ID__';
const PRECACHE = __PRECACHE__;
const CACHE = `airslide-${BUILD_ID}`;

// Install: download every file once. One missing file must not break the
// rest, so each file is cached on its own.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(PRECACHE.map((path) => cache.add(path).catch(() => console.warn('[sw] could not cache', path)))),
    ),
  );
});

// Activate: delete caches from older builds and take control of open pages.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('airslide-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('index.html', { ignoreVary: true })));
    return;
  }
  event.respondWith(caches.match(request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(request)));
});
