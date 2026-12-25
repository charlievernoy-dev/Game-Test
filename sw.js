// Keeps the whole game on the phone. Online: loads the newest version. Offline or slow: uses the saved copy.
const CACHE = 'rooftop-ninja-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const SLOW = 2500;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('rooftop-ninja-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Graveyard Shift lives in a folder inside this one and has its own saved copy. Leave it alone.
  if (url.pathname.startsWith(new URL('graveyard-shift', registration.scope).pathname)) return;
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
