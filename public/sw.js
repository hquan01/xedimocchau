// Service worker for PWA support, Web Push notifications & resilient mobile asset caching
const CACHE_NAME = 'xedimocchau-static-v2';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/brand-xedimocchau-icon-192.png',
  '/brand-xedimocchau-header.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Network-first fallback to cache for same-origin pages and static assets
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/index.html')))
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'QT Limousine', body: event.data ? event.data.text() : 'Bạn có thông báo mới!' };
  }

  const title = data.title || 'QT Limousine – Thông báo điều hành';
  const body = data.body || data.message || 'Bạn có thông báo vận hành mới!';
  const targetUrl = data.url || (data.data && data.data.url) || '/admin';
  const options = {
    body,
    icon: '/brand-xedimocchau-icon-192.png',
    badge: '/brand-xedimocchau-icon-192.png',
    tag: data.tag || 'qt-limousine-alert',
    renotify: true,
    requireInteraction: Boolean(data.requireInteraction),
    data: {
      url: targetUrl,
      ...(data.metadata || {}),
      ...(data.data || {}),
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = (event.notification.data && event.notification.data.url) || '/admin';
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            return client.navigate(targetUrl).then((c) => (c ? c.focus() : client.focus()));
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
