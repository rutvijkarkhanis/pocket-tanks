// Offline play for the installed app. Files come from the cache at once and are
// refreshed from the network in the background, so the next launch has any update.
const CACHE = 'high-tide-grudge-4';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'fonts/grandstander.woff2',
  ...['ai', 'art', 'audio', 'game', 'items', 'levels', 'main', 'meta', 'render', 'screens', 'terrain', 'util', 'world'].map((f) => `js/${f}.js`)];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(e.request);
    const fresh = fetch(e.request).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    return hit ? (fresh.catch(() => {}), hit) : fresh;
  }));
});
