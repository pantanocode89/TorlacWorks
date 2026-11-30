// TorlacWorks service worker: the app shell must work offline (on a building site).
// Strategy: network-first with a short timeout, then cache. Cache keys ignore ?v= parameters.
const CACHE = 'torlac-v31-1';
const SHELL = ['./', 'index.html', 'boot.js', 'storage.js', 'logic.js', 'app.js', 'v15.js', 'v16.js', 'v17.js', 'v18.js', 'v20.js', 'v21.js', 'v22.js', 'v24.js', 'v25.js', 'v26.js', 'v27.js', 'v28.js', 'v29.js', 'v30.js', 'v31.js', 'licenca.js', 'profile.js', 'theme.css', 'v20.css', 'v21.css', 'v22.css', 'v24.css', 'v25.css', 'v26.css', 'v27.css', 'v28.css', 'v29.css', 'v30.css', 'v31.css', 'veluks-header.webp', 'veluks-header-print.js', 'intro.js', 'style.css', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'logo.svg', 'logo-print.svg', 'torlac-solutions-logo.svg', 'hero.webp', 'torlacworks-logo.png', 'torlacworks-logo-light.png',
  'fonts/inter-Regular.woff', 'fonts/inter-SemiBold.woff', 'fonts/inter-Bold.woff', 'fonts/inter-ExtraBold.woff'];
const NETWORK_TIMEOUT = 3000;

const keyFor = url => { const u = new URL(url, self.location.href); return u.origin + (u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname); };

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(path => fetch(new Request(path, { cache: 'reload' })).then(r => { if (r.ok) return c.put(keyFor(path), r); }))))
    .then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('torlac-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;          // spoljni zahtevi idu direktno (aplikacija ih više ne koristi)
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const key = keyFor(req.url);
  const cached = await cache.match(key);
  const fromNetwork = fetch(req).then(res => {
    if (res.ok) cache.put(key, res.clone());
    return res;
  });
  if (!cached) return fromNetwork.catch(() => offlineFallback(cache, req));
  const timeout = new Promise(resolve => setTimeout(() => resolve(cached), NETWORK_TIMEOUT));
  return Promise.race([fromNetwork.catch(() => cached), timeout]);
}

async function offlineFallback(cache, req) {
  if (req.mode === 'navigate') { const page = await cache.match(keyFor('index.html')); if (page) return page; }
  return new Response('Nema veze i fajl nije sačuvan.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
