/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan shared UI components (shop update spec v1, section C).
   Every template escapes untrusted values with esc(); numbers and prices are isolated in <bdi dir="ltr">.
   Works as a classic script (window.KinanUI) and under Node (module.exports) for unit tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KinanUI = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
  const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => ESC[c]);
  const attrs = (o) => Object.entries(o || {}).filter(([, v]) => v !== false && v != null)
    .map(([k, v]) => (v === true ? ` ${esc(k)}` : ` ${esc(k)}="${esc(v)}"`)).join('');

  // Latin digits in Arabic too (matches common.js), so prices read the same in both languages.
  const locale = (lang) => (lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB');
  function formatMoney(amount, currency, lang) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return '';
    try {
      return new Intl.NumberFormat(locale(lang), { style: 'currency', currency: currency || 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
    } catch (_) { return `${n.toFixed(2)} ${esc(currency || '')}`.trim(); }
  }

  const T = {
    en: { from: 'From', save: 'Save', soldOut: 'Sold out', wishAdd: 'Save to wishlist', wishRemove: 'Remove from wishlist', close: 'Close', help: 'Help', ask: 'Ask Kinan', wa: 'WhatsApp' },
    ar: { from: 'من', save: 'وفّر', soldOut: 'نفدت الكمية', wishAdd: 'أضف إلى المفضّلة', wishRemove: 'أزل من المفضّلة', close: 'إغلاق', help: 'مساعدة', ask: 'اسأل Kinan', wa: 'واتساب' }
  };
  const t = (lang, k) => (T[lang] || T.en)[k] || T.en[k];

  // 1. Button
  function renderButton({ label = '', variant = 'primary', type = 'button', action, disabled, loading, icon, iconEnd, dirIcon, ariaLabel, cls = '' } = {}) {
    const ico = (s) => (s ? `<span class="kn-btn__ico${dirIcon ? ' kn-dir-icon' : ''}" aria-hidden="true">${esc(s)}</span>` : '');
    return `<button${attrs({ type, class: `kn-btn kn-btn--${variant}${cls ? ' ' + cls : ''}`, 'data-action': action, disabled: !!disabled || !!loading, 'aria-busy': loading ? 'true' : null, 'aria-label': ariaLabel })}>`
      + `${ico(icon)}${label ? `<span class="kn-btn__label">${esc(label)}</span>` : ''}${ico(iconEnd)}${loading ? '<span class="kn-btn__spin" aria-hidden="true"></span>' : ''}</button>`;
  }

  // 2. Price — the old price and saving appear only for a real server-side discount.
  function renderPrice(p = {}, { lang = 'en' } = {}) {
    const price = Number(p.price);
    const was = Number(p.compareAt);
    const real = Number.isFinite(price) && Number.isFinite(was) && was > price && price >= 0;
    const pct = real ? Math.round((1 - price / was) * 100) : 0;
    const now = formatMoney(price, p.currency, lang);
    return `<div class="kn-price${real ? ' kn-price--sale' : ''}">`
      + (p.from ? `<span class="kn-price__from">${esc(t(lang, 'from'))}</span> ` : '')
      + `<bdi dir="ltr" class="kn-price__now kn-num">${esc(now)}</bdi>`
      + (real ? ` <bdi dir="ltr" class="kn-price__was kn-num"><s>${esc(formatMoney(was, p.currency, lang))}</s></bdi>` : '')
      + (pct >= 1 ? ` <span class="kn-badge kn-badge--marigold"><bdi dir="ltr">-${pct}%</bdi></span>` : '')
      + (p.note ? `<span class="kn-price__note">${esc(p.note)}</span>` : '')
      + '</div>';
  }

  // 4. Badge
  const BADGES = ['neutral', 'jade', 'marigold', 'ok', 'warn', 'bad', 'info'];
  const renderBadge = (text, variant = 'neutral', cls = '') => `<span class="kn-badge kn-badge--${BADGES.includes(variant) ? variant : 'neutral'}${cls ? ' ' + esc(cls) : ''}">${esc(text)}</span>`;

  // 3. Product card
  function renderCard(p = {}, { lang = 'en', saved = false } = {}) {
    const id = encodeURIComponent(String(p.id ?? ''));
    const out = p.available === false;
    return `<article class="kn-card${out ? ' is-out' : ''}" data-product-id="${esc(p.id)}">`
      + `<a class="kn-card__media" href="#/p/${esc(id)}" aria-label="${esc(p.title)}">`
      + `<img src="${esc(p.image)}" alt="${esc(p.title)}" width="400" height="500" loading="lazy" decoding="async">`
      + (out ? renderBadge(t(lang, 'soldOut'), 'neutral', 'kn-card__badge') : p.badge ? renderBadge(p.badge, 'marigold', 'kn-card__badge') : '')
      + '</a>'
      + `<button type="button" class="kn-card__wish" aria-pressed="${saved ? 'true' : 'false'}" aria-label="${esc(t(lang, saved ? 'wishRemove' : 'wishAdd'))}"><span class="kn-icon" aria-hidden="true">${saved ? '♥' : '♡'}</span></button>`
      + '<div class="kn-card__body">'
      + `<a class="kn-card__title" href="#/p/${esc(id)}">${esc(p.title)}</a>`
      + renderPrice(p, { lang })
      + '<div class="kn-card__meta">'
      + (Number(p.reviewCount) > 0 ? `<span class="kn-rating">★ <bdi dir="ltr">${esc(p.rating)}</bdi> (<bdi dir="ltr">${esc(String(p.reviewCount))}</bdi>)</span>` : '')
      + (p.etaShort ? `<span class="kn-card__eta">${esc(p.etaShort)}</span>` : '')
      + '</div></div></article>';
  }

  // 5. Chip
  const renderChip = ({ label, key, active = false, count } = {}) =>
    `<button type="button" class="kn-chip${active ? ' is-active' : ''}" aria-pressed="${active ? 'true' : 'false'}" data-filter="${esc(key)}">${esc(label)}${count ? ` <span class="kn-chip__n"><bdi dir="ltr">${esc(String(count))}</bdi></span>` : ''}</button>`;

  // 6. Field — LTR types (email, phone, url, postcode, tracking) get dir="ltr".
  const LTR_TYPES = ['email', 'tel', 'url', 'number'];
  function renderField({ id, name, label, type = 'text', value = '', hint, error, dir, autocomplete, required, inputmode } = {}) {
    const d = dir || (LTR_TYPES.includes(type) ? 'ltr' : null);
    const desc = [hint ? `${id}-hint` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || null;
    return `<div class="kn-field${error ? ' has-error' : ''}">`
      + `<label class="kn-field__label" for="${esc(id)}">${esc(label)}</label>`
      + `<input${attrs({ id, name: name || id, type, class: 'kn-field__input', dir: d, value, autocomplete, inputmode, required: !!required, 'aria-invalid': error ? 'true' : null, 'aria-describedby': desc })}>`
      + (hint ? `<p class="kn-field__hint" id="${esc(id)}-hint">${esc(hint)}</p>` : '')
      + (error ? `<p class="kn-field__err" id="${esc(id)}-err" role="alert">${esc(error)}</p>` : '')
      + '</div>';
  }

  // 7. Trust cluster — rows are plain text lines; empty rows are skipped.
  const TRUST_ICONS = { delivery: '🚚', returns: '↩', duty: '🧾', payment: '🔒' };
  function renderTrustCluster({ heading = '', rows = [] } = {}) {
    const li = rows.filter((r) => r && r.text).map((r) => `<li class="kn-trust-cluster__row${r.action ? ' has-action' : ''}"><span class="kn-trust-cluster__ico" aria-hidden="true">${esc(TRUST_ICONS[r.kind] || '•')}</span><span>${esc(r.text)}</span>${r.action ? ` <button type="button" class="kn-link" data-action="${esc(r.action)}">${esc(r.actionLabel || '')}</button>` : ''}</li>`).join('');
    return `<ul class="kn-trust-cluster" aria-label="${esc(heading)}">${li}</ul>`;
  }

  // 8. Drawer (markup); bodyHtml/footerHtml must already be built from escaped templates.
  const renderDrawer = ({ id, title, bodyHtml = '', footerHtml = '', lang = 'en' } = {}) =>
    `<div class="kn-drawer" id="${esc(id)}" role="dialog" aria-modal="true" aria-labelledby="${esc(id)}-title" hidden>`
    + '<div class="kn-drawer__scrim" data-close></div><div class="kn-drawer__panel" tabindex="-1">'
    + `<header class="kn-drawer__head"><h2 id="${esc(id)}-title">${esc(title)}</h2><button type="button" class="kn-btn kn-btn--icon kn-btn--ghost" data-close aria-label="${esc(t(lang, 'close'))}">×</button></header>`
    + `<div class="kn-drawer__body">${bodyHtml}</div>${footerHtml ? `<footer class="kn-drawer__foot">${footerHtml}</footer>` : ''}</div></div>`;

  // 9. Journey
  const STATES = ['done', 'current', 'todo', 'problem'];
  const renderJourney = ({ ariaLabel = '', steps = [] } = {}) =>
    `<ol class="kn-journey" aria-label="${esc(ariaLabel)}">${steps.map((s) => {
      const st = STATES.includes(s.state) ? s.state : 'todo';
      return `<li class="kn-journey__step is-${st}"${st === 'current' ? ' aria-current="step"' : ''}><span class="kn-journey__dot" aria-hidden="true"></span><span class="kn-journey__label">${esc(s.label)}</span>${s.date && st !== 'todo' ? `<time class="kn-journey__date"${s.datetime ? ` datetime="${esc(s.datetime)}"` : ''}>${esc(s.date)}</time>` : ''}</li>`;
    }).join('')}</ol>`;

  // 10. Skeleton card (same box as kn-card to avoid layout shift)
  const renderSkeletonCard = () => '<div class="kn-card kn-skel" aria-hidden="true"><div class="kn-skel__box kn-skel__media"></div><div class="kn-skel__box kn-skel__line"></div><div class="kn-skel__box kn-skel__line kn-skel__line--short"></div></div>';
  const renderSkeletonGrid = (n = 6) => Array.from({ length: Math.max(0, Math.min(48, n | 0)) }, renderSkeletonCard).join('');

  // 11. Empty / error / offline
  // `art` is a shared 3D object: the NAME of /assets/obj-NAME.webp, or one of the older pictures in ART.
  const ART = {
    cart: ['home3d-cart', 190, 209],
    home: ['home3d-home', 190, 189],
    tech: ['home3d-tech', 164, 201],
    beauty: ['home3d-beauty', 196, 167],
    kids: ['home3d-kids', 203, 199],
    fashion: ['home3d-fashion', 206, 186],
    pets: ['home3d-pets', 218, 169],
    parcel: ['obj-parcel', 288, 217],
    heart: ['obj-heart', 288, 248],
    wallet: ['obj-wallet', 288, 258],
    points: ['obj-points', 288, 275],
    search: ['obj-search', 288, 287],
    bell: ['obj-bell', 275, 288],
    offline: ['obj-offline', 288, 205],
    pay: ['obj-pay', 274, 288],
    pack: ['obj-pack', 288, 200],
    van: ['obj-van', 288, 161],
    door: ['obj-door', 244, 288],
    paid: ['obj-paid', 288, 288],
    booked: ['obj-booked', 288, 259],
    waiting: ['obj-waiting', 195, 288],
    payfail: ['obj-payfail', 288, 237],
    addproduct: ['obj-addproduct', 273, 288],
    identity: ['obj-identity', 288, 220],
    payout: ['obj-payout', 288, 283],
    neworder: ['obj-neworder', 282, 288],
    store: ['obj-store', 288, 257],
    scale: ['obj-scale', 288, 258],
    label: ['obj-label', 288, 266],
    shelf: ['obj-shelf', 216, 288],
    inspect: ['obj-inspect', 288, 245],
    partners: ['obj-partners', 288, 228],
    download: ['obj-download', 181, 288],
    catalogue: ['obj-catalogue', 288, 279],
    support: ['obj-support', 288, 250],
    kitchen: ['obj-kitchen', 288, 189],
    garden: ['obj-garden', 213, 288],
    sports: ['obj-sports', 288, 237],
    phone: ['obj-phone', 249, 288],
    car: ['obj-car', 288, 212],
    toys: ['obj-toys', 288, 254],
    tools: ['obj-tools', 288, 206],
    office: ['obj-office', 282, 288],
    health: ['obj-health', 281, 288],
    travel: ['obj-travel', 197, 288],
    party: ['obj-party', 288, 256],
    gaming: ['obj-gaming', 288, 233],
    motorcycle: ['obj-motorcycle', 257, 288],
    autoparts: ['obj-autoparts', 285, 288],
    bikes: ['obj-bikes', 264, 187],
    fishing: ['obj-fishing', 288, 199],
    music: ['obj-music', 202, 288],
    security: ['obj-security', 241, 288],
    appliances: ['obj-appliances', 198, 288],
    hardware: ['obj-hardware', 262, 288]
  };
  // Each platform shows the objects in the colour of its own logo: /assets/obj-NAME-APP.webp (scripts/launch-scenes/objects.py).
  const TINTED = {
    seller: 'addproduct catalogue identity offline paid parcel partners payout search security waiting neworder store support van',
    ship: 'offline scale search booked van label waiting paid parcel support',
    warehouse: 'booked label offline pack search shelf van support waiting security',
    admin: 'bell booked inspect neworder offline security identity parcel payout search store support waiting van',
    reels: 'offline search waiting support van'
  };
  const artFile = (name, app) => (Object.prototype.hasOwnProperty.call(TINTED, app) && TINTED[app].split(' ').includes(name) ? `obj-${name}-${app}` : ART[name][0]);
  const renderArt = (name, app = typeof document === 'undefined' ? '' : document.documentElement.dataset.knApp) => {
    const a = Object.prototype.hasOwnProperty.call(ART, name) ? ART[name] : null;
    return a ? `<img class="kn-art" src="/assets/${artFile(name, app)}.webp" width="${a[1]}" height="${a[2]}" alt="" decoding="async">` : '';
  };
  const renderEmpty = ({ title, desc, icon = '', art = '', actionsHtml = '', role = 'status' } = {}) =>
    `<section class="kn-empty" role="${role === 'alert' ? 'alert' : 'status'}">${renderArt(art) || (icon ? `<div class="kn-empty__ico" aria-hidden="true">${esc(icon)}</div>` : '')}<h2 class="kn-empty__title">${esc(title)}</h2>${desc ? `<p class="kn-empty__desc">${esc(desc)}</p>` : ''}${actionsHtml ? `<div class="kn-empty__actions">${actionsHtml}</div>` : ''}</section>`;

  // 13. Page header: way back, title, one line of help and the page's own actions (actionsHtml is built from escaped templates).
  const renderPageHead = ({ title, desc, backHref, backLabel, actionsHtml = '' } = {}) =>
    `<header class="kn-head"><div class="kn-head__txt">${backHref ? `<a class="kn-head__back" href="${esc(backHref)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg><span>${esc(backLabel)}</span></a>` : ''}`
    + `<h1>${esc(title)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}</div>${actionsHtml ? `<div class="kn-head__acts">${actionsHtml}</div>` : ''}</header>`;

  // 13b. Band: the page's name on the brand colour with one 3D object beside it. metaHtml is built from escaped templates.
  const renderBand = ({ title, desc, art = '', metaHtml = '', role = '' } = {}) =>
    `<section class="k3-band kn-band"${role === 'status' ? ' role="status"' : ''}><div class="kn-band__txt"><h1>${esc(title)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}${metaHtml ? `<div class="kn-band__meta">${metaHtml}</div>` : ''}</div>${renderArt(art)}</section>`;

  // 14. Tables that become cards on phones: every cell learns the name of its column (CSS: .kn-stack in kinan-3d.css).
  // Tables without a heading row, with fewer than three columns, or with their own phone layout are left alone.
  function stackTable(table, tr = (x) => x) {
    if (table.matches('.mail-table, [data-no-stack]')) return false;
    const rows = Array.from(table.rows);
    const head = rows[0];
    if (!head || head.cells.length < 3 || !Array.from(head.cells).every((c) => c.tagName === 'TH')) return false;
    const names = Array.from(head.cells).map((c) => tr(c.textContent.replace(/[▲▼]/g, '').trim()));
    const role = (el, r) => { if (!el.hasAttribute('role')) el.setAttribute('role', r); }; // display:grid drops the table meaning
    table.classList.add('kn-stack'); role(table, 'table');
    head.classList.add('kn-stack__head'); role(head, 'row');
    Array.from(head.cells).forEach((c) => role(c, 'columnheader'));
    for (const row of rows.slice(1)) {
      role(row, 'row');
      let i = 0;
      for (const cell of Array.from(row.cells)) {
        role(cell, 'cell');
        const name = cell.colSpan > 1 ? '' : names[i] || '';
        if (cell.getAttribute('data-label') !== name) cell.setAttribute('data-label', name);
        i += cell.colSpan || 1;
      }
    }
    return true;
  }
  /** Keeps every table under `root` ready for phones, also those drawn later. */
  function watchTables(root, tr) {
    const apply = (tables) => tables.forEach((x) => stackTable(x, tr));
    apply(new Set(root.querySelectorAll('table')));
    new MutationObserver((changes) => {
      const found = new Set();
      for (const c of changes) {
        if (!c.addedNodes.length || c.target.nodeType !== 1) continue;
        const own = c.target.closest('table');
        if (own) found.add(own); else c.target.querySelectorAll('table').forEach((x) => found.add(x));
      }
      apply(found);
    }).observe(root, { childList: true, subtree: true });
  }

  // 12. FAB dock (assistant + WhatsApp in one button). Hidden on checkout/pay routes.
  const renderFabDock = ({ lang = 'en', whatsappUrl = '', assistant = true } = {}) =>
    '<div class="kn-fab-dock" data-state="closed"><div class="kn-fab-dock__menu" id="kn-fab-menu" hidden>'
    + (assistant ? `<button type="button" class="kn-fab-item" data-open-assistant><span aria-hidden="true">✨</span> ${esc(t(lang, 'ask'))}</button>` : '')
    + (/^https:\/\//.test(whatsappUrl) ? `<a class="kn-fab-item kn-fab-item--wa" href="${esc(whatsappUrl)}" target="_blank" rel="noopener">${esc(t(lang, 'wa'))}</a>` : '')
    + `</div><button type="button" class="kn-fab-dock__toggle" aria-expanded="false" aria-controls="kn-fab-menu" aria-label="${esc(t(lang, 'help'))}">?</button></div>`;
  const fabHiddenFor = (hash) => /^#\/(checkout|pay)(\/|$|\?)/.test(String(hash || ''));
  const fabRaisedFor = (hash) => /^#\/(p\/|cart(\/|$|\?))/.test(String(hash || ''));

  // ---- Behaviour (browser only; DOM objects are injected so it is testable) ----
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  function openDrawer(el, opener, doc, onClose) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!el || !d) return () => {};
    el.hidden = false;
    if (d.body && d.body.classList) d.body.classList.add('kn-lock');
    const items = () => Array.from(el.querySelectorAll(FOCUSABLE));
    const first = items()[0] || el.querySelector('.kn-drawer__panel');
    if (first && first.focus) first.focus();
    let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      el.hidden = true;
      if (d.body && d.body.classList) d.body.classList.remove('kn-lock');
      d.removeEventListener('keydown', onKey, true);
      el.removeEventListener('click', onClick);
      if (opener && opener.focus) opener.focus();
      if (onClose) onClose();
    };
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault && e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const f = items(); if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    function onClick(e) { if (e.target && e.target.closest && e.target.closest('[data-close]')) close(); }
    d.addEventListener('keydown', onKey, true);
    el.addEventListener('click', onClick);
    return close;
  }

  let toastTimer;
  function toast(message, { actionLabel, onAction, ms = 5000, doc } = {}) {
    const d = doc || document;
    let box = d.querySelector('.kn-toast');
    if (!box) { box = d.createElement('div'); box.className = 'kn-toast'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); d.body.appendChild(box); }
    box.innerHTML = `<span>${esc(message)}</span>${actionLabel ? `<button type="button" class="kn-toast__act">${esc(actionLabel)}</button>` : ''}`;
    box.hidden = false;
    const btn = box.querySelector('.kn-toast__act');
    if (btn && onAction) btn.addEventListener('click', () => { box.hidden = true; onAction(); }, { once: true });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, ms);
    return box;
  }

  function bindFabDock(dock, doc) {
    const d = doc || document;
    const btn = dock.querySelector('.kn-fab-dock__toggle');
    const menu = dock.querySelector('.kn-fab-dock__menu');
    const set = (open) => { dock.dataset.state = open ? 'open' : 'closed'; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', () => set(menu.hidden));
    menu.addEventListener('click', (e) => { if (e.target.closest('.kn-fab-item')) set(false); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { set(false); btn.focus(); } });
    const sync = () => { const h = (typeof location !== 'undefined' && location.hash) || ''; dock.hidden = fabHiddenFor(h); dock.classList.toggle('is-raised', fabRaisedFor(h)); if (dock.hidden) set(false); };
    if (typeof window !== 'undefined') window.addEventListener('hashchange', sync);
    sync();
    return set;
  }

  return { esc, formatMoney, renderButton, renderPrice, renderBadge, renderCard, renderChip, renderField, renderTrustCluster, renderDrawer, renderJourney, renderSkeletonCard, renderSkeletonGrid, renderEmpty, renderPageHead, renderBand, renderArt, stackTable, watchTables, renderFabDock, fabHiddenFor, fabRaisedFor, openDrawer, toast, bindFabDock };
});
