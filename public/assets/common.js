// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Kinan shared helpers for every interface. */
'use strict';
const K = (() => {
  const inApp = !!window.KinanNative;
  if (inApp || (typeof navigator !== 'undefined' && navigator.standalone === true)) document.documentElement?.classList?.add('in-app'); // the app is already installed: no Download button
  const deviceKey = 'kinan.shop.fcm';
  async function payNative(id, cp, order) {
    const charge = order.charge || order;
    const currency = charge.currency.toUpperCase();
    const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
    const result = await window.KinanNative.call('pay', {
      client_secret: cp.client_secret, amount_minor: Math.round(charge.total * 10 ** digits),
      currency, country: 'GB', label: 'KINAN'
    });
    if (result.status === 'canceled') return false;
    if (result.status !== 'paid') throw new Error(result.error || 'Payment failed');
    const confirmed = await api('/api/buyer/orders/' + encodeURIComponent(id) + '/confirm-card', 'POST');
    if (confirmed.status === 'pending_payment') throw new Error('Payment pending');
    return true;
  }
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n, cur = 'usd') => {
    try { return (Number(n) || 0).toLocaleString('en-US', { style: 'currency', currency: String(cur).toUpperCase() }); }
    catch { return `${(Number(n) || 0).toFixed(2)} ${String(cur).toUpperCase()}`; }
  };
  const num = (n) => (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  const locale = () => (window.KinanLang && window.KinanLang.lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB');
  const date = (t, withTime = true) => t ? new Date(Number(t)).toLocaleString(locale(), withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }) : '—';
  const plain = (html) => String(html || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

  const supplierCopy = (value) => String(value ?? '')
    .replace(/\bTAOBAO_APP_KEY\b/g, 'supplier API key')
    .replace(/\bTAOBAO_APP_SECRET\b/g, 'supplier API secret')
    .replace(/\bdistributor\.taobao\.global\b/gi, 'the supplier portal')
    .replace(/\btaobao\b/gi, 'Supplier')
    .replace(/تاوباو/g, 'المورد');

  let onUnauthorized = null;
  async function api(path, method = 'GET', body, { signal } = {}) {
    // The shop's delivery country (set once the customer confirms it) goes with every request; catalogue answers
    // that arrive after the customer switched country are dropped (never resolved), so they cannot paint over newer ones.
    const country = window.KinanCountry || '';
    const r = await fetch(path, { method, signal, headers: { 'Content-Type': 'application/json', ...(inApp ? { 'X-Kinan-App': 'shop-app' } : {}), ...(window.KinanLang ? { 'X-Kinan-Lang': window.KinanLang.lang } : {}), ...(country ? { 'X-Kinan-Country': country } : {}), ...(window.KinanCity ? { 'X-Kinan-City': window.KinanCity } : {}), ...(/^\/seller/.test(location.pathname) ? { 'X-Kinan-App': 'seller' } : {}) }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
    const j = await r.json().catch(() => ({}));
    if (signal?.aborted) throw signal.reason || new DOMException('Request cancelled', 'AbortError');
    if (country !== (window.KinanCountry || '') && /^\/api\/(catalog|categories|cart\/check)/.test(path)) {
      if (signal) throw new DOMException('Delivery country changed', 'AbortError');
      return new Promise(() => {});
    }
    if (r.status === 401 && onUnauthorized) onUnauthorized();
    if (r.status === 503 && j.maintenance) maintenanceScreen(j);
    if (!r.ok) {
      const message = j.error || r.statusText || 'Request failed';
      const addingProduct = /^\/seller\/?$/.test(location.pathname) && /^#\/(?:add|review|manual\/?)(?:$|\?)/.test(location.hash);
      throw Object.assign(new Error(addingProduct ? message : supplierCopy(message)), { status: r.status, code: j.code, details: j.details });
    }
    return j;
  }

  /** The app was put into maintenance while open (or served from the offline cache): reload into the maintenance page. */
  let maintShown = false;
  function maintenanceScreen() {
    if (maintShown) return; maintShown = true;
    setTimeout(() => { location.reload(); }, 400);
  }

  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.remove('hide');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hide'), 2800);
  }

  // ---------- consent before text or photos go to OpenAI, Anthropic or Google (shop and seller pages) ----------
  let aiAsking = null; let aiAgreed = false;
  /** Has this person agreed already? (at once, for a tap that must open the photo picker itself) */
  function agreedToAi() {
    try { aiAgreed = aiAgreed || localStorage.getItem('kinan_ai_ok') === '1'; } catch { /* private mode: asked once per visit */ }
    return aiAgreed;
  }
  /** True once this person agreed; send nothing before. `ask` shows the question (route-report.js) and resolves to the answer. */
  function aiConsent(ask) {
    if (agreedToAi()) return Promise.resolve(true);
    aiAsking = aiAsking || ask().then((ok) => {
      if (ok) { aiAgreed = true; try { localStorage.setItem('kinan_ai_ok', '1'); } catch { /* private mode */ } }
      return ok;
    }, () => { toast(KinanLang.t('Could not connect. Try again.')); return false; }).finally(() => { aiAsking = null; });
    return aiAsking;
  }
  /** At sign-out: the next person on this device is asked again. */
  function forgetAiConsent() { aiAgreed = false; try { localStorage.removeItem('kinan_ai_ok'); } catch { /* private mode */ } }

  // Brand artwork is the KINAN bag; the seller apps use the purple version. The live product name stays text beside it.
  const logoImg = (seller) => `<img class="brand-mark" src="/assets/logo-${seller ? 'seller' : 'main'}.png" width="36" height="36" alt="" decoding="async">`;
  const LOGO = logoImg(false);
  const brand = (sub) => {
    const seller = sub === 'Seller Center' || sub === 'Seller';
    const href = seller ? '/seller' : sub === 'Admin' ? '/admin' : sub === 'Warehouse' ? '/warehouse' : '/';
    const name = sub === 'Shop' ? '<span class="brand-name" dir="ltr">Kinan <span class="brand-tld">Shop</span></span>' : '<span class="brand-name" dir="ltr">KINAN</span>';
    return `<a class="brand" href="${href}" aria-label="${sub === 'Shop' ? 'Kinan Shop' : `KINAN${sub ? ` ${esc(sub)}` : ''}`}">${logoImg(seller)}${name}${sub && sub !== 'Shop' ? `<small>${esc(sub)}</small>` : ''}</a>`;
  };

  const ORDER_STATUS = {
    pending_payment: ['Awaiting payment', 'warn'], paid: ['Paid', 'ok'], procuring: ['Buying from supplier', 'warn'],
    awaiting_parcels: ['At our China warehouse soon', 'warn'], ready_to_ship: ['Packed, ready to ship', 'ok'],
    shipped: ['Shipped', 'ok'], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'bad'], refunded: ['Refunded', 'bad'], attention: ['Being reviewed', 'warn']
  };
  const pill = (label, cls = '') => `<span class="pill ${cls}">${esc(label)}</span>`;

  const ICONS = {
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16l-1.5 10.5a1 1 0 0 1-1 .5h-11a1 1 0 0 1-1-.5z"/><path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/><path d="M2.5 3.5h2.8l2.4 12h11l2-8.5H6.4"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/><path d="M6 6l9-3 1 3"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>',
    back: '<svg class="flip-rtl" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>'
  };

  const G_LOGO = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.2 0-11.5-4.1-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>';
  const F_LOGO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path fill="#fff" d="M13.4 19.5v-6h2l.3-2.4h-2.3V9.6c0-.7.2-1.2 1.2-1.2h1.2V6.3c-.2 0-1-.1-1.8-.1-1.8 0-3 1.1-3 3.1v1.8h-2v2.4h2v6h2.4z"/></svg>';
  const A_LOGO = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M17.05 12.54c-.03-2.7 2.2-4 2.3-4.06-1.25-1.83-3.2-2.08-3.9-2.11-1.66-.17-3.24.98-4.08.98-.84 0-2.14-.96-3.52-.93-1.81.03-3.48 1.05-4.41 2.67-1.88 3.26-.48 8.1 1.35 10.75.9 1.3 1.97 2.75 3.37 2.7 1.35-.05 1.86-.87 3.5-.87 1.63 0 2.1.87 3.52.84 1.46-.02 2.38-1.32 3.27-2.62 1.03-1.51 1.46-2.97 1.48-3.04-.03-.02-2.85-1.1-2.88-4.31zM14.37 4.6c.74-.9 1.24-2.15 1.1-3.4-1.07.05-2.36.71-3.13 1.61-.68.8-1.29 2.07-1.13 3.29 1.2.09 2.41-.61 3.16-1.5z"/></svg>';
  const W_LOGO = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
  /** The sign-in choices that are set up: Google and Apple as buttons, Facebook and WhatsApp as small icons under them, then
   *  the divider; '' when there are none. Admin: Google only. Apple and WhatsApp: customers only. The page handles [data-wa]. */
  function googleButton(cfg, app, next = '') {
    if (!cfg) return '';
    const q = `app=${app}${next ? `&next=${encodeURIComponent(next)}` : ''}${window.KinanLang ? `&lang=${window.KinanLang.lang}` : ''}`;
    const g = cfg.google_signin ? `<a class="btn gbtn block" href="${esc(`/auth/google?${q}`)}">${G_LOGO}<span>Continue with Google</span></a>` : '';
    const a = cfg.apple_web && app === 'shop' ? `<a class="btn gbtn block" href="${esc(`/auth/apple?${q}`)}">${A_LOGO}<span>Continue with Apple</span></a>` : '';
    const f = cfg.facebook_signin && app !== 'admin' ? `<a class="socbtn" href="${esc(`/auth/facebook?${q}`)}" aria-label="Continue with Facebook" title="Continue with Facebook">${F_LOGO.replace(/"18"/g, '"26"')}</a>` : '';
    const w = cfg.whatsapp_signin && app === 'shop' ? `<button type="button" class="socbtn" data-wa aria-label="Continue with WhatsApp" title="Continue with WhatsApp">${W_LOGO}</button>` : '';
    const icons = f || w ? `<div class="socrow">${f}${w}</div>` : '';
    return g || a || icons ? `${g}${a}${icons}<div class="ordiv"><span>or with email</span></div>` : '';
  }
  /**
   * One Kinan account for every app: when the person is already signed in to the other app in this browser, offer to
   * continue as them. Fills `box`; `done(result)` runs after entering. Shows nothing when there is no such sign-in.
   */
  async function continueAs(box, app, done) {
    let a; try { a = await api(`/api/auth/app-access?app=${app}`); } catch { return; }
    if (!a.available || !box.isConnected) return;
    const T = (s) => (window.KinanLang ? window.KinanLang.t(s) : s);
    const terms = app === 'seller'
      ? `<label class="row" style="gap:10px;align-items:flex-start"><input type="checkbox" data-ca="terms" style="width:22px;height:22px;flex:none;margin-top:2px"><span>I have read and accept the <a href="/seller-terms" target="_blank">Seller Terms</a> and the <a href="/privacy" target="_blank">Privacy Policy</a>, and I confirm that I will only sell legal, safe and genuine products.</span></label>`
      : `<span class="muted small">By continuing you agree to the <a href="/terms" target="_blank">Terms of Service</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</span>`;
    box.innerHTML = `<div class="panel flat stack" style="gap:10px"><b>${T('Continue with your Kinan account')}</b><bdi dir="ltr" class="muted" style="overflow-wrap:anywhere">${esc(a.email)}</bdi>
      ${a.state === 'create' && app === 'seller' ? `<label class="field">Shop name<input data-ca="shop" maxlength="80" value="${esc(a.name)}"></label>` : ''}
      ${a.state === 'create' ? terms : ''}
      ${a.state === 'password' ? `<label class="field">${T('Password of this account (asked once)')}<input type="password" data-ca="pw" autocomplete="current-password"></label>` : ''}
      <div class="error" data-ca="err" role="alert"></div><button type="button" class="btn" data-ca="go">${T(a.state === 'create' && app === 'seller' ? 'Open shop' : 'Continue')}</button></div>`;
    const el = (k) => box.querySelector(`[data-ca="${k}"]`); const btn = el('go');
    const go = async () => {
      if (el('terms') && !el('terms').checked) { el('err').textContent = T('Please read and accept the Seller Terms to open your shop'); return; }
      btn.disabled = true; el('err').textContent = '';
      try { await done(await api('/api/auth/app-access', 'POST', { app, accept_terms: true, shop_name: el('shop')?.value, password: el('pw')?.value })); }
      catch (e) { if (el('err')) el('err').textContent = T(e.message); btn.disabled = false; }
    };
    btn.onclick = go;
    box.querySelectorAll('input').forEach((i) => { i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; });
  }
  /** Reads and clears ?login_error= set by the Google sign-in redirect. */
  function takeLoginError() {
    const q = new URLSearchParams(location.search); const m = q.get('login_error');
    if (m) { q.delete('login_error'); history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash); }
    return m || '';
  }

  // Kinan's own social accounts (shown in every footer)
  const SOCIAL = [
    ['Facebook', 'https://www.facebook.com/share/1EAZsSzckL/', '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V8z"/>'],
    ['Instagram', 'https://www.instagram.com/kinanshop4u', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.6"/>'],
    ['TikTok', 'https://www.tiktok.com/@kinan.shop4u', '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 3 2.5 5 5.5 5"/>']
  ];
  // The company's details (UK Companies Act): name, number, place of registration, registered office
  const COMPANY = { name: 'KINAN COMMERCE LTD', company_number: '17613327', registered_in: 'England and Wales', address: '71-75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom' };
  // Payment logos in the footer: only methods customers can really use at checkout (Stripe decides the full list)
  const PAY_ICONS = [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['apple', 'Apple Pay'], ['google', 'Google Pay']];
  // Footers use the short postal form; the Legal notice page keeps the full address
  const shortAddress = (a) => String(a).replace(', Covent Garden', '').replace(/, United Kingdom$/, '');
  function footer(op) {
    const o = op && typeof op === 'object' ? { ...COMPANY, ...Object.fromEntries(Object.entries(op).filter(([, v]) => v)) } : { ...COMPANY, ...(op ? { name: op } : {}) };
    const social = SOCIAL.map(([n, u, d]) => `<a href="${u}" target="_blank" rel="noopener" aria-label="Kinan on ${n}" title="${n}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></a>`).join('');
    return `<footer class="sitefoot"><div class="wrap"><nav class="social" aria-label="Follow Kinan">${social}</nav><nav class="appsnav" aria-label="Kinan apps"><a href="/shop">Kinan Shop</a><a href="/about/seller/">Kinan Seller</a><a href="/about/ship/">Kinan Ship</a><a href="/reels">KINAN Reels</a></nav><nav aria-label="Legal"><a href="/shop#/track">Track order</a><a href="/catalogue">Catalogue</a><a href="/">About kinan</a><a href="/terms">Terms</a><a href="/seller-terms">Seller Terms</a><a href="/shipping">Shipping</a><a href="/refunds">Returns</a><a href="/privacy">Privacy</a><a href="/legal">Legal notice</a><a href="/contact">Contact</a><button type="button" class="linkbtn" data-cookie-settings hidden>Cookie settings</button></nav>
      <p class="payicons">${PAY_ICONS.map(([f, n]) => `<img src="/assets/pay-${f}.svg" alt="${n}" width="50" height="32">`).join('')}</p>
      <p class="small"><span>${esc(`${o.name}, registered in ${o.registered_in.replace(' and ', ' & ')} no. ${o.company_number}. Registered office: ${shortAddress(o.address)}.`)}</span></p></div></footer>`;
  }

  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // ---------- analytics: loaded only after the visitor accepts cookies ----------
  let tracking = null; // { ga, clarity, meta, tiktok } once loaded
  const consent = () => { try { return localStorage.getItem('kinan_consent'); } catch { return null; } };
  function loadScript(src) { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); }
  function startAnalytics(a) {
    if (tracking || !a) return; tracking = a;
    if (a.ga) { window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', a.ga); loadScript(`https://www.googletagmanager.com/gtag/js?id=${a.ga}`); }
    if (a.clarity) { window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); }; loadScript(`https://www.clarity.ms/tag/${a.clarity}`); }
    if (a.meta) { const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); }; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = []; loadScript('https://connect.facebook.net/en_US/fbevents.js'); f('init', a.meta); f('track', 'PageView'); }
    if (a.tiktok) { const t = window.ttq = window.ttq || []; ['page', 'track', 'identify'].forEach((m) => { t[m] = function () { t.push([m].concat([].slice.call(arguments))); }; }); loadScript(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${a.tiktok}&lib=ttq`); t.page(); }
  }
  /** Shows the cookie choice once (EU rules); starts analytics only if accepted. */
  let consentConfig = null;
  // The footer's "Cookie settings" lets a visitor change their answer later (a reload drops tools already loaded).
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-cookie-settings]');
    if (!b || !consentConfig) return;
    const was = consent();
    try { localStorage.removeItem('kinan_consent'); } catch {}
    analyticsConsent(consentConfig, () => { if (was === 'yes' && consent() !== 'yes') location.reload(); });
  });
  function analyticsConsent(a, after) {
    if (!a) return;
    consentConfig = a;
    document.querySelectorAll('[data-cookie-settings]').forEach((b) => { b.hidden = false; });
    // "Cookie settings" on the legal pages (which run no scripts) links here with ?cookie-settings=1: ask again
    const q = new URLSearchParams(location.search);
    if (q.has('cookie-settings')) {
      try { localStorage.removeItem('kinan_consent'); } catch {}
      q.delete('cookie-settings'); history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
    }
    const c = consent();
    if (c === 'yes') return startAnalytics(a);
    if (c === 'no' || document.getElementById('kinan-consent')) return;
    const el = document.createElement('div'); el.id = 'kinan-consent'; el.className = 'consent';
    el.innerHTML = '<p>We use cookies to understand how Kinan is used and to improve it. <a href="/privacy" target="_blank">Privacy</a></p><div class="row"><button class="btn sm" data-c="yes" type="button">Accept</button><button class="btn sm ghost" data-c="no" type="button">Only necessary</button></div>';
    el.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { try { localStorage.setItem('kinan_consent', b.dataset.c); } catch {} el.remove(); if (b.dataset.c === 'yes') startAnalytics(a); if (after) after(); });
    document.body.append(el);
  }
  /** Shop events → whichever tools are loaded. name: view_item | add_to_cart | begin_checkout | purchase */
  function track(name, p = {}) {
    if (!tracking) return;
    // A purchase is reported once per order, whichever page sees the payment first (card, redirect back, order page)
    if (name === 'purchase') { const k = `kinan_purchase_${p.id}`; try { if (!p.id || localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { /* private mode: send */ } }
    try {
      if (window.gtag) window.gtag('event', name, { currency: p.currency, value: p.value, transaction_id: p.id, items: p.items });
      const metaName = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'Purchase' }[name];
      if (window.fbq && metaName) window.fbq('track', metaName, { currency: p.currency, value: p.value }, p.id ? { eventID: `${name}_${p.id}` } : undefined);
      const ttName = { view_item: 'ViewContent', add_to_cart: 'AddToCart', begin_checkout: 'InitiateCheckout', purchase: 'CompletePayment' }[name];
      if (window.ttq && ttName) window.ttq.track(ttName, { currency: p.currency, value: p.value }, p.id ? { event_id: `${name}_${p.id}` } : undefined);
    } catch { /* analytics never breaks the shop */ }
  }

  // ---------- phone notifications (Web Push) ----------
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  /** 'on' | 'off' | 'denied' | 'install' (iPhone: add to home screen first) | 'unsupported' */
  async function pushState() {
    if (inApp) return localStorage.getItem(deviceKey) ? 'on' : 'off';
    if (!pushSupported()) return isIOS() && !isStandalone() ? 'install' : 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    try { const reg = await navigator.serviceWorker.ready; return (await reg.pushManager.getSubscription()) ? 'on' : 'off'; } catch { return 'off'; }
  }
  async function enablePush(app) {
    if (inApp) {
      const { token, platform } = await window.KinanNative.call('pushRegister');
      if (!token) throw new Error('Notifications unavailable');
      await api('/api/push/devices', 'POST', { token, platform, provider: 'fcm', app: 'shop', app_version: window.KinanNative.version });
      localStorage.setItem(deviceKey, token);
      return;
    }
    if (!pushSupported()) throw new Error(isIOS() ? 'On iPhone, add Kinan to your home screen first, then turn on notifications from the app.' : 'This browser cannot show notifications.');
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') throw new Error('Notifications are blocked — allow them in your browser settings.');
    navigator.serviceWorker.register('/sw.js').catch(() => {});
    const reg = await navigator.serviceWorker.ready;
    const { key } = await api('/api/push/key');
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - key.length % 4) % 4)), (c) => c.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await api('/api/push/subscribe', 'POST', { ...sub.toJSON(), app });
  }
  async function disablePush() {
    if (inApp) {
      const token = localStorage.getItem(deviceKey);
      if (token) await api('/api/push/devices', 'DELETE', { token });
      localStorage.removeItem(deviceKey);
      return;
    }
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) { await api('/api/push/unsubscribe', 'POST', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  }
  /** A small panel with a switch, for account / settings pages. */
  async function pushPanel(el, app, { showTitle = true } = {}) {
    if (!el) return;
    const st = await pushState();
    const text = { on: 'On — you’ll get order updates and messages on this phone.', off: 'Get order updates and messages on this phone.', denied: 'Blocked in your browser settings. Allow notifications for kinan.shop to turn them on.', install: 'On iPhone, add Kinan to your home screen first, then turn notifications on from the app.', unsupported: 'This browser cannot show notifications.' }[st];
    el.innerHTML = `${showTitle ? '<h3>Notifications</h3>' : ''}<p class="muted small">${text}</p>${st === 'on' ? '<button class="btn sm ghost" data-push="off" type="button">Turn off</button>' : st === 'off' ? '<button class="btn sm" data-push="on" type="button">Turn on notifications</button>' : st === 'install' ? `<a class="btn sm ghost" href="/download${/^\/seller(\/|$)/.test(location.pathname) ? '/seller' : ''}">How to add to home screen</a>` : ''}`;
    const b = el.querySelector('[data-push]');
    if (b) b.onclick = async () => { b.disabled = true; try { if (b.dataset.push === 'on') { await enablePush(app); toast('Notifications are on'); } else { await disablePush(); toast('Notifications are off'); } } catch (e) { toast(e.message); } pushPanel(el, app, { showTitle }); };
  }

  // ---------- invited by a friend: ?ref=CODE is remembered for 30 days ----------
  (() => {
    const q = new URLSearchParams(location.search); const ref = q.get('ref');
    if (!ref || !/^[A-Za-z0-9_-]{3,24}$/.test(ref)) return;
    document.cookie = `kinan_ref=${ref}; max-age=${30 * 86400}; path=/; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
    q.delete('ref'); history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
  })();

  // ---------- one-tap install (opened from the download page with ?install=1) ----------
  let installEvent = null;
  if (!inApp) window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; document.dispatchEvent(new Event('kinan:installable')); });
  const wantInstall = new URLSearchParams(location.search).get('install') === '1';
  if (wantInstall) {
    const q = new URLSearchParams(location.search); q.delete('install');
    history.replaceState(null, '', location.pathname + (q.toString() ? `?${q}` : '') + location.hash);
  }
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const SHARE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';
  const DOTS_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';

  /** Bottom sheet that installs this app: one tap on Android (Chrome, Edge, Samsung), guided two steps on iPhone. */
  function installSheet({ name, icon }) {
    if (inApp) return;
    if (document.getElementById('kinan-install')) return;
    const el = document.createElement('div'); el.id = 'kinan-install'; el.className = 'isheet-wrap';
    const close = () => el.remove();
    const body = () => {
      if (isStandalone()) return `<p>${esc(name)} is installed. Open it from your home screen.</p><button class="btn block" data-x>OK</button>`;
      if (installEvent) return `<p>Add ${esc(name)} to your phone. It opens full screen like any other app and updates itself.</p><button class="btn block" data-go>Install</button>`;
      if (isIOS()) {
        const safari = /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
        if (!safari) return `<p>On iPhone, apps are added from <b>Safari</b>. Copy the link and open it in Safari.</p><button class="btn block" data-copy>Copy link</button>`;
        return `<ol class="isteps"><li><span>Tap <b>Share</b> <span class="ic">${SHARE_IC}</span> at the bottom of Safari.</span></li><li><span>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</span></li></ol><div class="iarrow" aria-hidden="true">↓</div>`;
      }
      if (installed) return `<p><b>${esc(name)}</b> <span>is already on your phone.</span> <span>Open it from your home screen or app list.</span></p><button class="btn block" data-x>OK</button>`;
      return `${waited ? '<p>Install it in two taps:</p>' : ''}<ol class="isteps"><li><span>Tap the menu <span class="ic">${DOTS_IC}</span> at the top right of Chrome.</span></li><li><span>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</span></li></ol>${waited ? '<p class="muted small">No “Install app” in the menu? The app may already be installed — look on your home screen. In Samsung Internet, tap the install icon in the address bar.</p>' : '<p class="muted small">Waiting for your phone to allow one-tap install…</p>'}`;
    };
    // Chrome only offers one-tap install when the app is not installed yet: after a moment, check and explain
    let installed = false; let waited = false;
    setTimeout(async () => {
      waited = true;
      try { if (!installEvent && navigator.getInstalledRelatedApps) installed = (await navigator.getInstalledRelatedApps()).length > 0; } catch { /* not supported */ }
      if (document.body.contains(el) && !installEvent) render();
    }, 2500);
    const render = () => {
      el.innerHTML = `<div class="isheet" role="dialog" aria-modal="true" aria-label="Install ${esc(name)}"><button class="iclose" data-x aria-label="Close">×</button>
        <div class="ihead"><img src="${esc(icon)}" alt=""><div><b>${esc(name)}</b><span class="muted small">kinan.shop · Free</span></div></div>${body()}</div>`;
      el.querySelectorAll('[data-x]').forEach((b) => { b.onclick = close; });
      const go = el.querySelector('[data-go]');
      if (go) go.onclick = async () => { const ev = installEvent; installEvent = null; ev.prompt(); const r = await ev.userChoice.catch(() => ({})); if (r.outcome === 'accepted') { close(); toast(`${name} installed`); } else render(); };
      const cp = el.querySelector('[data-copy]');
      if (cp) cp.onclick = () => { const u = location.origin + location.pathname + '?install=1'; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('Link copied — paste it in Safari'), () => prompt('Copy this link', u)); };
    };
    el.addEventListener('click', (e) => { if (e.target === el) close(); });
    document.addEventListener('kinan:installable', () => { if (document.body.contains(el)) render(); });
    render(); document.body.append(el);
  }
  /** Call once on each app page: shows the install sheet when the page was opened with ?install=1. */
  function offerInstall(app) {
    if (!wantInstall) return;
    const show = () => installSheet(app);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else setTimeout(show, 50);
  }

  /** Heartbeat so Kinan Admin can show how many people are on Kinan Shop / Seller Center right now (a random id, nothing personal). */
  function presence(app) {
    let id;
    try { id = sessionStorage.getItem('k_live'); if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('k_live', id); } }
    catch { id = Math.random().toString(36).slice(2) + Date.now().toString(36); }
    const send = (leave) => {
      const body = JSON.stringify({ app, id, leave: leave || undefined });
      if (leave && navigator.sendBeacon) { navigator.sendBeacon('/api/presence', body); return; }
      fetch('/api/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    };
    const beat = () => { if (document.visibilityState === 'visible') send(); };
    beat(); setInterval(beat, 30e3);
    document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? send() : send(true)));
    addEventListener('pagehide', () => send(true));
  }

  /**
   * A smaller copy of a supplier photo, served by the supplier's own worldwide image CDN (AliExpress, CJ): a 350px
   * card photo is ~20–40 KB instead of ~300 KB. If the small copy fails, the original loads instead (see below).
   */
  function sized(u, w = 350) {
    u = String(u || '');
    if (!/^https:\/\//.test(u)) return u;
    try {
      const h = new URL(u).hostname;
      if (/(^|\.)(alicdn\.com|aliexpress-media\.com)$/.test(h) && /\.(jpe?g|png|webp)$/i.test(u)) return `${u}_${w}x${w}q75.jpg_.webp`;
      if (/(^|\.)cjdropshipping\.com$/.test(h) && !u.includes('?')) return `${u}?x-oss-process=image/resize,w_${w},m_lfit/format,webp/quality,q_80`;
    } catch { /* not a URL */ }
    return u;
  }
  // a small copy that does not load falls back to the full photo
  document.addEventListener('error', (e) => { const im = e.target; if (im && im.tagName === 'IMG' && im.dataset.full && im.src !== im.dataset.full) { im.src = im.dataset.full; im.removeAttribute('data-full'); } }, true);
  const img = (u, w, attrs = '') => `<img src="${esc(sized(u, w))}" data-full="${esc(u)}" ${attrs} referrerpolicy="no-referrer">`;


  // Parcel journey: 4 big steps (the ones the customer is notified about) + every carrier update below
  var JOURNEY = [[5, 'Left origin country'], [6, 'In your country'], [10, 'Out for delivery'], [12, 'Delivered']];
  var JOURNEY_AT = { 1: -1, 2: -1, 3: -1, 4: -1, 5: 0, 6: 1, 7: 1, 8: 1, 9: 1, 10: 2, 11: 2, 12: 3 };
  var journeyUpdates = new Map();
  function journeyUpdate(key, stage, event) {
    if (!key) return false;
    var storageKey = 'kinan:tracking:' + key;
    var at = event && event.at ? String(event.at).trim().replace(' ', 'T').slice(0, 19) : '';
    var previous = journeyUpdates.get(key);
    try { previous = previous || JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) {}
    if (previous && previous.at > at) return false;
    var changed = Boolean(previous && (at > previous.at || stage !== previous.stage));
    var current = { at: at, stage: stage };
    journeyUpdates.set(key, current);
    try { sessionStorage.setItem(storageKey, JSON.stringify(current)); } catch (_) {}
    return changed;
  }
  function journeyCss() {
    if (document.getElementById('jrny-css')) return;
    var st = document.createElement('style'); st.id = 'jrny-css';
    st.textContent = '.jrny{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:6px 0 2px}' +
      '.jrny>div{display:grid;gap:4px;justify-items:center;align-content:start;text-align:center;font-size:12px;line-height:1.25;color:var(--muted,#6b7280);position:relative}' +
      '.jrny i{width:14px;height:14px;border-radius:50%;border:2px solid var(--line-strong,#d1d5db);background:var(--surface,#fff);z-index:1}' +
      '.jrny>div:not(:first-child):before{content:"";position:absolute;top:6px;inset-inline-end:50%;width:100%;height:2px;background:var(--line-strong,#d1d5db)}' +
      '.jrny .on{color:inherit;font-weight:600}.jrny .on i,.jrny>div.on:not(:first-child):before{background:var(--jade,#016744);border-color:var(--jade,#016744)}' +
      '.jrny[data-leg="-1"]{--from:0%;--to:8%}.jrny[data-leg="0"]{--from:12.5%;--to:25%}.jrny[data-leg="1"]{--from:37.5%;--to:50%}.jrny[data-leg="2"]{--from:62.5%;--to:75%}' +
      '.jrny[data-leg="11"]{--from:50%;--to:62.5%}.jrny[data-leg="12"]{--from:75%;--to:87.5%}' +
      '.jrny[data-leg]{--marker-radius:15px;--travel-time:1.15s;--trail-angle:90deg}' +
      '.jrny-trail{position:absolute;top:5px;inset-inline-start:var(--from);width:calc(var(--to) - var(--from));height:4px;border-radius:4px;z-index:1;pointer-events:none;background:linear-gradient(var(--trail-angle),#047857,#34d399 72%,#d1fae5);box-shadow:0 0 7px #34d399}' +
      '.jrny[data-leg="12"] .jrny-trail{display:none}' + // delivered: the glow stops, the van stands alone on the finished line

      '.jrny-trail{overflow:hidden}.jrny.in-transit .jrny-trail:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 25%,#ecfdf5 50%,transparent 75%);background-size:35% 100%;background-repeat:no-repeat;animation:jrnyShimmer 2s linear infinite}' +
      '@keyframes jrnyShimmer{from{background-position:-55% 0}to{background-position:155% 0}}[dir=rtl] .jrny.in-transit .jrny-trail:after{animation-direction:reverse}' +
      '.jrny-marker{position:absolute;top:-8px;inset-inline-start:calc(var(--to) - var(--marker-radius));width:30px;height:30px;display:grid;place-items:center;z-index:2;color:#fff;background:var(--jade,#016744);border-radius:50%;pointer-events:none}' +
      '[dir=rtl] .jrny[data-leg]{--trail-angle:270deg}.jrny-marker svg{width:18px;height:18px}[dir=rtl] .jrny-marker svg{transform:scaleX(-1)}' +
      '.jrny .now span{font-weight:700}' +
      '.jrny.updated .jrny-marker{animation:jrnyTravel var(--travel-time) ease-out both}.jrny.updated .jrny-trail{animation:jrnyTrail var(--travel-time) ease-out both}' +
      '@keyframes jrnyTravel{from{inset-inline-start:calc(var(--from) - var(--marker-radius))}to{inset-inline-start:calc(var(--to) - var(--marker-radius))}}' +
      '@keyframes jrnyTrail{from{width:0}to{width:calc(var(--to) - var(--from))}}' +
      '@media(prefers-reduced-motion:reduce){.jrny.updated .jrny-marker,.jrny.updated .jrny-trail,.jrny.in-transit .jrny-trail:after{animation:none}}' +
      '.jrny-bad{color:var(--bad,#dc2626);font-weight:600;font-size:13px}.jrny-ev{list-style:none;margin:6px 0 0;padding:0 0 0 12px;border-inline-start:2px solid color-mix(in srgb,var(--jade,#016744) 25%,transparent);display:grid;gap:8px;font-size:13px}.jrny-ev small{color:var(--muted,#6b7280);display:block}';
    document.head.appendChild(st);
  }
  // The four stages every customer sees (design tokens tracking.marketplaceStages, never renamed or
  // re-ordered; not shown on phones and in the apps). Only the display is grouped: the order keeps its own
  // detailed statuses. A stage is reached when the order's status is at or past it, or when its timeline already holds
  // one of its steps. Unpaid, cancelled and refunded orders reach none.
  var STAGES = [
    ['paid', 'Paid', 'تم الدفع', ['paid']],
    ['preparing', 'Preparing', 'قيد التجهيز', ['procuring', 'procure_started', 'awaiting_parcels', 'ready_to_ship', 'at_warehouse']],
    ['shipped', 'Shipped', 'تم الشحن', ['shipped', 'out_for_delivery']],
    ['delivered', 'Delivered', 'تم التسليم', ['delivered']]
  ];
  var STAGE_ICON = {
    paid: '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M3 10h18M7 14.5h4"/></svg>',
    preparing: '<svg viewBox="0 0 24 24"><path d="m12 3 8 4.3v9.4L12 21l-8-4.3V7.3zM4 7.3l8 4.4 8-4.4M12 11.7V21"/></svg>',
    shipped: '<svg viewBox="0 0 24 24"><path d="M2 16V7a2 2 0 0 1 2-2h9v12H8m5-9h4l5 5v4h-3m-4 0h-2"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>',
    delivered: '<svg viewBox="0 0 24 24"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M9.5 20v-5.5h5V20"/></svg>'
  };
  var STAGE_RANK = { paid: 0, procuring: 1, awaiting_parcels: 1, ready_to_ship: 1, shipped: 2, out_for_delivery: 2, delivered: 3 };
  function stageStates(status, timeline) {
    var seen = {};
    (timeline || []).forEach(function (e) { var k = String(e && e.event || '').replace(/^status:/, ''); if (k && e.at && !seen[k]) seen[k] = e.at; });
    var at = function (st) { for (var i = 0; i < st[3].length; i++) if (seen[st[3][i]]) return seen[st[3][i]]; return null; };
    var current = Object.prototype.hasOwnProperty.call(STAGE_RANK, status) ? STAGE_RANK[status] : -1;
    STAGES.forEach(function (st, i) { if (current >= 0 && i > current && at(st)) current = i; });
    return STAGES.map(function (st, i) { return { key: st[0], en: st[1], ar: st[2], reached: current >= i, current: current === i, at: at(st) }; });
  }
  function stageCss() {
    if (document.getElementById('stg-css')) return;
    var st = document.createElement('style'); st.id = 'stg-css';
    st.textContent = '.kn-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
      '.stg{list-style:none;margin:4px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}' +
      '.stg li{position:relative;display:grid;align-content:start;gap:6px;justify-items:center;text-align:center;font-size:12px;line-height:1.25;color:var(--muted)}' +
      '.stg li:not(:first-child):before{content:"";position:absolute;top:18px;inset-inline-end:50%;width:100%;height:4px;background:var(--line)}' +
      '.stg i{width:40px;height:40px;border-radius:50%;background:var(--surface-2,#eef1ef);color:var(--muted);box-shadow:inset 0 2px 4px rgba(23,41,35,.16);z-index:1;display:grid;place-items:center;font-style:normal;font-size:17px;font-weight:700}.stg svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}[dir=rtl] .stg li[data-stage=shipped] svg{transform:scaleX(-1)}' +
      '.stg .on{color:var(--ink)}.stg .on i{background:#016744;color:#fff;box-shadow:inset 0 2px 0 rgba(255,255,255,.22),0 3px 0 #013f29}.stg .now.go i{background:#ffbd00;color:#172923;box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 3px 0 #cc9700}.stg li.on:not(:first-child):before{background:var(--jade)}' +
      '.stg .now span{font-weight:700}.stg small{color:var(--muted);font-variant-numeric:tabular-nums;direction:ltr;unicode-bidi:isolate}';
    st.textContent += '@media(max-width:720px){.stg{display:none}}'; // no stages on phones (owner, 25 Dec 2026): the status name and the parcel card stay
    document.head.appendChild(st);
  }
  /** The four-stage order timeline (icon + text, never colour alone). Empty for orders that are not paid. */
  var STAGE_ART = { paid: 'pay', preparing: 'pack', shipped: 'van', delivered: 'door' };
  /** art: KinanUI.renderArt, for pages with room for one 3D object per stage. */
  function stages(status, timeline, art) {
    var list = stageStates(status, timeline);
    if (!list[0].reached) return '';
    var moving = !list[list.length - 1].reached;
    stageCss();
    var ar = window.KinanLang && KinanLang.lang === 'ar';
    var d = function (t) { try { return new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' }); } catch (_) { return ''; } };
    return '<ol class="stg' + (art ? ' stg-art' : '') + '" data-no-tr aria-label="' + esc(ar ? 'مراحل الطلب' : 'Order progress') + '">' + list.map(function (s) {
      return '<li class="' + (s.reached ? 'on' : '') + (s.current ? ' now' : '') + (s.current && moving ? ' go' : '') + '" data-stage="' + s.key + '"' + (s.current ? ' aria-current="step"' : '') + '>' + (art ? art(STAGE_ART[s.key]) : '') +
        '<i aria-hidden="true">' + (s.reached && !(s.current && moving) ? '✓' : STAGE_ICON[s.key]) + '</i><span>' + esc(ar ? s.ar : s.en) + '<span class="kn-sr">' + esc(s.reached ? (ar ? ' (تم)' : ' (done)') : '') + '</span></span>' +
        (s.at ? '<small>' + esc(d(s.at)) + '</small>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function journey(t, opts) {
    if (!t || (!t.stage && !(t.events || []).length)) return '';
    journeyCss();
    var tr = function (x) { return window.KinanLang ? KinanLang.t(x) : x; };
    var stage = t.stage || 0; var at = JOURNEY_AT[stage]; var failed = stage === 13 || stage === 14;
    if (failed) at = -1;
    var finalDelivery = stage === 10 || stage === 11 || stage === 12;
    var vehicle = finalDelivery
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 16V7a2 2 0 0 1 2-2h9v12H8m5-9h4l5 5v4h-3m-4 0h-2M2 17h2m9-4h9"/><circle cx="6" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 10.5h-5l-5-7H8.5l3 7H6l-2-2H2l1.5 3.5L2 15.5h2l2-2h5.5l-3 7H11l5-7h5a1.5 1.5 0 0 0 0-3Z"/></svg>';
    var leg = stage === 11 || stage === 12 ? stage : at;
    var showPlane = leg !== undefined && !failed;
    var ev = t.events || [];
    var updated = journeyUpdate(opts && opts.key, stage, ev[0]);
    var inTransit = showPlane && stage !== 11 && stage !== 12;
    var bar = '<div class="jrny' + (inTransit ? ' in-transit' : '') + (updated && showPlane ? ' updated' : '') + '"' +
      (showPlane ? ' data-leg="' + leg + '"' : '') + ' role="list" aria-label="' + esc(tr('Parcel progress')) + '">' + JOURNEY.map(function (j, i) {
      var label = (opts && opts.seller && j[0] === 6) ? 'In customer’s country' : j[1];
      var cls = at !== undefined && i <= at ? 'on' : '';
      var now = at !== undefined && i === at;
      return '<div role="listitem" class="' + cls + (now ? ' now' : '') + '"' + (now ? ' aria-current="step"' : '') + '><i></i><span>' + esc(tr(label)) + '</span></div>';
    }).join('') + (showPlane ? '<span class="jrny-trail" aria-hidden="true"></span><span class="jrny-marker" aria-hidden="true">' + vehicle + '</span>' : '') + '</div>';
    var advice = {11: ['Available for pickup', 'Collect the parcel from the office shown in the carrier notice before its deadline. Uncollected parcels may be returned to the sender.'],
      13: ['Not delivered', 'Check the carrier notice for redelivery or pickup. If pickup is confirmed, collect your parcel before the stated deadline to avoid return.'],
      90: ['Local carrier handoff delayed', 'Your parcel is awaiting handoff to the local carrier. Follow tracking for the next update.']};
    var note = advice[stage];
    var bad = note ? '<div class="jrny-bad">' + esc(tr(note[0])) + '</div><p class="small">' + esc(tr(note[1])) + '</p>' : failed ? '<div class="jrny-bad">⚠️ ' + esc(tr(stage === 14 ? 'Not delivered — going back' : 'Not delivered')) + '</div>' : '';
    var row = function (e) { return '<li><b>' + esc(e.text) + '</b>' + (e.place ? ' · ' + esc(e.place) : '') + '<small>' + esc(e.at || '') + '</small></li>'; };
    var list = ev.length ? '<ul class="jrny-ev">' + ev.slice(0, 3).map(row).join('') + '</ul>' + (ev.length > 3 ? '<details><summary class="small">' + esc(tr('All updates')) + ' (' + ev.length + ')</summary><ul class="jrny-ev">' + ev.slice(3).map(row).join('') + '</ul></details>' : '') : '';
    return '<div class="trk">' + bar + bad + list + '</div>';
  }
  // The signed-in person's Google / Facebook picture, else the first letter of their name. A picture that does not load falls back to the letter.
  function avatar(u, cls = '') {
    const letter = String(u?.name || u?.email || 'K').trim().charAt(0).toUpperCase();
    return `<span class="avatar ${cls}" aria-hidden="true" data-no-tr>${esc(letter)}${u?.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
  }
  return { avatar, payNative, inApp, supplierCopy, journey, stages, stageStates, sized, img, presence, googleButton, continueAs, takeLoginError, $, $$, esc, money, num, date, plain, api, toast, aiAgreed: agreedToAi, aiConsent, forgetAiConsent, brand, LOGO, ORDER_STATUS, pill, ICONS, registerSW, footer, SOCIAL, offerInstall, installSheet, isIOS, isStandalone, pushPanel, enablePush, disablePush, pushState, analyticsConsent, track, set onUnauthorized(f) { onUnauthorized = f; } };
})();

/* Script errors on this page go to the server (and from there to Sentry, when it is set up): at most 5 per page view,
   each message once. Expected failures (offline, a refused request) are not reported. Never breaks the page. */
(() => {
  let n = 0; const seen = new Set();
  const NOISE = /^Script error\.?$|Failed to fetch|NetworkError|Load failed|network connection was lost|The operation was aborted|AbortError|ResizeObserver loop/i;
  function report(message, stack) {
    try {
      message = String(message || '').slice(0, 1000);
      if (!message || n >= 5 || seen.has(message) || NOISE.test(message)) return;
      seen.add(message); n += 1;
      const body = JSON.stringify({ message, stack: String(stack || '').slice(0, 8000), page: location.pathname + location.hash, app: location.pathname.split('/')[1] || 'shop' });
      if (navigator.sendBeacon && navigator.sendBeacon('/api/client-error', new Blob([body], { type: 'application/json' }))) return;
      fetch('/api/client-error', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    } catch { /* reporting must never break the page */ }
  }
  window.addEventListener('error', (e) => { if (e.error || e.message) report(e.error ? `${e.error.name}: ${e.error.message}` : e.message, e.error && e.error.stack); });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    if (r && r.status) return; // an API answer the page already shows (4xx/5xx with a message)
    report(r instanceof Error ? `${r.name}: ${r.message}` : `Unhandled rejection: ${String(r)}`, r && r.stack);
  });
})();
