// Service worker: keeps the game playable offline once it has been opened.
// tools/build.mjs writes the file list and a version into the two placeholders below; a
// new build gets a new cache, and the old one is dropped when it takes over.
// Only same-origin GETs are handled: Firebase and Google sign-in always go to the network.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = `camelot-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('camelot-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // cache first (the build version names the cache), the network fills anything missing
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
