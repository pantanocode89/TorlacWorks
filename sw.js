const CACHE='torlac-vecko-v19';
const CORE=['style.css','intro.js','manifest.json','icon-192.png','icon-512.png','logo.svg','logo-print.svg','torlac-solutions-logo.svg','hero.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin===location.origin&&['/','/index.html','/app.js'].includes(u.pathname)){e.respondWith(fetch(e.request));return}e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('torlac-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
