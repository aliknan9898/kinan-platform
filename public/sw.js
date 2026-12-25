// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan service worker: makes the sites installable as apps and keeps the app shell available offline.
   API calls always go to the network; nothing personal is cached. */
const CACHE = 'kinan-v19';
const SHELL = ['/assets/fonts.css', '/assets/plexar-regular.woff', '/assets/plexar-semibold.woff', '/assets/plexar-bold.woff', '/assets/kinan.css', '/assets/shop.css', '/assets/kinan-3d.css', '/assets/experience.css', '/assets/experience.js', '/assets/common.js', '/assets/ui.js', '/assets/core.js', '/assets/logo-main.png', '/assets/icon-192.png',
  ...['set', 'left', 'right', 'logo'].map((part) => `/assets/launch-shop-${part}.webp?v=1`)];
// Shown when a page is opened with no connection. Bilingual because the worker does not know the chosen language.
const OFFLINE = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Offline · Kinan</title>'
  + '<link rel="stylesheet" href="/assets/fonts.css"><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:"IBM Plex Sans Arabic",system-ui,sans-serif;background:#fff;color:#14201b}main{max-width:420px;padding:32px 20px;text-align:center}img{border-radius:12px}h1{font-size:22px;margin:16px 0 6px}p{color:#4b5a53;line-height:1.6;margin:0 0 4px}button{margin-top:18px;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#036747;color:#fff;font:inherit;font-weight:700;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#0d1512;color:#e7efeb}p{color:#a9bab2}}</style>'
  + '<main><img src="/assets/icon-192.png" width="56" height="56" alt=""><h1>You are offline</h1><p>Reconnect to the internet and try again.</p>'
  + '<h1 lang="ar" dir="rtl">لا يوجد اتصال بالإنترنت</h1><p lang="ar" dir="rtl">أعد الاتصال بالإنترنت ثم حاول مرة أخرى.</p>'
  + '<button type="button" onclick="location.reload()">Try again · حاول مجدداً</button></main></html>';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => /^kinan-v\d+$/.test(k) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
function cacheable(r) {
  return r.ok && r.type === 'basic' && r.status === 200 && !r.redirected &&
    !/private|no-store/i.test(r.headers.get('Cache-Control') || '');
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Only public static files are ever stored: never /api, cart, checkout, payment or account responses
  // (those are hash routes of the navigation response, which is network-only below).
  if (u.pathname.startsWith('/assets/') && !/\.(pdf)$/.test(u.pathname)) {
    const network = fetch(e.request);
    e.waitUntil(network.then(async response => {
      if (!cacheable(response)) return;
      const copy = response.clone();
      await (await caches.open(CACHE)).put(e.request, copy);
    }).catch(() => {}));
    e.respondWith(network.catch(async () => {
      const cache = await caches.open(CACHE);
      return await cache.match(e.request) || await cache.match(u.pathname) || Response.error();
    }));
  } else if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html' } })));
  }
});

// Phone notifications (order updates, messages)
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'Kinan', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Kinan', { body: d.body || '', icon: '/assets/icon-192.png', badge: '/assets/icon-192.png', tag: d.tag, data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  let url = new URL('/shop', self.location.origin).href;
  try {
    const target = new URL(e.notification.data?.url || '/shop', self.location.origin);
    if (target.origin === self.location.origin && !target.username && !target.password && target.protocol === self.location.protocol) url = target.href;
  } catch { /* Invalid notification targets open the shop. */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const exact = list.find(c => c.url === url && 'focus' in c);
    if (exact) return exact.focus();
    const page = list.find(c => c.url.split('#')[0] === url.split('#')[0] && 'navigate' in c);
    if (page) return page.navigate(url).then(c => c ? c.focus() : self.clients.openWindow(url), () => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
