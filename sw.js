/* Service worker : garde l'app en cache pour qu'elle marche hors ligne.
   Pour publier une mise à jour, change VERSION (et APP_VERSION dans js/app.js) :
   le téléphone télécharge la nouvelle version, puis l'app propose de l'activer. */
const VERSION = '1.0.1';
const CACHE = 'courses-noel-' + VERSION;
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css', 'js/data.js', 'js/app.js',
  'fonts/figtree.woff2', 'fonts/yeseva-one.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  // cache: 'reload' évite de remettre en cache une vieille copie du navigateur
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('courses-noel-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// L'app envoie ce message quand on touche « Mettre à jour »
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// Cache d'abord, réseau ensuite ; hors ligne, toute navigation retombe sur l'app
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      try { return await fetch(req); }
      catch (err) {
        if (req.mode === 'navigate') return (await cache.match('./')) || Response.error();
        return Response.error();
      }
    })
  );
});
