/* Standalone PWA service worker for Koaladoku (scoped to /koaladoku/). */
const CACHE = 'koaladoku-v1.5';
const ASSETS = [
  './',
  './index.html',
  './style.css?v=8',
  './js/engine.js?v=8',
  './js/font.js?v=8',
  './js/sprites.js?v=8',
  './js/audio.js?v=8',
  './js/board.js?v=8',
  './js/main.js?v=8',
  './manifest.webmanifest',
  './icons/icon-192.png?v=1',
  './icons/icon-512.png?v=1',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((m) => m || (e.request.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
