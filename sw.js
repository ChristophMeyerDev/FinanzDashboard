// Macht die App offline nutzbar. Speichert nur die App-Dateien, niemals Finanzdaten.
const PREFIX = 'finanz-dashboard-app-', CACHE = PREFIX + '1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'inter.woff2', 'space-grotesk.woff2', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// Löscht nur eigene alte Versionen: andere Apps unter derselben github.io-Adresse teilen sich den Cache-Speicher
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Mit Netz immer die neueste Version, ohne Netz die gespeicherte
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) await cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
