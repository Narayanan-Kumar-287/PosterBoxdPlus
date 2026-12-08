const CACHE_NAME = 'posterboxd-v1.7.0';

const STATIC_PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './favicon.ico',
  './assets/icons/favicon.svg',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/PosterBoxd-Banner.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_PRECACHE).catch((err) => {
        console.warn('Some static assets failed to precache:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Only handle GET requests
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Signed-in API responses and community images are never stored in the offline cache.
  if (url.origin === self.location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/'))) return;

  // Skip proxy endpoints and live search APIs from caching to prevent stale search results
  if (
    url.hostname.includes('tmdb.org') ||
    url.hostname.includes('themoviedb.org') ||
    url.hostname === 'api.posterboxd.com' ||
    url.hostname === 'posterboxd-tmdb-proxy.jaygatsby.workers.dev' ||
    url.hostname.includes('cors.tyxc.org') ||
    url.hostname.includes('allorigins.win') ||
    url.hostname.includes('codetabs.com') ||
    url.hostname.includes('microlink.io') ||
    url.hostname.includes('jina.ai') ||
    url.hostname.includes('cors.workers.dev')
  ) {
    return;
  }

  // Network-first for HTML navigation, falling back to cached index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html') || caches.match('./'))
    );
    return;
  }

  // The app's own files (scripts, styles, data): network-first, cache only as the offline fallback.
  // Serving them cache-first mixed a freshly loaded page with an old stylesheet or script after
  // every deploy (e.g. new Home markup rendered without its new CSS).
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Stale-while-revalidate for CDN assets (fonts, libraries, images), whose URLs don't change content.
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || fetchPromise;
    })
  );
});
