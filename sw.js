// Άλλαξε τον αριθμό σε κάθε deploy για να φύγει η παλιά cache
const CACHE_NAME = 'cityPulse-v2';

// Μόνο τα δικά σου αρχεία (σχετικά με τη θέση του sw.js)
const APP_SHELL = [
  './',
  './index.html',
  './live-sources.js',
  './manifest.json',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Αν λείπει ένα αρχείο, να μη χαλάσει όλο το install
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Firebase / Google APIs / διαφημίσεις: πάντα απευθείας στο δίκτυο
  if (
    url.hostname.endsWith('googleapis.com') ||
    url.hostname.endsWith('firebaseio.com') ||
    url.hostname.endsWith('firebaseapp.com') ||
    url.hostname.includes('google-analytics') ||
    url.hostname.includes('googletagmanager')
  ) return;

  // Σελίδα (άνοιγμα app): network first, offline -> cached index.html
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Δικά σου αρχεία + Firebase SDK (gstatic): network first, αποθήκευση για offline
  const sameOrigin = url.origin === self.location.origin;
  const firebaseSdk = url.hostname === 'www.gstatic.com';
  if (sameOrigin || firebaseSdk) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
  }
  // Όλα τα άλλα (εικόνες Unsplash κ.λπ.) περνάνε κανονικά από τον browser
});
