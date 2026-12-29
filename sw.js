'use strict';

const CACHE = 'baf2-2.0.1';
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
  // The page itself: the newest there is, or the last one we saw if the network's slow or gone
  event.respondWith(new Promise((resolve, reject) => {
    const saved = () => caches.open(CACHE).then((cache) => cache.match('./'));
    const timer = setTimeout(() => saved().then((had) => { if (had) resolve(had); }), 3500);
    fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      clearTimeout(timer);
      if (res.ok) keep('./', res);
      resolve(res);
    }).catch((err) => {
      clearTimeout(timer);
      saved().then((had) => { if (had) resolve(had); else reject(err); }, reject);
    });
  }));
});
