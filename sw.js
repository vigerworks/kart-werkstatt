// Service Worker: speichert alle Dateien, damit das Spiel offline läuft.
// Bei jeder neuen Version VERSION erhöhen – dann bekommen alle das Update.
const VERSION = 'kart-v10';
const FILES = [
  './',
  './css/fonts.css',
  './css/style.css',
  './fonts/baloo-2-latin-500-normal.woff2',
  './fonts/baloo-2-latin-600-normal.woff2',
  './fonts/baloo-2-latin-700-normal.woff2',
  './fonts/baloo-2-latin-800-normal.woff2',
  './icons/apple-touch-icon.png',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './index.html',
  './js/ai.js',
  './js/builtin.js',
  './js/editor-parts.js',
  './js/editor-track.js',
  './js/features.js',
  './js/game.js',
  './js/items.js',
  './js/main.js',
  './js/models.js',
  './js/parts.js',
  './js/preview.js',
  './js/progress.js',
  './js/pwa.js',
  './js/race.js',
  './js/road.js',
  './js/share.js',
  './js/storage.js',
  './js/terrain.js',
  './js/touch.js',
  './js/track.js',
  './manifest.webmanifest',
  './vendor/three.module.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

// Erst aus dem Speicher, sonst aus dem Netz (und dann merken)
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
    return res;
  })));
});
