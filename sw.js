'use strict';

const CACHE = 'baf2-2.1.2';
const FILES = ['./', './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('baf2-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const keep = (req, res) => {
  if (!res || res.status !== 200 || res.type !== 'basic') return res;
  const copy = res.clone();
  caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
  return res;
};

self.addEventListener('fetch', (event) => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.searchParams.has('fresh')) return;
  if (req.mode !== 'navigate') {
    event.respondWith(caches.match(req).then((had) => had || fetch(req).then((res) => keep(req, res))));
    return;
  }
  // The page itself: the newest there is, if every bit of it comes in good time. If not, the last one we saw,
  // and the new one's put by for next time.
  event.respondWith(caches.open(CACHE).then((cache) => cache.match('./').then((had) => {
    const page = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' });
    if (!had) return page.then((res) => keep('./', res));
    const newest = page.then((res) => {
      if (!res.ok) return had;
      const kept = cache.put('./', res.clone()).catch(() => {});
      return res.clone().arrayBuffer().then(() => kept).then(() => res);
    }).catch(() => had);
    event.waitUntil(newest);
    return Promise.race([newest, new Promise((go) => { setTimeout(go, 3000, had); })]);
  })));
});
