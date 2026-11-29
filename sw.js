const CACHE = 'torlacworks-shell-v34';
const CORE = [
  './', './index.html', './manifest.json', './style.css?v=33', './app.js?v=31',
  './premium-foundation.js?v=4', './premium-jobs.js?v=1', './premium-business.js?v=2',
  './premium-calculators.js?v=1', './premium-offers.js?v=1', './premium-pwa.js?v=1', './premium-dialogs.js?v=1', './premium-listing.js?v=1', './premium-profile.js?v=1', './premium-home.js?v=1', './premium-drafts.js?v=1', './premium-notifications.js?v=1', './premium-photo-viewer.js?v=1', './premium-finance.js?v=1', './intro.js?v=29',
  './icon-192.png', './icon-512.png', './logo.svg', './logo-print.svg',
  './torlac-solutions-logo.svg', './hero.webp'
];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(key => key.startsWith('torlacworks-shell-') && key !== CACHE).map(key => caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put('./index.html', copy));
      return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => {
    const refreshed = fetch(event.request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
      return response;
    }).catch(() => cached);
    return cached || refreshed;
  }));
});
