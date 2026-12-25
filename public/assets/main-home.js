/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* kinan.shop main page: live products, departments, search and the cart count, from the same API as /shop.
   Names and prices are written as text, never as HTML. Without this script every link on the page still works. */
(() => {
  const box = document.getElementById('home-products'); if (!box) return;
  const grid = document.getElementById('home-grid'), chips = document.getElementById('home-chips'), more = document.getElementById('home-more'), note = document.getElementById('home-note');
  const ar = document.documentElement.lang === 'ar'; const t = (en, arabic) => (ar ? arabic : en);
  const PAGE = 24;
  const stored = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  let cfg = {}, dept = '', offset = 0, seq = 0;

  // The same country and currency rules as the shop (Locale and money in core.js)
  const country = () => { const v = stored('kinan_country'); return v && v.code !== 'LY' && /^[A-Z]{2}$/.test(v.code) ? v.code : ''; };
  function currency() {
    const base = String(cfg.currency || 'USD').toUpperCase(), s = stored('kinan_locale') || {}, rates = cfg.fx?.rates || {};
    if (s.v === 2 && ['USD', 'EUR', 'GBP'].includes(s.cur) && (s.cur === base || rates[s.cur])) return s.cur;
    return country() ? (cfg.currency_by_country || {})[country()] || 'USD' : base;
  }
  function money(n, cur) {
    const base = String(cfg.fx?.base || cfg.currency || 'USD').toUpperCase(), from = String(cur || base).toUpperCase(), to = currency(), rate = cfg.fx?.rates?.[to];
    const [value, code] = from === base && to !== base && rate ? [Math.round(Number(n || 0) * rate * 100) / 100, to] : [Number(n) || 0, from];
    try { return value.toLocaleString('en-US', { style: 'currency', currency: code }); } catch { return `${value.toFixed(2)} ${code}`; }
  }
  /** The supplier's own small copy of a photo (see sized() in common.js). */
  function small(u) {
    try {
      const h = new URL(u, location.href).hostname;
      if (/(^|\.)(alicdn\.com|aliexpress-media\.com)$/.test(h) && /\.(jpe?g|png|webp)$/i.test(u)) return `${u}_350x350q75.jpg_.webp`;
      if (/(^|\.)cjdropshipping\.com$/.test(h) && !u.includes('?')) return `${u}?x-oss-process=image/resize,w_350,m_lfit/format,webp/quality,q_80`;
    } catch { /* keep the original */ }
    return u;
  }

  function card(p) {
    const a = el('a', 'hp-card'); a.href = `/shop#/p/${encodeURIComponent(p.id)}`;
    const ph = el('span', 'hp-photo'), src = (p.images || [])[0];
    if (src) {
      const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.width = 350; i.height = 350;
      i.onerror = () => { if (i.src !== src && !i.dataset.full) { i.dataset.full = '1'; i.src = src; } else i.remove(); };
      i.src = small(src); ph.append(i);
    }
    if (p.deal?.pct) { const off = el('bdi', 'hp-deal', `−${p.deal.pct}%`); off.dir = 'ltr'; ph.append(off); }
    const name = el('span', 'hp-name', (ar && p.title_ar) || p.title || ''); name.dir = 'auto';
    const price = el('bdi', 'hp-price', money(p.delivered_price ?? p.min_price, p.currency)); price.dir = 'ltr';
    const ship = !country() ? t('Product price · shipping excluded', 'سعر المنتج دون الشحن') : p.delivered_price != null ? t('Incl. shipping', 'يشمل الشحن') : t('+ shipping', '+ الشحن');
    a.append(ph, name, price, el('span', 'hp-ship', ship));
    if (p.shop?.name) { const s = el('bdi', 'hp-shop', p.shop.name); a.append(s); }
    return a;
  }

  const get = async (path) => { const r = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const configured = get('/api/config/public').then((c) => { cfg = c || {}; }).catch(() => {});

  async function load(append) {
    const mine = ++seq; if (!append) offset = 0;
    more.disabled = true; note.textContent = ''; box.setAttribute('aria-busy', 'true');
    if (!append) grid.replaceChildren(...Array.from({ length: 12 }, () => el('span', 'hp-skeleton')));
    try {
      const q = new URLSearchParams({ view: 'card', sort: 'new', limit: PAGE, offset, ...(dept ? { collection: dept } : {}), ...(country() ? { country: country() } : {}) });
      const [d] = await Promise.all([get(`/api/catalog?${q}`), configured]);
      if (mine !== seq) return;
      const items = d.items || []; const cards = items.map(card);
      if (append) grid.append(...cards); else grid.replaceChildren(...cards);
      if (append && cards[0]) cards[0].focus({ preventScroll: true });
      offset += items.length;
      more.hidden = !items.length || offset >= Number(d.total || 0);
      if (!offset) note.textContent = t('No products here right now.', 'لا توجد منتجات هنا الآن.');
    } catch {
      if (mine !== seq) return;
      if (!append) grid.replaceChildren();
      more.hidden = false; note.textContent = t('Products did not load. Check your connection, then try again.', 'لم يتم تحميل المنتجات. تحقق من الاتصال ثم حاول مجددًا.');
    } finally {
      if (mine === seq) { more.disabled = false; more.textContent = offset || !note.textContent ? t('Show more products', 'عرض منتجات أكثر') : t('Try again', 'حاول مجددًا'); box.removeAttribute('aria-busy'); }
    }
  }
  more.onclick = () => load(offset > 0);

  configured.then(() => {
    const depts = (cfg.collections || []).filter((c) => c.kind === 'department'); if (!depts.length) return;
    chips.replaceChildren(...[{ id: '', name: 'All', name_ar: 'الكل' }, ...depts].map((d) => {
      const b = el('button', 'hp-chip', (ar && d.name_ar) || d.name); b.type = 'button'; b.setAttribute('aria-pressed', String(d.id === dept));
      b.onclick = () => { dept = d.id; for (const x of chips.children) x.setAttribute('aria-pressed', String(x === b)); load(false); };
      return b;
    }));
    chips.hidden = false;
  });

  const search = document.getElementById('home-search');
  search.onsubmit = (e) => { e.preventDefault(); const q = search.elements.q.value.trim(); location.href = q ? `/shop#/search/${encodeURIComponent(q)}` : '/shop'; };

  const badge = document.getElementById('home-cart-count');
  const count = () => { const c = stored('kinan_cart'); const n = Array.isArray(c) ? c.reduce((a, x) => a + (Number(x.qty) || 0), 0) : 0; badge.textContent = n > 99 ? '99+' : n; badge.hidden = !n; };
  let place = country(); count();
  window.addEventListener('storage', count);
  window.addEventListener('pageshow', (e) => { if (!e.persisted) return; count(); if (country() !== place) { place = country(); load(false); } });
  load(false);
})();
