// Makes the site installable and lets the page shell open offline.
// Network first, so a new deploy shows up on the next load; the cache is only a fallback.
const CACHE = 'chitrasanchaya-v3';
const SHELL = ['./', 'index.html', 'style.css?v=3', 'app.js?v=3', 'films.js?v=3', 'films.json', 'img/sanchaya-logo.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // streams and APIs go straight to the network
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }) // by URL: a navigation Request can't take init options; no-cache revalidates past the 10-minute Pages/Cloudflare cache
    .then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request)));
});
