/* Old Gold Calculator — offline cache.
 * Cache-first for the app shell so the calculator keeps working with no network.
 */
const CACHE = 'old-gold-calc-v11';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './calc.js',
  './shop.js',
  './license.js',
  './analytics.js',
  './manifest.json',
  './icon.svg',
  './voucher.html',
  './upi-299.png',
  './upi-2999.png',
  './old-gold-purchase-bill-format.html',
  './old-gold-purchase-declaration-form.html',
  './old-gold-calculation-formula.html',
  './faq.html',
  './gold-wastage-calculator.html',
  './old-gold-purchase-rcm.html',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          // Cache same-origin successful responses for next time.
          if (response.ok && new URL(request.url).origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
