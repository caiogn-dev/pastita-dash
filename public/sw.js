/**
 * Cardapidex — Service Worker
 *
 * Responsibilities:
 * 1. Cache for offline resilience: cache-first só no build com hash (/assets/), rede primeiro no resto
 * 2. Handle Web Push notifications from the server
 * 3. Handle notification click — focus existing tab or open new one
 */

// v4 (22/12): o activate apaga o v3, que guardava o C dourado antigo em
// brand/symbol-256.png e os ícones de antes da marca nova.
const CACHE_NAME = 'cardapidex-dash-v4';

// Assets to pre-cache on install
const PRE_CACHE = ['/'];

// ─── Install ──────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRE_CACHE))
  );
  self.skipWaiting();
});

// ─── Activate ─────────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ─── Fetch — network-first for /api/, cache-first for static assets ───────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and cross-origin requests
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // API calls: network-first, no caching
  if (url.pathname.startsWith('/api/')) return;

  // SPA navigation requests (no file extension = React Router route):
  // serve index.html from cache so the app loads even offline / on hard refresh.
  const isNavigation = request.mode === 'navigate' || !url.pathname.includes('.');
  if (isNavigation) {
    event.respondWith(
      fetch(request).catch(() => caches.match('/'))
    );
    return;
  }

  const guardar = (response) => {
    if (response && response.status === 200 && response.type === 'basic') {
      const toCache = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, toCache));
    }
    return response;
  };

  // Build do Vite (/assets/): o nome leva hash, então o arquivo nunca muda —
  // cache-first é seguro.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then(guardar)));
    return;
  }

  // Resto do public/ (marca, Dex, ícones, manifest): o nome NÃO muda quando o
  // desenho muda. Rede primeiro; o cache só cobre quem está sem internet.
  // Cache-first aqui manteve o C dourado na tela depois da marca nova (22/12).
  event.respondWith(
    fetch(request).then(guardar).catch(() => caches.match(request))
  );
});

// ─── Push ─────────────────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let payload = { title: 'Cardapidex', body: 'Nova notificação', data: {} };

  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: '/brand/cardapidex-logo.png',
    badge: '/brand/symbol-256.png',
    tag: payload.tag || 'cardapidex-notification',
    data: payload.data || {},
    requireInteraction: false,
    vibrate: [200, 100, 200],
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

// ─── Notification click ───────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/';
  const fullUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clients) => {
        // Focus existing tab if open
        for (const client of clients) {
          if (client.url === fullUrl && 'focus' in client) {
            return client.focus();
          }
        }
        // Otherwise open a new tab
        if (self.clients.openWindow) {
          return self.clients.openWindow(fullUrl);
        }
      })
  );
});
