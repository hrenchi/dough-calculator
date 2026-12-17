// Offline copy of the app. Network first (so an update shows at once), but on a slow
// network the saved copy after 2.5 s – and for the next 10 s at once (the network answer
// still refreshes it for next time),
// and the saved copy when there's no network. Only this app's own files – the app makes
// no other requests.
const CACHE = 'dough-v1.3.1';
const FILES = ['./', './index.html', './styles.css', './manifest.webmanifest', './js/app.js', './js/base.js', './js/dough.js', './js/timers.js',
  './icons/icon.svg', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-512-maskable.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const SLOW_MS = 2500;
let slowUntil = 0; // after one slow answer the rest of the page comes from the copy at once (a page loads in rounds)
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const net = fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); return caches.open(CACHE).then((c) => c.put(req, copy)).then(() => res, () => res); }
    return res;
  });
  e.waitUntil(net.catch(() => {})); // keeps refreshing the copy after a slow answer was given from it
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((saved) => {
    const fallback = () => saved || caches.match('./index.html').then((r) => r || Response.error());
    if (!saved) return net.catch(fallback);
    if (Date.now() < slowUntil) return saved;
    return Promise.race([net.catch(fallback), new Promise((ok) => { setTimeout(() => { slowUntil = Date.now() + 10_000; ok(saved); }, SLOW_MS); })]);
  }));
});
