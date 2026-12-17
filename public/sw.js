// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan service worker: makes the sites installable as apps and keeps the app shell available offline.
   API calls always go to the network; nothing personal is cached. */
const CACHE = 'kinan-v8';
const SHELL = ['/assets/kinan.css', '/assets/shop.css', '/assets/common.js', '/assets/ui.js', '/assets/core.js', '/assets/logo-main.png', '/assets/icon-192.png'];
// Shown when a page is opened with no connection. Bilingual because the worker does not know the chosen language.
const OFFLINE = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Offline · Kinan</title>'
  + '<style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#fff;color:#14201b}main{max-width:420px;padding:32px 20px;text-align:center}img{border-radius:12px}h1{font-size:22px;margin:16px 0 6px}p{color:#4b5a53;line-height:1.6;margin:0 0 4px}button{margin-top:18px;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#036747;color:#fff;font:inherit;font-weight:700;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#0d1512;color:#e7efeb}p{color:#a9bab2}}</style>'
  + '<main><img src="/assets/icon-192.png" width="56" height="56" alt=""><h1>You are offline</h1><p>Your cart is saved on this device. Reconnect and try again.</p>'
  + '<h1 lang="ar" dir="rtl">لا يوجد اتصال بالإنترنت</h1><p lang="ar" dir="rtl">سلتك محفوظة على هذا الجهاز. أعد الاتصال وحاول مرة أخرى.</p>'
  + '<button type="button" onclick="location.reload()">Try again · حاول مجدداً</button></main></html>';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Only public static files are ever stored: never /api, cart, checkout, payment or account responses
  // (those are hash routes of the navigation response, which is network-only below).
  if (u.pathname.startsWith('/assets/') && !/\.(pdf)$/.test(u.pathname)) {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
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
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.split('#')[0] === url.split('#')[0] && 'focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
