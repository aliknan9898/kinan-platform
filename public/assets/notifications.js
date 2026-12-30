// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The notification bell of Kinan Shop, Seller Center, Kinan Ship, KINAN Reels and the warehouse (GET /api/notifications).
   It appears once someone is signed in. Admin has its own bell and uses only KinanNotify.enable / state from here. */
'use strict';
(function () {
  const app = document.currentScript?.dataset.app || 'shop';
  // Where the bell goes in each app's header; several pages draw their header again, so it is put back when missing
  const PLACES = { shop: ['#nav-cart', '#acct-cart'], seller: ['.mtop .shopbtn', '.side .foot .shopbtn'], ship: ['#tools'], reels: ['#settings-btn'], warehouse: ['#app > header .acct'], admin: [] }[app] || [];
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15.5 6 9.5"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>';
  const arabic = () => (window.KinanSettings ? window.KinanSettings.language() : window.KinanLang ? window.KinanLang.lang : document.documentElement.lang) === 'ar';
  const L = (en, ar) => (arabic() ? ar : (window.KinanLang || window.KinanPageLang)?.t(en) || en);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = (u) => (/^\/(?![/\\])/.test(u || '') ? u : '');
  let data = null; let dialog = null;

  async function call(path, method = 'GET', body) {
    const headers = { 'Content-Type': 'application/json', ...(app === 'seller' ? { 'X-Kinan-App': 'seller' } : {}) };
    const r = await fetch(path, { method, headers, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'Request failed'), { status: r.status });
    return j;
  }
  function when(t) {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return L('just now', 'الآن');
    const code = arabic() ? 'ar-EG-u-nu-latn' : (window.KinanLang || {}).lang || (window.KinanPageLang || {}).language || 'en';
    const rel = new Intl.RelativeTimeFormat(code, { numeric: 'auto' });
    return m < 60 ? rel.format(-m, 'minute') : m < 1440 ? rel.format(-Math.round(m / 60), 'hour') : new Date(t).toLocaleDateString(code === 'en' ? 'en-GB' : code, { day: 'numeric', month: 'long' });
  }

  // ---------- phone notifications ----------
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const inShopApp = () => Boolean(window.KinanNative && typeof K !== 'undefined' && K.enablePush); // the Kinan Shop app registers the phone itself (K: common.js)
  async function state() {
    if (inShopApp()) return K.pushState();
    if (!supported()) return /iPhone|iPad/.test(navigator.userAgent) ? 'install' : 'unsupported';
    if (Notification.permission !== 'granted') return Notification.permission === 'denied' ? 'denied' : 'off';
    const reg = await navigator.serviceWorker.getRegistration();
    return reg && await reg.pushManager.getSubscription() ? 'on' : 'off';
  }
  async function enable() {
    if (inShopApp()) return K.enablePush('shop');
    if (!supported()) throw new Error(L('On iPhone, add this app to your home screen first, then open it from there.', 'على iPhone، أضف التطبيق إلى الشاشة الرئيسية أولاً ثم افتحه منها.'));
    if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') throw new Error(L('Notifications are blocked. Allow them in your browser settings.', 'الإشعارات محظورة. اسمح بها من إعدادات المتصفح.'));
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    const { key } = await call('/api/push/key');
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)), (c) => c.charCodeAt(0));
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    return call('/api/push/subscribe', 'POST', { ...sub.toJSON(), app });
  }

  // ---------- bell ----------
  function paint() {
    if (!data) { document.querySelectorAll('.kn-bell').forEach((b) => b.remove()); return; }
    for (const place of PLACES) {
      const at = document.querySelector(place); if (!at) continue;
      const host = place === '#tools' ? at : at.parentElement;
      let b = host.querySelector(':scope > .kn-bell');
      if (!b) {
        b = document.createElement('button'); b.type = 'button'; b.className = 'kn-bell'; b.setAttribute('data-no-tr', ''); b.setAttribute('data-plain-buttons', ''); b.onclick = open;
        if (host === at) at.prepend(b); else at.before(b);
      }
      const n = data.unread; const label = `${L('Notifications', 'الإشعارات')}${n ? `: ${n}` : ''}`;
      if (b.dataset.n !== `${n}${label}`) { b.dataset.n = `${n}${label}`; b.setAttribute('aria-label', label); b.innerHTML = ICON + (n ? `<span class="kn-bell__n" aria-hidden="true">${n > 99 ? '99+' : n}</span>` : ''); }
    }
  }
  function list() {
    return data.items.length ? `<ul>${data.items.map((n) => `<li class="${n.is_read ? '' : 'new'}"><a href="${esc(link(n.url) || '#')}" data-id="${esc(n.id)}"${link(n.url) ? '' : ' data-stay'}><b dir="auto">${esc(L(n.title, n.title_ar || n.title))}</b>${L(n.body, n.body_ar || n.body) ? `<p dir="auto">${esc(L(n.body, n.body_ar || n.body))}</p>` : ''}<small>${n.announcement ? `${L('From Kinan', 'من Kinan')} · ` : ''}${esc(when(n.created_at))}</small></a></li>`).join('')}</ul>`
      : `<p class="kn-none">${L('No notifications yet', 'لا توجد إشعارات بعد')}</p>`;
  }
  async function draw() {
    dialog.innerHTML = `<div class="kn-notes__head"><h2 id="kn-notes-title">${L('Notifications', 'الإشعارات')}</h2>${data.unread ? `<button type="button" data-all>${L('Mark all as read', 'تحديد الكل كمقروء')}</button>` : ''}<button type="button" data-close aria-label="${L('Close', 'إغلاق')}">✕</button></div>${list()}<div class="kn-notes__foot" hidden></div>`;
    const s = await state().catch(() => 'unsupported'); const foot = dialog.querySelector('.kn-notes__foot');
    const text = { off: `<button type="button" data-push>${L('Send them to this phone too', 'أرسلها إلى هذا الهاتف أيضاً')}</button>`, denied: L('Blocked in your browser settings. Allow notifications for this site to get them on your phone.', 'محظورة في إعدادات المتصفح. اسمح بإشعارات هذا الموقع لتصلك على هاتفك.'), install: L('To get them on your iPhone, add this app to your home screen first.', 'لتصلك على iPhone، أضف التطبيق إلى الشاشة الرئيسية أولاً.') }[s];
    if (text) { foot.innerHTML = text; foot.hidden = false; }
    if (app === 'shop') await offers().catch(() => {});
  }
  /** Customers stop or allow the weekly offers message here, where it arrives (services/weeklyOffers.js). */
  async function offers() {
    const now = await call('/api/buyer/weekly-offers'); // refused for sellers and staff: no switch
    const box = document.createElement('div'); box.className = 'kn-notes__foot';
    box.innerHTML = `<label style="display:flex;align-items:center;gap:10px;min-height:44px"><input type="checkbox" data-offers style="width:22px;height:22px;flex:none"${now.app ? ' checked' : ''}><span>${L('Weekly offers in the app', 'العروض الأسبوعية في التطبيق')}</span></label><p role="alert" style="margin:0" hidden></p>`;
    dialog.querySelector('[data-offers]')?.closest('.kn-notes__foot').remove(); dialog.append(box);
    const input = box.querySelector('input'); const error = box.querySelector('p');
    input.onchange = async () => {
      input.disabled = true; error.hidden = true;
      try { input.checked = (await call('/api/buyer/weekly-offers', 'PUT', { app: input.checked })).app; } catch (e) { input.checked = !input.checked; error.textContent = e.message; error.hidden = false; }
      input.disabled = false;
    };
  }
  async function open() {
    if (!dialog) {
      dialog = document.createElement('dialog'); dialog.className = 'kn-notes'; dialog.setAttribute('data-no-tr', ''); dialog.setAttribute('aria-labelledby', 'kn-notes-title');
      dialog.addEventListener('click', async (e) => {
        const a = e.target.closest('a[data-id]'); const push = e.target.closest('[data-push]');
        if (e.target === dialog || e.target.closest('[data-close]')) { dialog.close(); return; }
        try {
          if (e.target.closest('[data-all]')) { data = await call('/api/notifications/read', 'POST', { app }); await draw(); paint(); }
          else if (push) { push.disabled = true; await enable(); await draw(); }
          else if (a) {
            const read = call('/api/notifications/read', 'POST', { app, id: a.dataset.id }).then((d) => { data = d; paint(); });
            if (a.hasAttribute('data-stay')) { e.preventDefault(); await read; await draw(); return; }
            read.catch(() => {}); dialog.close();
          }
        } catch (err) { const f = dialog.querySelector('.kn-notes__foot'); f.hidden = false; f.textContent = err.message; }
      });
      document.body.append(dialog);
    }
    dialog.dir = L('ltr', 'rtl');
    await draw(); if (!dialog.open) dialog.showModal();
  }
  async function refresh() {
    if (document.hidden || !PLACES.length) return;
    try { data = await call(`/api/notifications?app=${app}`); } catch (e) { if (e.status === 401 || e.status === 403) data = null; else return; }
    paint();
  }

  window.KinanNotify = { enable, state, refresh };
  if (!PLACES.length) return;
  let queued = false;
  // Headers are drawn again after sign-in and on some pages at every screen: look once per frame, and ask the server
  // when a place appears for the first time (that is the moment someone has signed in)
  new MutationObserver(() => {
    if (queued) return; queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const missing = PLACES.some((p) => { const at = document.querySelector(p); return at && !(p === '#tools' ? at : at.parentElement).querySelector(':scope > .kn-bell'); });
      if (missing && data) paint(); else if (missing && app !== 'shop' && app !== 'reels' && app !== 'ship') refresh();
    });
  }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  refresh();
  setInterval(refresh, 60e3);
  document.addEventListener('visibilitychange', refresh);
})();
