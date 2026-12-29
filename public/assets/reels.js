// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
/* KINAN Reels: a vertical feed of product reels made from the live products on Kinan.
   - One account: the page runs on kinan.shop, so a shopper signed in to the shop is signed in here, and the cart is
     the shop's cart (same device storage, synced to the account like the shop does).
   - The feed comes from /api/reels/feed: only live products in stock that deliver to the shopper's country.
   - Personal feed: signed-in shoppers' choices are kept on their account; guests' stay on this device only. */
(() => {
  'use strict';
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } }
  };

  // ---------- language (no switcher in the header: the one chosen in Settings on this device, else the phone's) ----------
  const lang = window.KinanSettings.language(); // 'ar' or 'en'; page-lang.js translates the English page into the other languages
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const AR = {
    'Follow %s': 'تابِع %s', 'Following %s': 'تتابع %s', 'Open %s': 'افتح %s', 'Sign in to follow shops': 'سجّل الدخول لمتابعة المتاجر', 'Following': 'تتابعه', 'Unfollowed': 'ألغيت المتابعة',
    'Search reels': 'ابحث في Reels', 'Search products, categories or shops': 'ابحث عن منتج أو قسم أو متجر', Search: 'بحث', Categories: 'الأقسام',
    'No reels match “%s”': 'لا توجد مقاطع لـ «%s»', 'Try other words, or clear the search.': 'جرّب كلمات أخرى، أو امسح البحث.', 'Clear search': 'مسح البحث',
    'For you': 'لك', Deals: 'العروض', 'Reels settings': 'إعدادات Reels', 'Sign in': 'تسجيل الدخول', 'Loading reels…': 'جارٍ تحميل المقاطع…',
    'Report': 'إبلاغ', Language: 'اللغة',
    'Report this': 'الإبلاغ عن هذا المحتوى',
    'Tell us what is wrong. Our team checks every report. Your name is not shown to anyone.': 'أخبرنا بالمشكلة. يراجع فريقنا كل بلاغ، ولا يظهر اسمك لأحد.',
    'Offensive or hateful': 'مسيء أو يحض على الكراهية',
    'Sexual content': 'محتوى جنسي',
    'Illegal or dangerous': 'غير قانوني أو خطير',
    'False or misleading': 'كاذب أو مضلل',
    'Spam or fake': 'محتوى مزعج أو مزيف',
    'Something else': 'سبب آخر',
    'Add details (optional)': 'أضف تفاصيل (اختياري)',
    'Send report': 'إرسال البلاغ',
    'Thank you. Our team will check it.': 'شكرًا لك. سيراجعه فريقنا.',
    'The report could not be sent. Please try again.': 'تعذّر إرسال البلاغ. حاول مرة أخرى.',
    'Cancel': 'إلغاء',
    'Could not connect. Try again.': 'تعذّر الاتصال. حاول مرة أخرى.',
    'Skip to the reels': 'انتقل إلى المقاطع', Buy: 'اشترِ', Details: 'التفاصيل', Like: 'إعجاب', Save: 'حفظ', Share: 'مشاركة', 'Not interested': 'غير مهتم',
    'Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.': 'السعر شامل الرسوم والجمارك (DDP): الضرائب والجمارك مشمولة بالكامل — لا رسوم عند التسليم.',
    'Because you chose %s': 'لأنك اخترت %s', 'Because you watched %s': 'لأنك شاهدت %s', 'Something new in %s': 'شيء جديد في %s', 'Deal': 'عرض', 'New on Kinan': 'جديد على Kinan',
    'Popular in %s': 'رائج في %s', 'Shared with you': 'مشارَك معك', 'Arrives in %s days': 'يصل خلال %s يوم', '%s colours': '%s ألوان', '%s options': '%s خيارات', 'Tracked delivery': 'توصيل متتبَّع',
    'Color': 'اللون', 'Colour': 'اللون', 'Size': 'المقاس', 'Style': 'الطراز', 'Add to cart': 'أضف إلى السلة', 'Buy now': 'اشترِ الآن', 'Quantity': 'الكمية', 'Sold out': 'نفدت الكمية', 'Choose %s': 'اختر %s', 'Added to your cart': 'أُضيف إلى سلتك',
    'View cart': 'عرض السلة', 'Open the product page': 'افتح صفحة المنتج', 'Close': 'إغلاق', 'Saved': 'تم الحفظ', 'Removed from saved': 'أُزيل من المحفوظات',
    'Sign in to save products': 'سجّل الدخول لحفظ المنتجات', 'Link copied': 'تم نسخ الرابط', 'We will show you fewer reels like this': 'سنعرض لك مقاطع أقل من هذا النوع', 'Undo': 'تراجع',
    'What do you like?': 'ماذا تحب؟', 'Pick at least 3 so your first reels fit you. You can change this any time in Reels settings.': 'اختر 3 على الأقل لتناسبك المقاطع الأولى. يمكنك تغيير ذلك في أي وقت من إعدادات Reels.',
    'Your choices stay on this device until you sign in; then they are kept with your Kinan account.': 'تبقى اختياراتك على هذا الجهاز حتى تسجّل الدخول، ثم تُحفظ مع حسابك على Kinan.',
    'Your choices are kept with your Kinan account. You can turn the personal feed off or reset it in Reels settings.': 'تُحفظ اختياراتك مع حسابك على Kinan. يمكنك إيقاف التخصيص أو إعادة ضبطه من إعدادات Reels.',
    'Continue': 'متابعة', 'Skip': 'تخطَّ', '%s selected': 'تم اختيار %s', '%s reels': '%s مقطع',
    'Personal feed': 'خلاصة مخصّصة', 'Reels follow what you watch, like and buy. Off: newest reels and deals first.': 'تتبع المقاطع ما تشاهده وتعجب به وتشتريه. عند الإيقاف: الأحدث والعروض أولاً.',
    'Your interests': 'اهتماماتك', 'Edit interests': 'تعديل الاهتمامات', 'Reset my feed': 'إعادة ضبط الخلاصة', 'This clears what Reels learned about you and your interests.': 'سيحذف هذا ما تعلّمته Reels عنك واهتماماتك.',
    'Your feed was reset': 'تمت إعادة ضبط الخلاصة', 'Signed in as %s': 'مسجّل الدخول باسم %s', 'Guest: your choices stay on this device.': 'زائر: تبقى اختياراتك على هذا الجهاز.',
    'One Kinan account opens Kinan Shop, Reels and the other Kinan apps.': 'حساب Kinan واحد يفتح متجر Kinan وReels وباقي تطبيقات Kinan.', 'Open the shop': 'افتح المتجر', 'Account': 'حسابي', 'Create account': 'إنشاء حساب', 'Install KINAN Reels': 'ثبّت KINAN Reels',
    'No reels right now': 'لا توجد مقاطع الآن', 'New products appear here as soon as they go live in the shop.': 'تظهر المنتجات الجديدة هنا فور نشرها في المتجر.',
    'No deals right now': 'لا توجد عروض الآن', 'Reels could not load. Check your connection.': 'تعذّر تحميل المقاطع. تحقّق من الاتصال.', 'Try again': 'حاول مجدداً',
    'Reels are paused': 'المقاطع متوقفة مؤقتاً', 'You have seen everything — here they are again.': 'شاهدت كل شيء، وهذه المقاطع من جديد.', 'Paused': 'متوقف', 'Playing': 'قيد التشغيل',
    'This product sold out': 'نفدت كمية هذا المنتج', 'Choose an option': 'اختر خياراً', 'Cart': 'السلة'
  };
  const t = (s, ...a) => { let out = lang === 'ar' ? (AR[s] || s) : window.KinanPageLang ? window.KinanPageLang.t(s) : s; for (const v of a) out = out.replace('%s', v); return out; };
  for (const el of $$('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of $$('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  $('.skip').textContent = t('Skip to the reels');

  const ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.6l2.4 12h11.2l2-8H6.3"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.1 5.2 3 1.6-1.9 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 13v6.5h14V13"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4.5h12.5l-2.5 4 2.5 4H5"/></svg>',
    nope: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M6 18L18 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="34" height="34" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="34" height="34" fill="#fff" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  $('#settings-btn').innerHTML = ICON.gear;
  $('#search-btn').innerHTML = ICON.search;

  // ---------- shop state shared with Kinan Shop (same site, same device storage) ----------
  let me = null; let shopCfg = { currency: 'usd', fx: null, currency_by_country: {} }; let reelsCfg = { enabled: true, categories: [], min_interests: 3 };
  const country = () => { const v = store.get('kinan_country', null); return v && v.code !== 'LY' && /^[A-Z]{2}$/.test(v.code) ? v.code : null; };
  const displayCurrency = () => {
    const s = store.get('kinan_locale', {}); const base = String(shopCfg.currency || 'usd').toUpperCase();
    const own = ['USD', 'EUR', 'GBP'].includes(s.cur) && (s.cur === base || shopCfg.fx?.rates?.[s.cur]) ? s.cur : null;
    const cc = country(); return own || (cc ? (shopCfg.currency_by_country || {})[cc] || 'USD' : base);
  };
  const fmt = (n, cur) => { try { return (Number(n) || 0).toLocaleString('en-US', { style: 'currency', currency: String(cur).toUpperCase() }).replace(/[\u200e\u200f\u061c]/g, ''); } catch { return `${(Number(n) || 0).toFixed(2)} ${String(cur).toUpperCase()}`; } };
  // Counts under the side icons: 999, 1.2K, 14.9K, 1.2M (Western digits)
  const countText = (n) => { n = Math.max(0, Number(n) || 0); if (n < 1000) return String(n); const [d, u] = n < 1e6 ? [1e3, 'K'] : [1e6, 'M']; const v = n / d; return `${v < 100 ? Math.floor(v * 10) / 10 : Math.floor(v)}${u}`; };
  const money = (n, cur) => {
    const base = String(shopCfg.fx?.base || shopCfg.currency || 'USD').toUpperCase(); const from = String(cur || base).toUpperCase();
    const to = displayCurrency(); const r = shopCfg.fx?.rates?.[to];
    if (from === base && to !== base && r) return fmt(Math.round(Number(n || 0) * r * 100) / 100, to);
    return fmt(n, from);
  };
  const Cart = {
    get() { const c = store.get('kinan_cart', []); return Array.isArray(c) ? c : []; },
    set(items) { store.set('kinan_cart', items); paintCart(); if (me && me.role === 'buyer') api('/api/buyer/cart', 'PUT', { items }).catch(() => {}); },
    add(item) { const c = Cart.get(); const ex = c.find((x) => x.listing_id === item.listing_id && x.mp_sku_id === item.mp_sku_id); if (ex) ex.qty = Math.min(999, ex.qty + item.qty); else c.push(item); Cart.set(c); },
    count() { return Cart.get().reduce((a, x) => a + (Number(x.qty) || 0), 0); }
  };
  function paintCart() { const el = $('#cart-link'); if (!el) return; const n = Cart.count(); el.innerHTML = ICON.cart + (n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : ''); }
  window.addEventListener('storage', (e) => { if (e.key === 'kinan_cart') paintCart(); });

  async function api(path, method = 'GET', body) {
    const headers = { Accept: 'application/json' }; const cc = country(); if (cc) headers['X-Kinan-Country'] = cc;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const err = new Error(data.error || `HTTP ${res.status}`); err.status = res.status; throw err; }
    return data;
  }
  /** The shop's variant label ("Red / XL"), so cart lines read the same as when added in the shop. */
  function variantLabel(props, fallback = 'Standard') {
    if (!props) return fallback;
    try {
      const j = JSON.parse(props);
      if (Array.isArray(j)) return j.map((x) => (typeof x === 'object' ? (x.value_name || x.value || Object.values(x).join(' ')) : x)).join(' / ') || fallback;
      if (j && typeof j === 'object') return Object.values(j).join(' / ') || fallback;
    } catch { /* plain text */ }
    return String(props).split(/[;,]/).map((x) => x.split(':').pop()).filter(Boolean).join(' / ') || fallback;
  }
  const catName = (id) => { const c = reelsCfg.categories.find((x) => x.id === id); return c ? (lang === 'ar' ? c.ar : t(c.en)) : id; };
  const title = (p) => (lang === 'ar' && p.title_ar) || p.title;

  // ---------- the viewer's taste: guests keep it on this device (the server stores nothing for them) ----------
  const WEIGHTS = { purchase: 12, add_to_cart: 6, save: 4.5, open_product_sheet: 4, share: 3.5, like: 3, watch_complete: 2.5, replay: 2, fast_skip: -1.5, not_interested: -8 };
  const guest = () => ({ personalized: true, interests: [], cats: {}, not_interested: [], liked: [], ...store.get('kinan_reels_sig', {}) });
  // Sent with each feed request. The server reads at most 6000 characters of it and ignores a longer one completely, so
  // only what the feed uses goes along: no likes, and the latest 150 "not interested".
  function guestForFeed() {
    const { personalized, interests, cats, not_interested: no } = guest();
    return { personalized, interests, cats, not_interested: no.slice(-150) };
  }
  function guestApply(type, product) {
    const g = guest(); const now = Date.now(); const w = WEIGHTS[type];
    if (w && g.personalized !== false && product?.category) {
      const cur = g.cats[product.category]; const old = cur ? cur[0] * Math.pow(0.5, (now - cur[1]) / (14 * 864e5)) : 0;
      g.cats[product.category] = [Math.max(-60, Math.min(120, Math.round((old + w) * 100) / 100)), now];
    }
    if (type === 'not_interested') g.not_interested = [...g.not_interested.filter((x) => x !== product.id), product.id].slice(-300);
    if (type === 'like') g.liked = [...g.liked.filter((x) => x !== product.id), product.id].slice(-300);
    if (type === 'unlike') g.liked = g.liked.filter((x) => x !== product.id);
    store.set('kinan_reels_sig', g);
  }
  let queue = [];
  function track(type, product) {
    if (!product) return;
    if (!me) guestApply(type, product);
    if (me) { queue.push({ type, listing_id: product.id }); if (queue.length >= 12) flush(); }
  }
  function flush(beacon = false) {
    if (!queue.length || !me) return;
    const events = queue.splice(0, 50);
    if (beacon && navigator.sendBeacon) { navigator.sendBeacon('/api/reels/events', new Blob([JSON.stringify({ events })], { type: 'application/json' })); return; }
    api('/api/reels/events', 'POST', { events }).catch(() => {});
  }
  setInterval(() => flush(), 5000);
  addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(true); pauseAll(); } else if (active) play(active); });

  // ---------- feed ----------
  const feedEl = $('#feed');
  let query = ''; // search words; empty = the normal feed
  let mode = 'for_you'; let items = []; let loading = false; let more = true; let active = null; const seed = Math.floor(Math.random() * 1e9);
  const seenKey = 'kinan_reels_seen';
  const seen = () => store.get(seenKey, []).slice(-400);
  const markSeen = (id) => { const s = seen().filter((x) => x !== id); s.push(id); store.set(seenKey, s.slice(-400)); };
  const startId = (() => { const m = new URLSearchParams(location.search).get('r'); return m && /^r?_?[\w-]{3,40}$/.test(m) ? m.replace(/^r_/, '') : null; })();
  let started = false;

  async function load() {
    if (loading || !more) return; loading = true;
    try {
      // A search shows every match, including reels already watched
      const q = new URLSearchParams({ seen: [...(query ? [] : seen()), ...items.map((x) => x.product.id)].slice(-400).join(','), seed: String(seed), limit: '8' });
      if (query) q.set('q', query);
      if (mode === 'deals') q.set('deals', '1');
      if (!me) q.set('sig', JSON.stringify(guestForFeed()));
      if (startId && !started) q.set('start', startId);
      const cc = country(); if (cc) q.set('country', cc);
      const out = await api('/api/reels/feed?' + q);
      started = true;
      if (out.enabled === false) { showEmpty('Reels are paused', 'New products appear here as soon as they go live in the shop.'); more = false; return; }
      const have = new Set(items.map((x) => x.product.id));
      const fresh = (out.items || []).filter((x) => !have.has(x.product.id));
      if (query && out.cycled) { more = false; if (!items.length) showEmpty(t('No reels match “%s”', query), 'Try other words, or clear the search.'); return; }
      if (out.cycled && fresh.length && items.length) toast(t('You have seen everything — here they are again.'));
      more = !!out.more && fresh.length > 0;
      if (!items.length && !fresh.length && query) { showEmpty(t('No reels match “%s”', query), 'Try other words, or clear the search.'); return; }
      if (!items.length && !fresh.length) { showEmpty(mode === 'deals' ? 'No deals right now' : 'No reels right now', 'New products appear here as soon as they go live in the shop.'); return; }
      $('#loading')?.remove(); $('.empty', feedEl)?.remove();
      for (const it of fresh) { items.push(it); feedEl.append(renderReel(it)); }
    } catch {
      if (!items.length) showEmpty('Reels could not load. Check your connection.', '', true);
    } finally { loading = false; }
  }
  /** No reels: one shared 3D object, what happened and the way on. */
  function showEmpty(head, body, retry = false) {
    const art = retry ? ['offline', 288, 205] : ['search', 288, 287];
    $('#loading')?.remove(); feedEl.innerHTML = `<section class="empty" role="status"><img class="art" src="/assets/obj-${art[0]}.webp" width="${art[1]}" height="${art[2]}" alt="" decoding="async"><h2>${esc(t(head))}</h2>${body ? `<p>${esc(t(body))}</p>` : ''}<div class="row">${retry ? `<button class="btn primary" id="retry">${esc(t('Try again'))}</button>` : ''}<a class="btn ghost" href="/shop">${esc(t('Open the shop'))}</a></div></section>`;
    $('#retry')?.addEventListener('click', () => { more = true; feedEl.innerHTML = `<div class="loading" id="loading"><span class="spinner"></span></div>`; load(); });
  }

  const likedSet = () => new Set((me ? likedServer : guest().liked) || []);
  let likedServer = [];
  let savedIds = new Set();
  let followIds = new Set(); // shops the signed-in shopper follows

  function renderReel(it) {
    const p = it.product; const imgs = p.images.length ? p.images : [];
    const el = document.createElement('section');
    el.className = `reel ${it.template}`; el.dataset.id = p.id; el.setAttribute('aria-roledescription', 'reel'); el.setAttribute('aria-label', title(p));
    const groups = (p.option_groups || []).slice(0, 3);
    const specs = it.template === 'quick_specs' && groups.length ? `<div class="specs" aria-hidden="true">${groups.map((g) => `<span>${esc(g.values?.length > 1 ? `${g.values.length} × ${g.name}` : g.name)}</span>`).join('')}</div>` : '';
    const drop = it.template === 'discount_drop' && p.deal?.pct ? `<div class="drop" aria-hidden="true"><bdi>−${Math.round(p.deal.pct)}%</bdi></div>` : '';
    const liked = likedSet().has(p.id); const saved = savedIds.has(p.id);
    // Server counts are signed-in likes; a guest's own like lives on this device, so it is added here
    const c = it.counts || { likes: 0, saves: 0, shares: 0 };
    el._counts = { likes: c.likes + (!me && liked ? 1 : 0), saves: c.saves, shares: c.shares };
    const tag = (s) => `#${String(s || '').trim().replace(/\s+/g, '_')}`;
    const desc = p.category ? tag(catName(p.category)) : '';
    el.innerHTML = `
      <div class="backdrop" style="background-image:url('${esc(imgs[0] || '')}')"></div>
      <div class="stage" style="--dur:${imgs.length > 1 ? 2.8 : 6}s">
        ${imgs.map((u, i) => `<div class="slide ${i % 2 ? 'alt' : ''} ${i === 0 ? 'on' : ''}"${i < 2 ? ` style="--bg:url('${esc(u)}')"` : ''}><img src="${i < 2 ? esc(u) : ''}" data-src="${esc(u)}" alt="${i === 0 ? esc(title(p)) : ''}" ${i ? 'loading="lazy"' : ''} decoding="async"></div>`).join('')}
        <div class="shade"></div>
        <div class="bars" aria-hidden="true">${imgs.map((_, i) => `<i class="${i === 0 ? 'now' : ''}"><b></b></i>`).join('')}</div>
        ${drop}${specs}
        <div class="pause-ind" aria-hidden="true"><span>${ICON.pause}</span></div>
        <div class="rail">
          ${p.shop?.id ? `<div class="avatar-wrap"><a class="shop-avatar" href="/shop#/s/${encodeURIComponent(p.shop.id)}" aria-label="${esc(t('Open %s', p.shop.name || ''))}">${p.shop.logo ? `<img src="${esc(p.shop.logo)}" alt="" loading="lazy">` : `<span aria-hidden="true">${esc(String(p.shop.name || '?').trim().charAt(0).toUpperCase())}</span>`}</a><button type="button" class="follow" data-shop="${esc(p.shop.id)}" aria-pressed="${followIds.has(p.shop.id)}" aria-label="${esc(t(followIds.has(p.shop.id) ? 'Following %s' : 'Follow %s', p.shop.name || ''))}">${followIds.has(p.shop.id) ? ICON.check : ICON.plus}</button></div>` : ''}
          <button type="button" class="like" aria-pressed="${liked}" aria-label="${esc(t('Like'))}"><span class="ic">${ICON.heart}</span><b class="n" dir="ltr">${countText(el._counts.likes)}</b></button>
          <button type="button" class="save" aria-pressed="${saved}" aria-label="${esc(t('Save'))}"><span class="ic">${ICON.save}</span><b class="n" dir="ltr">${countText(el._counts.saves)}</b></button>
          <button type="button" class="share" aria-label="${esc(t('Share'))}"><span class="ic">${ICON.share}</span><b class="n" dir="ltr">${countText(el._counts.shares)}</b></button>
          <button type="button" class="nope" aria-label="${esc(t('Not interested'))}"><span class="ic">${ICON.nope}</span></button>
          <button type="button" class="flag" aria-label="${esc(t('Report'))}"><span class="ic">${ICON.flag}</span></button>
        </div>
        <div class="info">
          ${p.shop?.name ? `<p class="who">${p.shop.id ? `<a href="/shop#/s/${encodeURIComponent(p.shop.id)}" aria-label="${esc(t('Open %s', p.shop.name))}"><bdi>${esc(p.shop.name)}</bdi></a>` : `<bdi>${esc(p.shop.name)}</bdi>`}</p>` : ''}
          <h2 dir="auto">${esc(title(p))}</h2>
          ${desc ? `<p class="tags">${esc(desc)}</p>` : ''}
        </div>
        <div class="card">
          <div class="priceline"><span class="price"><bdi dir="ltr">${esc(money(p.min_price, p.currency))}</bdi></span>${p.was_min_price ? `<span class="was"><bdi dir="ltr">${esc(money(p.was_min_price, p.currency))}</bdi></span>` : ''}${p.taxes_included ? `<button type="button" class="ddp" title="${esc(t('Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.'))}" aria-label="${esc(t('Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.'))}">DDP</button>` : ''}</div>
          <button type="button" class="btn buy">${esc(t('Buy'))}</button>
          <button type="button" class="btn addcart" aria-label="${esc(t('Add to cart'))}" title="${esc(t('Add to cart'))}">${ICON.cart}<b aria-hidden="true">+</b></button>
        </div>
      </div>`;
    wireReel(el, it);
    observer.observe(el);
    return el;
  }

  // ---------- playback ----------
  const players = new WeakMap();
  function play(el) {
    if (!el || document.hidden) return;
    const st = players.get(el) || { i: 0, loops: 0, timer: null, started: Date.now(), paused: false, completed: false };
    players.set(el, st);
    if (st.paused) return;
    el.classList.add('playing'); el.classList.remove('paused');
    const slides = $$('.slide', el); const bars = $$('.bars i', el);
    const dur = slides.length > 1 ? 2800 : 6000;
    for (const img of $$('img[data-src]', el)) if (!img.getAttribute('src')) { img.src = img.dataset.src; img.parentNode.style.setProperty('--bg', `url('${img.dataset.src.replace(/'/g, '%27')}')`); }
    clearTimeout(st.timer);
    const step = () => {
      st.timer = setTimeout(() => {
        if (slides.length > 1) {
          bars[st.i]?.classList.replace('now', 'done');
          slides[st.i].classList.remove('on');
          st.i = (st.i + 1) % slides.length;
          if (st.i === 0) { loopDone(el, st); bars.forEach((b) => b.classList.remove('done')); }
          slides[st.i].classList.add('on'); bars[st.i]?.classList.add('now');
          restartAnim(slides[st.i]); restartAnim(bars[st.i]?.firstElementChild);
        } else { loopDone(el, st); restartAnim(slides[0]); restartAnim(bars[0]?.firstElementChild); }
        step();
      }, dur);
    };
    step();
  }
  function restartAnim(node) { if (!node) return; node.style.animation = 'none'; void node.offsetWidth; node.style.animation = ''; }
  function loopDone(el, st) {
    const it = itemOf(el); if (!it) return;
    st.loops += 1;
    if (st.loops === 1 && !st.completed) { st.completed = true; track('watch_complete', it.product); }
    else if (st.loops === 2) track('replay', it.product);
  }
  function stop(el) { const st = players.get(el); if (st) clearTimeout(st.timer); el.classList.remove('playing'); }
  function pauseAll() { for (const el of $$('.reel.playing')) stop(el); }
  function togglePause(el) {
    const st = players.get(el) || {}; st.paused = !st.paused; players.set(el, st);
    if (st.paused) { stop(el); el.classList.add('paused'); toast(t('Paused'), 900); } else { el.classList.remove('paused'); play(el); }
  }
  const itemOf = (el) => items.find((x) => x.product.id === el?.dataset.id);

  let enteredAt = 0;
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRatio >= 0.6) {
        if (active && active !== e.target) leave(active);
        active = e.target; enteredAt = Date.now();
        play(active); markSeen(active.dataset.id);
        prefetch(active);
        const idx = items.findIndex((x) => x.product.id === active.dataset.id);
        if (idx >= items.length - 3) load();
        if (startId && idx === 0) history.replaceState(null, '', '/reels');
      }
    }
  }, { threshold: [0, 0.6, 1] });
  function leave(el) {
    stop(el);
    const it = itemOf(el); const dwell = Date.now() - enteredAt;
    if (it && dwell < 1500 && !(players.get(el)?.completed)) track('fast_skip', it.product);
  }
  function prefetch(el) {
    let n = el.nextElementSibling; let k = 0;
    while (n && k < 2) { for (const img of $$('img[data-src]', n).slice(0, 2)) { const i = new Image(); i.src = img.dataset.src; } n = n.nextElementSibling; k += 1; }
  }

  // ---------- actions on a reel ----------
  function wireReel(el, it) {
    const p = it.product; const stage = $('.stage', el);
    let lastTap = 0; let holdTimer = null; let held = false;
    stage.addEventListener('pointerdown', (e) => { if (e.target.closest('button, a, .card')) return; held = false; holdTimer = setTimeout(() => { held = true; const st = players.get(el); if (st && !st.paused) { stop(el); el.classList.add('paused'); } }, 450); });
    stage.addEventListener('pointerup', (e) => {
      clearTimeout(holdTimer);
      if (e.target.closest('button, a, .card')) return;
      if (held) { el.classList.remove('paused'); const st = players.get(el); if (st) st.paused = false; play(el); return; }
      const now = Date.now();
      if (now - lastTap < 300) { lastTap = 0; clearTimeout(stage._single); if (!likedSet().has(p.id)) setLike(el, p, true); heartPop(stage, e); return; }
      lastTap = now; stage._single = setTimeout(() => togglePause(el), 300);
    });
    stage.addEventListener('pointercancel', () => clearTimeout(holdTimer));
    $('.like', el).addEventListener('click', () => setLike(el, p, !likedSet().has(p.id)));
    $('.save', el).addEventListener('click', () => setSave(el, p));
    $('.share', el).addEventListener('click', () => { bump(el, 'share', 'shares', 1); share(p); });
    $('.follow', el)?.addEventListener('click', () => toggleFollow(p.shop));
    $('.nope', el).addEventListener('click', () => notInterested(el, it));
    $('.flag', el).addEventListener('click', () => report(it.product));
    $('.card .buy', el).addEventListener('click', () => quickBuy(it, 'buy'));
    $('.card .addcart', el).addEventListener('click', () => quickBuy(it, 'add'));
  }
  function heartPop(stage, e) {
    const r = stage.getBoundingClientRect(); const h = document.createElement('div'); h.className = 'heart-pop'; h.innerHTML = ICON.heart;
    h.style.left = `${e.clientX - r.left}px`; h.style.top = `${e.clientY - r.top}px`; stage.append(h); setTimeout(() => h.remove(), 850);
  }
  function bump(el, cls, key, by) {
    el._counts[key] = Math.max(0, el._counts[key] + by);
    const n = $(`.${cls} .n`, el); if (n) n.textContent = countText(el._counts[key]);
  }
  function setLike(el, p, on) {
    if ($('.like', el).getAttribute('aria-pressed') !== String(on)) bump(el, 'like', 'likes', on ? 1 : -1);
    $('.like', el).setAttribute('aria-pressed', String(on));
    if (me) likedServer = on ? [...likedServer.filter((x) => x !== p.id), p.id] : likedServer.filter((x) => x !== p.id);
    track(on ? 'like' : 'unlike', p);
  }
  /** Follow or unfollow a shop; every reel of that shop on the page updates. */
  async function toggleFollow(shop) {
    if (!me) { toast(t('Sign in to follow shops'), 4000, { href: '/shop#/signin/%2Freels', label: t('Sign in') }); return; }
    const on = !followIds.has(shop.id);
    try {
      await api(`/api/buyer/follows/${encodeURIComponent(shop.id)}`, on ? 'POST' : 'DELETE');
      if (on) followIds.add(shop.id); else followIds.delete(shop.id);
      paintFollow(shop);
      toast(t(on ? 'Following' : 'Unfollowed'));
    } catch (e) { toast(e.message); }
  }
  function paintFollow(shop) {
    const on = followIds.has(shop.id);
    for (const b of $$('.follow', feedEl)) {
      if (b.dataset.shop !== shop.id) continue;
      b.setAttribute('aria-pressed', String(on)); b.innerHTML = on ? ICON.check : ICON.plus;
      b.setAttribute('aria-label', t(on ? 'Following %s' : 'Follow %s', shop.name || ''));
    }
  }
  async function setSave(el, p) {
    if (!me) { toast(t('Sign in to save products'), 4000, { href: '/shop#/signin/%2Freels', label: t('Sign in') }); return; }
    const on = !savedIds.has(p.id);
    try {
      await api(`/api/buyer/wishlist/${encodeURIComponent(p.id)}`, on ? 'POST' : 'DELETE');
      if (on) savedIds.add(p.id); else savedIds.delete(p.id);
      bump(el, 'save', 'saves', on ? 1 : -1);
      $('.save', el).setAttribute('aria-pressed', String(on)); toast(t(on ? 'Saved' : 'Removed from saved'));
      if (on) track('save', p);
    } catch (e) { toast(e.message); }
  }
  async function share(p) {
    const url = `${location.origin}/reels?r=${encodeURIComponent(p.id)}`;
    track('share', p);
    try { if (navigator.share) { await navigator.share({ title: title(p), url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); toast(t('Link copied')); } catch { prompt('', url); }
  }
  /** The same form as in the shop, loaded on the first tap (route-report.js). */
  async function report(p) {
    pauseAll();
    try {
      const { openReport } = await import(document.body.dataset.report);
      if (await openReport({ kind: 'reel', id: p.id, t, api })) toast(t('Thank you. Our team will check it.'));
    } catch { toast(t('Could not connect. Try again.')); }
    if (active) play(active);
  }
  function notInterested(el, it) {
    track('not_interested', it.product);
    const next = el.nextElementSibling;
    toast(t('We will show you fewer reels like this'), 5000, { label: t('Undo'), onClick: () => { /* the choice is kept short-term; showing it again is enough */ el.hidden = false; } });
    el.hidden = true; stop(el);
    if (next) next.scrollIntoView({ behavior: 'smooth' }); else load();
  }

  // ---------- quick buy (same cart as the shop) ----------
  function addToCart(p, sku, qty) {
    const skus = p.skus || [];
    Cart.add({ listing_id: p.id, mp_sku_id: sku.mp_sku_id, qty, title: p.title, shop_id: p.shop?.id, direct: p.fulfillment === 'direct', props: skus.length > 1 ? variantLabel(sku.props) : '', price: sku.price, currency: p.currency, image: sku.image || p.images[0] || null });
    track('add_to_cart', p);
  }
  const addedToast = () => toast(t('Added to your cart'), 5000, { href: '/shop#/cart', label: t('View cart') });
  function quickBuy(it, mode = 'add') {
    const p = it.product;
    const groups = p.option_groups || [];
    const skus = p.skus || [];
    const inStock = skus.filter((s) => s.in_stock);
    if (!groups.length && inStock.length === 1) {
      addToCart(p, inStock[0], 1);
      if (mode === 'buy') { flush(true); location.href = '/shop#/cart'; } else addedToast();
      return;
    }
    track('open_product_sheet', p);
    let sku = skus.find((s) => s.in_stock) || null; let pick = sku?.pick ? [...sku.pick] : []; let qty = 1;
    const match = () => groups.length ? skus.find((s) => s.pick && s.pick.every((v, i) => v === pick[i])) : (skus.length === 1 ? skus[0] : sku);
    const node = sheet(`
      <h2 class="sr" id="qb-title" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${esc(title(p))}</h2>
      <div class="qb-head"><img id="qb-img" src="${esc(p.images[0] || '')}" alt=""><div class="stack" style="gap:6px"><div class="title" dir="auto">${esc(title(p))}</div><div class="price" id="qb-price"></div></div></div>
      <div id="qb-opts"></div>
      <h3>${esc(t('Quantity'))}</h3>
      <div class="qty"><button type="button" id="qm" aria-label="−">−</button><output id="qv" aria-live="polite">1</output><button type="button" id="qp" aria-label="+">+</button></div>
      ${p.taxes_included ? `<div class="ddp-note"><span class="ddp">DDP</span><span>${esc(t('Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.'))}</span></div>` : '<div style="height:14px"></div>'}
      <p class="hint" id="qb-note" role="status"></p>
      <div class="qb-actions"><button type="button" class="btn ${mode === 'buy' ? 'buy' : 'quiet'}" id="qb-now">${esc(t('Buy now'))}</button><button type="button" class="btn ${mode === 'buy' ? 'quiet' : 'buy'}" id="qb-add">${esc(t('Add to cart'))}</button></div>`, 'qb-title');
    node.closest('.sheet').classList.add('compact');
    const paint = () => {
      sku = match() || null;
      const ok = !!(sku && sku.in_stock);
      $('#qb-price', node).innerHTML = `<bdi dir="ltr">${esc(money(sku ? sku.price : p.min_price, p.currency))}</bdi>`;
      if (sku?.image) $('#qb-img', node).src = sku.image;
      $('#qv', node).textContent = String(qty);
      $('#qb-add', node).disabled = !ok; $('#qb-now', node).disabled = !ok;
      $('#qb-note', node).textContent = !sku ? t('Choose an option') : !sku.in_stock ? t('Sold out') : '';
      $('#qb-opts', node).innerHTML = groups.map((g, gi) => `<h3>${esc(t('Choose %s', t(g.name)))}</h3><div class="opts" role="group" aria-label="${esc(g.name)}">${(g.values || []).map((o) => {
        const v = typeof o === 'object' ? o.value : o;
        const avail = skus.some((s) => s.pick && s.pick[gi] === v && s.in_stock);
        return `<button type="button" class="opt" data-g="${gi}" data-v="${esc(v)}" aria-pressed="${pick[gi] === v}" ${avail ? '' : 'disabled'}>${esc(v)}</button>`;
      }).join('')}</div>`).join('');
      for (const b of $$('.opt', node)) b.onclick = () => { pick[Number(b.dataset.g)] = b.dataset.v; qty = 1; paint(); };
    };
    $('#qm', node).onclick = () => { qty = Math.max(1, qty - 1); paint(); };
    $('#qp', node).onclick = () => { qty = Math.min(qty + 1, Math.max(1, sku?.stock || 1), 999); paint(); };
    const add = () => {
      if (!sku || !sku.in_stock) return false;
      addToCart(p, sku, qty); return true;
    };
    $('#qb-add', node).onclick = () => { if (add()) { closeSheet(); addedToast(); } };
    $('#qb-now', node).onclick = () => { if (add()) { flush(true); location.href = '/shop#/cart'; } };
    paint();
  }

  // ---------- sheets ----------
  let lastFocus = null;
  function sheet(html, labelId) {
    closeSheet(); lastFocus = document.activeElement; pauseAll();
    const layer = $('#layer');
    layer.innerHTML = `<div class="scrim" id="scrim"><div class="sheet" role="dialog" aria-modal="true" ${labelId ? `aria-labelledby="${labelId}"` : ''}><button type="button" class="close" aria-label="${esc(t('Close'))}">${ICON.close}</button><div class="grab" aria-hidden="true"></div>${html}</div></div>`;
    const sc = $('#scrim'); const sh = $('.sheet', sc);
    sc.addEventListener('click', (e) => { if (e.target === sc) closeSheet(); });
    $('.close', sh).onclick = closeSheet;
    setTimeout(() => (sh.querySelector('button:not(.close), a, [tabindex]') || $('.close', sh)).focus(), 30);
    return sh;
  }
  function closeSheet() {
    const layer = $('#layer'); if (!layer.innerHTML) return;
    layer.innerHTML = ''; if (lastFocus?.focus) lastFocus.focus();
    if (active) play(active);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#layer').innerHTML) { closeSheet(); return; }
    if ($('#layer').innerHTML || $('dialog[open]') || /input|textarea|select/i.test(e.target.tagName)) return;
    if (['ArrowDown', 'j', 'PageDown'].includes(e.key)) { e.preventDefault(); active?.nextElementSibling?.scrollIntoView({ behavior: 'smooth' }); }
    if (['ArrowUp', 'k', 'PageUp'].includes(e.key)) { e.preventDefault(); active?.previousElementSibling?.scrollIntoView({ behavior: 'smooth' }); }
    if (e.key === ' ' && active && e.target === document.body) { e.preventDefault(); togglePause(active); }
    if (e.key.toLowerCase() === 'l' && active) { const it = itemOf(active); if (it) setLike(active, it.product, !likedSet().has(it.product.id)); }
  });

  function toast(msg, ms = 2600, action = null) {
    const el = $('#toast'); el.hidden = false;
    el.innerHTML = `<span>${esc(msg)}</span>${action ? (action.href ? `<a href="${esc(action.href)}">${esc(action.label)}</a>` : `<a href="#" id="toast-act">${esc(action.label)}</a>`) : ''}`;
    if (action?.onClick) $('#toast-act').onclick = (e) => { e.preventDefault(); action.onClick(); el.hidden = true; };
    clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------- first run: interests (R0) ----------
  function onboarding(force = false) {
    if (!force && store.get('kinan_reels_onboarded', false)) return Promise.resolve();
    const cats = reelsCfg.categories.filter((c) => c.count > 0);
    if (!cats.length) return Promise.resolve();
    return new Promise((resolve) => {
      const chosen = new Set(me ? prefs.interests || [] : guest().interests || []);
      const node = sheet(`<h2 id="ob-title">${esc(t('What do you like?'))}</h2><p>${esc(t('Pick at least 3 so your first reels fit you. You can change this any time in Reels settings.'))}</p>
        <div class="cats" role="group" aria-labelledby="ob-title">${cats.map((c) => `<button type="button" class="cat" data-c="${esc(c.id)}" aria-pressed="${chosen.has(c.id)}"><b>${esc(lang === 'ar' ? c.ar : c.en)}</b><small>${esc(t('%s reels', c.count))}</small></button>`).join('')}</div>
        <p class="hint" id="ob-count" role="status"></p>
        <p class="hint">${esc(t(me ? 'Your choices are kept with your Kinan account. You can turn the personal feed off or reset it in Reels settings.' : 'Your choices stay on this device until you sign in; then they are kept with your Kinan account.'))}</p>
        <div class="stack"><button type="button" class="btn primary" id="ob-go">${esc(t('Continue'))}</button><button type="button" class="btn quiet" id="ob-skip">${esc(t('Skip'))}</button></div>`, 'ob-title');
      const count = () => { $('#ob-count', node).textContent = t('%s selected', chosen.size); };
      for (const b of $$('.cat', node)) b.onclick = () => { if (chosen.has(b.dataset.c)) chosen.delete(b.dataset.c); else chosen.add(b.dataset.c); b.setAttribute('aria-pressed', String(chosen.has(b.dataset.c))); count(); };
      count();
      const done = async (save) => {
        store.set('kinan_reels_onboarded', true);
        if (save) {
          const interests = [...chosen];
          if (me) { try { prefs = await api('/api/reels/prefs', 'PUT', { interests }); } catch { /* keep going */ } } else { const g = guest(); g.interests = interests; store.set('kinan_reels_sig', g); }
        }
        closeSheet(); resolve(save);
      };
      $('#ob-go', node).onclick = () => done(true);
      $('#ob-skip', node).onclick = () => done(false);
    });
  }

  // ---------- Reels settings (R8b) ----------
  let prefs = { personalized: true, interests: [], liked: [] };
  function settings() {
    const personal = me ? prefs.personalized !== false : guest().personalized !== false;
    const interests = me ? prefs.interests || [] : guest().interests || [];
    const node = sheet(`<h2 id="st-title">${esc(t('Reels settings'))}</h2>
      <div class="who">${me ? `<a class="face" href="/shop#/account" aria-label="${esc(t('Account'))}">${esc(String(me.name || me.email || 'K').trim().charAt(0).toUpperCase())}${me.avatar ? `<img src="${esc(me.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</a>` : ''}<p>${esc(me ? t('Signed in as %s', me.name || me.email || '') : t('Guest: your choices stay on this device.'))}</p></div>
      <div class="switch"><div class="txt"><b>${esc(t('Personal feed'))}</b><small>${esc(t('Reels follow what you watch, like and buy. Off: newest reels and deals first.'))}</small></div>
        <button type="button" class="toggle" role="switch" id="st-personal" aria-checked="${personal}" aria-label="${esc(t('Personal feed'))}"></button></div>
      <h3>${esc(t('Language'))}</h3>${window.KinanSettings.picker()}
      <h3>${esc(t('Your interests'))}</h3><p>${interests.length ? interests.map((c) => esc(catName(c))).join(' · ') : '—'}</p>
      <div class="stack"><button type="button" class="btn quiet" id="st-edit">${esc(t('Edit interests'))}</button></div>
      <h3>${esc(t('Reset my feed'))}</h3><p>${esc(t('This clears what Reels learned about you and your interests.'))}</p>
      <button type="button" class="danger-link" id="st-reset">${esc(t('Reset my feed'))}</button>
      <p class="hint" style="margin-top:14px">${esc(t('One Kinan account opens Kinan Shop, Reels and the other Kinan apps.'))}</p>
      <div class="stack">${me ? '' : `<a class="btn primary" href="/shop#/signin/%2Freels">${esc(t('Sign in'))}</a><a class="btn quiet" href="/shop#/signup/%2Freels">${esc(t('Create account'))}</a>`}<a class="btn quiet" href="/shop#/cart">${esc(t('Cart'))}${Cart.count() ? ` (${Cart.count()})` : ''}</a><a class="btn quiet" href="/shop">${esc(t('Open the shop'))}</a>${installPrompt ? `<button type="button" class="btn primary" id="st-install">${esc(t('Install KINAN Reels'))}</button>` : ''}</div>`, 'st-title');
    $('#st-personal', node).onclick = async (e) => {
      const on = e.currentTarget.getAttribute('aria-checked') !== 'true'; e.currentTarget.setAttribute('aria-checked', String(on));
      if (me) { try { prefs = await api('/api/reels/prefs', 'PUT', { personalized: on }); } catch (err) { toast(err.message); } } else { const g = guest(); g.personalized = on; store.set('kinan_reels_sig', g); }
      refresh();
    };
    $('#st-edit', node).onclick = async () => { closeSheet(); await onboarding(true); refresh(); };
    $('#st-reset', node).onclick = async () => {
      if (!confirm(t('This clears what Reels learned about you and your interests.'))) return;
      if (me) { try { prefs = await api('/api/reels/prefs/reset', 'POST'); } catch (err) { toast(err.message); return; } } else { const g = guest(); store.set('kinan_reels_sig', { personalized: g.personalized }); }
      store.del(seenKey); store.del('kinan_reels_onboarded'); closeSheet(); toast(t('Your feed was reset')); refresh();
    };
    $('#st-install', node)?.addEventListener('click', async () => { installPrompt.prompt(); installPrompt = null; closeSheet(); });
  }
  $('#settings-btn').addEventListener('click', settings);

  // ---------- search: product name, category or shop ----------
  function setQuery(v) {
    query = String(v || '').trim().slice(0, 80);
    const bar = $('#searchbar'); bar.hidden = !query;
    $('#search-edit').textContent = query; $('#search-clear').innerHTML = ICON.close; $('#search-clear').setAttribute('aria-label', t('Clear search'));
    document.body.classList.toggle('searching', !!query);
    refresh();
  }
  function search() {
    const cats = (reelsCfg.categories || []).filter((c) => c.count > 0).slice(0, 12);
    const node = sheet(`<h2 id="sr-title">${esc(t('Search reels'))}</h2>
      <form class="search-form" id="sr-form" role="search"><input type="search" id="sr-q" enterkeyhint="search" autocomplete="off" maxlength="80" value="${esc(query)}" placeholder="${esc(t('Search products, categories or shops'))}" aria-label="${esc(t('Search reels'))}"><button type="submit" class="btn primary">${esc(t('Search'))}</button></form>
      ${cats.length ? `<h3>${esc(t('Categories'))}</h3><div class="chips">${cats.map((c) => `<button type="button" class="chip" data-q="${esc(lang === 'ar' ? c.ar : c.en)}">${esc(lang === 'ar' ? c.ar : c.en)}</button>`).join('')}</div>` : ''}`, 'sr-title');
    const input = $('#sr-q', node); setTimeout(() => input.focus(), 50);
    $('#sr-form', node).onsubmit = (e) => { e.preventDefault(); closeSheet(); setQuery(input.value); };
    for (const b of $$('.chip', node)) b.onclick = () => { closeSheet(); setQuery(b.dataset.q); };
  }
  $('#search-btn').addEventListener('click', search);
  $('#search-edit').addEventListener('click', search);
  $('#search-clear').addEventListener('click', () => setQuery(''));
  let installPrompt = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });

  function refresh() {
    pauseAll(); items = []; more = true; active = null;
    feedEl.innerHTML = `<div class="loading" id="loading" role="status"><span class="spinner" aria-hidden="true"></span><span>${esc(t('Loading reels…'))}</span></div>`;
    feedEl.scrollTop = 0; load();
  }
  for (const b of $$('#tabs button')) b.addEventListener('click', () => {
    if (b.dataset.feed === mode) return;
    mode = b.dataset.feed; for (const x of $$('#tabs button')) x.setAttribute('aria-pressed', String(x === b)); refresh();
  });

  // ---------- start: the shop's session is Reels' session ----------
  (async () => {
    paintCart();
    const [meRes, cfgRes, rc] = await Promise.all([
      api('/api/me').catch(() => null), api('/api/config/public').catch(() => null), api('/api/reels/config').catch(() => null)
    ]);
    if (cfgRes) shopCfg = cfgRes; if (rc) reelsCfg = rc;
    const u = meRes && meRes.id ? meRes : null;
    if (u && u.role === 'buyer') {
      me = u;
      // Guest choices made on this device join the account once
      const g = store.get('kinan_reels_sig', null);
      if (g && (Object.keys(g.cats || {}).length || (g.interests || []).length || (g.liked || []).length || (g.not_interested || []).length || g.personalized === false)) {
        try { prefs = await api('/api/reels/sync', 'POST', { signals: g }); store.del('kinan_reels_sig'); } catch { /* try again next time */ }
      } else { prefs = await api('/api/reels/prefs').catch(() => prefs); }
      likedServer = prefs.liked || [];
      api('/api/buyer/follows').then((f) => { followIds = new Set(f.shops || []); const seen = new Set(); for (const it of items) if (it.product.shop && !seen.has(it.product.shop.id)) { seen.add(it.product.shop.id); paintFollow(it.product.shop); } }).catch(() => {});
      api('/api/buyer/wishlist').then((w) => { savedIds = new Set((Array.isArray(w) ? w : w.items || []).map((x) => x.listing_id || x.id).filter(Boolean)); for (const el of $$('.reel')) $('.save', el)?.setAttribute('aria-pressed', String(savedIds.has(el.dataset.id))); }).catch(() => {});
    }
    if (reelsCfg.enabled === false) { showEmpty('Reels are paused', 'New products appear here as soon as they go live in the shop.'); return; }
    if (!startId) await onboarding();
    load();
  })();
})();
