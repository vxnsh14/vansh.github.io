const CACHE_NAME = 'vansh-shell-v43';
const APP_SHELL = [
  './',
  './index.html',
  './css/style.css?v=20261228-18',
  './js/main.js?v=20261229-10',
  './manifest.webmanifest',
  './assets/zeus.jpg',
  './assets/snowflake.png',
  './assets/cat.gif?v=20261208-3',
  './assets/terminal.webp'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});
