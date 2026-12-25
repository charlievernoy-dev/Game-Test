// Keeps the whole game on the phone. Online: loads the newest version. Offline or slow: uses the saved copy.
const CACHE = 'graveyard-shift-v1';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'js/main.js', 'js/game.js', 'js/ui.js', 'js/art.js', 'js/level.js', 'js/data.js', 'js/audio.js',
  'lib/three.module.min.js', 'lib/three.core.min.js',
  'fonts/pirata-one-latin-400-normal.woff2', 'fonts/barlow-condensed-latin-500-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2'];
const SLOW = 2500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('graveyard-shift-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const fresh = fetch(url.href, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(key);
    if (!saved) return fresh;
    const wait = new Promise(done => setTimeout(done, SLOW, saved));
    return Promise.race([fresh.then(r => r.ok ? r : saved).catch(() => saved), wait]);
  })());
});
