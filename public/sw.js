/* RocNews service worker: installable app, push alerts, offline page.
 * News pages are personal and paywalled, so they are never cached; only
 * hashed static assets (cache-first) and the offline page are stored. */
const VERSION = 'rocnews-v5';
const STATIC = `${VERSION}-static`;
const OFFLINE_URL = '/offline';
// In local development chunk names are reused across rebuilds: never cache them there.
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!DEV && (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/'))) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()));
  }
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'RocNews', body: event.data ? event.data.text() : '' };
  }
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/notifications';
  // Special days (lib/special-days.js) send their own icon; anything else keeps the RocNews one.
  const icon = typeof data.icon === 'string' && /^\/icons\/days\/[a-z]+\.png$/.test(data.icon) ? data.icon : '/icons/icon-192.png';
  const shown = self.registration.showNotification(data.title || 'RocNews', {
      body: data.body || '',
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      icon,
      badge: '/icons/badge-96.png',
      data: { url, tune: typeof data.tune === 'string' && /^[a-z]+$/.test(data.tune) ? data.tune : null },
      timestamp: data.ts || Date.now(),
    });
  // A notification cannot choose its own sound, so an open RocNews window plays the day's tune.
  const tune = typeof data.tune === 'string'
    ? self.clients.matchAll({ type: 'window' }).then((wins) => wins.find((w) => w.visibilityState === 'visible')?.postMessage({ type: 'rocnews:tune', tune: data.tune }))
    : null;
  event.waitUntil(Promise.all([shown, tune]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin);
  const url = target.href;
  // On a special day the page that opens plays the day's tune (components/pwa/SpecialDayTune.js).
  const tune = event.notification.data?.tune;
  if (tune && !target.searchParams.has('wish')) target.searchParams.set('tune', tune);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const same = wins.find((w) => w.url === url);
      if (same) {
        if (tune) same.postMessage({ type: 'rocnews:tune', tune, tapped: true });
        return same.focus();
      }
      const any = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (any) return any.navigate(target.href).then((w) => w && w.focus());
      return self.clients.openWindow(target.href);
    }),
  );
});
