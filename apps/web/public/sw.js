/* global self, caches, fetch, URL */
const STATIC_CACHE = 'udaan-static-v2';
const LEARNING_CACHE = 'udaan-learning-v1';

const ALLOWLIST_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/icons/icon-maskable.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(ALLOWLIST_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== LEARNING_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // SECURITY: Never cache auth, financial, procurement, referral tokens, public identity tokens, or analytics
  if (
    url.pathname.startsWith('/r/') ||
    url.pathname.startsWith('/identity/') ||
    url.pathname.startsWith('/api/v1/public/') ||
    url.pathname.startsWith('/api/v1/auth/') ||
    url.pathname.startsWith('/api/v1/users') ||
    url.pathname.startsWith('/api/v1/onboarding') ||
    url.pathname.startsWith('/api/v1/budgets') ||
    url.pathname.startsWith('/api/v1/benefits') ||
    url.pathname.startsWith('/api/v1/procurement') ||
    url.pathname.startsWith('/api/v1/purchases') ||
    url.pathname.startsWith('/api/v1/referrals') ||
    url.pathname.startsWith('/api/v1/analytics') ||
    url.pathname.startsWith('/api/v1/reports') ||
    url.pathname.startsWith('/api/v1/fraud')
  ) {
    return; // strict network-only
  }

  // Approved static learning curriculum only (network-first with cache fallback)
  if (url.pathname === '/api/v1/learning/modules') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(LEARNING_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }

  // Navigation fallback to offline.html when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/offline.html')),
    );
    return;
  }

  // Static same-origin assets only
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/icons/') ||
      url.pathname === '/manifest.webmanifest')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        });
      }),
    );
  }
});
