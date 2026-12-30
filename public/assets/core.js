/* Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE. */
/* Kinan Shop client app (moved verbatim out of shop.html; loaded as a classic script at the end of <body>, same order as before). */
// The platform owner has full access to every app: act as this app's role
const asMe = (u) => (u && u.owner ? { ...u, role: 'buyer' } : u);
const { $, $$, esc, date, plain, api, toast, ICONS, ORDER_STATUS, pill } = K;
/** Prices are shown in the customer's currency (USD, EUR or GBP by country), at the same rate they are charged. */
/** The real delivery time of a product to this country (checked when it was added), e.g. "5–7"; null if unknown. */
function realDays(p, country) {
  const d = p && p.ship_days; if (!d) return null;
  const cc = String(country || '').toUpperCase();
  const r = p.ship_days_exact ? d[cc] : cc === 'GB' ? (d.GB || d.EU) : (d.EU || d.GB);
  if (!r || !r[1]) return null;
  return r[0] && r[0] < r[1] ? `${r[0]}–${r[1]}` : String(r[1]);
}
function money(n, cur) {
  const base = String((cfg.fx && cfg.fx.base) || cfg.currency || 'USD').toUpperCase();
  const from = String(cur || base).toUpperCase();
  const to = Locale.get().currency; const r = cfg.fx && cfg.fx.rates && cfg.fx.rates[to];
  if (from === base && to !== base && r) return K.money(Math.round(Number(n || 0) * r * 100) / 100, to);
  return K.money(n, from);
}
K.offerInstall({ name: 'Kinan Shop', icon: '/assets/icon-192.png' });
let sessionReady;
let me = null, cfg = { currency: 'usd', shipping_flat: 0, payments: 'demo' };

// ---------- cart (kept on this device) ----------
const Cart = {
  get() { try { return JSON.parse(localStorage.getItem('kinan_cart') || '[]'); } catch { return []; } },
  set(items) { try { localStorage.setItem('kinan_cart', JSON.stringify(items)); } catch {} updateBadge(); Cart.sync(); },
  sync() { clearTimeout(Cart.t); Cart.t = setTimeout(() => { if (me && me.role === 'buyer') api('/api/buyer/cart', 'PUT', { items: Cart.get() }).catch(() => {}); }, 1500); },
  add(item) {
    const c = Cart.get(); const ex = c.find((x) => x.listing_id === item.listing_id && x.mp_sku_id === item.mp_sku_id);
    if (ex) ex.qty = Math.min(999, ex.qty + item.qty); else c.push(item);
    Cart.set(c);
  },
  count() { return Cart.get().reduce((a, x) => a + x.qty, 0); },
  // Carts saved before variant ids became public (v_…): ask the shop for the new id of each line (exact matches only)
  async migrate() {
    const c = Cart.get(); const old = c.filter((x) => x.mp_sku_id && !String(x.mp_sku_id).startsWith('v_'));
    if (!old.length) return;
    const map = new Map();
    for (let i = 0; i < old.length; i += 30) {
      const spec = old.slice(i, i + 30).map((x) => `${encodeURIComponent(x.listing_id)}~${encodeURIComponent(x.mp_sku_id)}`).join(',');
      try { const d = await api(`/api/catalog/lines?items=${encodeURIComponent(spec)}`); for (const y of d.items || []) if (y.exact) map.set(`${y.listing_id}|${y.requested}`, y.mp_sku_id); } catch { return; }
    }
    const out = [];
    for (const x of c) {
      const id = map.get(`${x.listing_id}|${x.mp_sku_id}`) || x.mp_sku_id;
      const ex = out.find((y) => y.listing_id === x.listing_id && y.mp_sku_id === id);
      if (ex) ex.qty = Math.min(999, ex.qty + x.qty); else out.push({ ...x, mp_sku_id: id });
    }
    Cart.set(out);
  }
};
const countryName = (c) => ((cfg.countries || []).find(([k]) => k === c) || [c, c])[1];
const savedAddress = () => { try { const address = JSON.parse(localStorage.getItem('kinan_addr') || '{}'); return address.country_code === 'LY' ? {} : address; } catch { return {}; } };

// ---------- where the customer is and which currency they read prices in ----------
const PIN_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
/** USD, EUR or GBP by country (decided by Kinan, the customer pays in it). */
const currencyFor = (country) => ((cfg.currency_by_country || {})[country] || 'USD');
// Where the phone is, from its time zone (more reliable than the language: an English phone in Malta says "en-US")
const TZ_COUNTRY = { Malta: 'MT', London: 'GB', Dublin: 'IE', Paris: 'FR', Berlin: 'DE', Busingen: 'DE', Madrid: 'ES', Ceuta: 'ES', Canary: 'ES', Rome: 'IT', Vatican: 'VA', San_Marino: 'SM',
  Amsterdam: 'NL', Brussels: 'BE', Luxembourg: 'LU', Vienna: 'AT', Zurich: 'CH', Lisbon: 'PT', Madeira: 'PT', Azores: 'PT', Athens: 'GR', Nicosia: 'CY', Famagusta: 'CY',
  Warsaw: 'PL', Prague: 'CZ', Bratislava: 'SK', Budapest: 'HU', Ljubljana: 'SI', Zagreb: 'HR', Bucharest: 'RO', Sofia: 'BG', Tallinn: 'EE', Riga: 'LV', Vilnius: 'LT',
  Helsinki: 'FI', Stockholm: 'SE', Copenhagen: 'DK', Oslo: 'NO', Reykjavik: 'IS', Monaco: 'MC', Andorra: 'AD', Gibraltar: 'GI', Belgrade: 'RS', Sarajevo: 'BA',
  Skopje: 'MK', Podgorica: 'ME', Tirane: 'AL', Chisinau: 'MD', Kyiv: 'UA', Kiev: 'UA', Istanbul: 'TR', Guernsey: 'GG', Jersey: 'JE', Isle_of_Man: 'IM',
  Riyadh: 'SA', Dubai: 'AE', Kuwait: 'KW', Qatar: 'QA', Bahrain: 'BH', Muscat: 'OM', Amman: 'JO', Beirut: 'LB', Cairo: 'EG', Casablanca: 'MA', Tunis: 'TN', Algiers: 'DZ',
  Toronto: 'CA', Vancouver: 'CA', Sydney: 'AU', Melbourne: 'AU', Auckland: 'NZ' };
function tzCountry() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const city = tz.split('/').pop();
    if (TZ_COUNTRY[city]) return TZ_COUNTRY[city];
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana)/.test(tz) || tz === 'Pacific/Honolulu') return 'US';
  } catch { /* old browser */ }
  return '';
}
/** The delivery country the customer confirmed (see DeliveryCountry below), or null. */
function confirmedCountry() { try { const v = JSON.parse(localStorage.getItem('kinan_country') || 'null'); return v && v.code !== 'LY' && /^[A-Z]{2}$/.test(v.code) ? v.code : null; } catch { return null; } }
const Locale = {
  get() {
    let s = {}; try { s = JSON.parse(localStorage.getItem('kinan_locale') || '{}'); } catch {}
    if (s.v !== 2) s = {}; // older versions saved a guess from the phone language (often "US"): guess again
    const country = confirmedCountry();
    // the currency chosen in Account (USD / EUR / GBP) wins over the country's
    const own = ['USD', 'EUR', 'GBP'].includes(s.cur) && (s.cur === String(cfg.currency || 'usd').toUpperCase() || (cfg.fx && cfg.fx.rates && cfg.fx.rates[s.cur])) ? s.cur : null;
    return { country, currency: own || (country ? currencyFor(country) : String(cfg.currency || 'USD').toUpperCase()), cur: own, chosen: Boolean(confirmedCountry()) };
  },
  set(v) { try { localStorage.setItem('kinan_locale', JSON.stringify({ ...Locale.get(), ...v, v: 2 })); } catch {} }
};
/** Prices are already shown in the customer's own currency: no second, approximate price any more. */
function localPrice() { return ''; }
/** The customer's full delivery address (kept on this phone, used at checkout). */
const hasAddress = () => { const a = savedAddress(); return Boolean(a.country_code && a.city && a.line1 && a.name && a.phone); };
/** Several delivery addresses; the chosen one is used for prices and checkout. Kept on the phone and in the account. */
const ADDR_KEYS = ['name', 'phone', 'country_code', 'city', 'line1', 'line2', 'postal_code', 'state', 'short_address', 'label'];
/** Saudi national short address: 4 letters and 4 digits. */
const isShortAddress = (v) => /^[A-Za-z]{4}\d{4}$/.test(String(v || '').replace(/[\s-]/g, ''));
const Book = {
  list() {
    try { const l = JSON.parse(localStorage.getItem('kinan_addrs') || '[]'); if (Array.isArray(l) && l.length) return l; } catch {}
    if (!hasAddress()) return [];
    // An address saved before the address book existed becomes its first entry
    const a = { ...savedAddress() }; if (!a.id) a.id = Book.newId();
    try { localStorage.setItem('kinan_addrs', JSON.stringify([a])); localStorage.setItem('kinan_addr', JSON.stringify(a)); } catch {}
    return [a];
  },
  newId: () => `adr_${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`,
  selectedId() { return savedAddress().id || null; },
  store(list, selected, { push = true } = {}) {
    const sel = list.find((a) => a.id === selected) || list[0] || null;
    try { localStorage.setItem('kinan_addrs', JSON.stringify(list)); localStorage.setItem('kinan_addr', JSON.stringify(sel ? { ...sel, country: countryName(sel.country_code) } : {})); } catch {}
    if (sel) Locale.set({ country: sel.country_code });
    if (push && me && me.role === 'buyer') api('/api/buyer/addresses', 'PUT', { addresses: list.map((a) => Object.fromEntries([['id', a.id], ...ADDR_KEYS.map((k) => [k, a[k] || ''])])), selected: sel ? sel.id : null }).catch(() => {});
    if (sel) api('/api/shipping/prepare', 'POST', { country_code: sel.country_code }).catch(() => {});
  },
  upsert(a) { const list = Book.list(); const id = a.id || Book.newId(); const i = list.findIndex((x) => x.id === id); const v = { ...(i >= 0 ? list[i] : {}), ...a, id }; if (i >= 0) list[i] = v; else list.push(v); Book.store(list.slice(-10), id); Book.follow(); return id; },
  select(id) { Book.store(Book.list(), id); Book.follow(); },
  /** The customer chose or saved an address in another country: that becomes the delivery country (quietly). */
  follow() { const c = savedAddress().country_code; if (c && c !== DeliveryCountry.get() && markets().some((m) => m.code === c)) DeliveryCountry.set(c, { quiet: true }); },
  remove(id) { const list = Book.list().filter((x) => x.id !== id); Book.store(list, Book.selectedId() === id ? list[0]?.id : Book.selectedId()); },
  /** Signed-in customers: addresses saved on another phone appear here too (and this phone's ones are kept). */
  async sync() {
    if (!me || me.role !== 'buyer') return;
    const r = await api('/api/buyer/addresses').catch(() => null); if (!r) return;
    const local = Book.list(); const same = (a, b) => a.id === b.id || (a.line1 === b.line1 && a.city === b.city && a.country_code === b.country_code);
    const merged = [...r.addresses, ...local.filter((l) => !r.addresses.some((x) => same(x, l)))].slice(0, 10);
    const cur = Book.selectedId(); const pick = merged.find((x) => x.id === cur)?.id || (local.length ? merged.find((x) => same(x, local.find((l) => l.id === cur) || {}))?.id : null) || r.selected;
    Book.store(merged, pick, { push: merged.length !== r.addresses.length || pick !== r.selected });
  }
};
const addrLine = (a) => [a.line1, a.line2, a.city, a.postal_code, countryName(a.country_code)].filter(Boolean).join(', ');
function addressDialog(after, { first = false, edit = null } = {}) {
  const a = edit ? { ...edit } : first || !Book.list().length ? { name: (me && me.name) || '', ...savedAddress() } : { name: (me && me.name) || '' }; if (!a.country_code) a.country_code = DeliveryCountry.get() || '';
  const d = document.createElement('dialog'); d.className = 'addrdlg';
  d.innerHTML = `<form class="stack" style="padding:20px;max-width:460px" novalidate><h2 style="margin:0">${edit ? 'Edit address' : first ? 'Where should we deliver?' : 'Delivery address'}</h2>
    <p class="muted" style="margin:0">Add your full address to see the exact price with shipping, in your currency. We keep it for checkout.</p>
    <label class="field">Country<select name="country_code" required autocomplete="country"><option value="">Choose…</option>${KinanLang.sortCountries(cfg.countries).map(([c, n]) => `<option value="${esc(c)}" ${c === a.country_code ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <div class="muted small" id="curnote"></div>
    <div class="grid-2"><label class="field">Full name<input name="name" required autocomplete="name" value="${esc(a.name || '')}"></label>
      <label class="field">Phone<input name="phone" type="tel" required autocomplete="tel" inputmode="tel" value="${esc(a.phone || '')}"></label></div>
    <label class="field">Address<input name="line1" required autocomplete="address-line1" placeholder="Street and number" value="${esc(a.line1 || '')}"></label>
    <label class="field">Apartment, building (optional)<input name="line2" autocomplete="address-line2" value="${esc(a.line2 || '')}"></label>
    <div class="grid-2"><label class="field">City<input name="city" required autocomplete="address-level2" value="${esc(a.city || '')}"></label>
      <label class="field">Postal code<input name="postal_code" autocomplete="postal-code" value="${esc(a.postal_code || '')}"></label></div>
    <label class="field">State / province (optional)<input name="state" autocomplete="address-level1" value="${esc(a.state || '')}"></label>
    <label class="field" data-sa hidden>Short address (Saudi Arabia)<input name="short_address" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="RRRD2929" dir="ltr" value="${esc(a.short_address || '')}"></label>
    <label class="field">Name for this address (optional)<input name="label" maxlength="40" placeholder="Home, Work…" value="${esc(a.label || '')}"></label>
    <div class="error" id="aerr"></div>
    <div class="row"><button class="btn" type="submit" style="flex:1">${edit || !first ? 'Save address' : 'Show price with shipping'}</button><button class="btn ghost" type="button" data-close>${first ? 'Later' : 'Cancel'}</button></div></form>`;
  document.body.append(d);
  const f = d.querySelector('form');
  const note = () => { const c = currencyFor(f.country_code.value); d.querySelector('#curnote').textContent = f.country_code.value ? `Prices and payment in ${({ USD: 'US dollars (USD)', EUR: 'euros (EUR)', GBP: 'pounds sterling (GBP)' })[c] || c}.` : ''; f.querySelector('[data-sa]').hidden = f.country_code.value !== 'SA'; };
  f.country_code.onchange = note; note();
  d.querySelector('[data-close]').onclick = () => { d.close(); d.remove(); };
  f.onsubmit = (e) => {
    e.preventDefault();
    const v = Object.fromEntries(['country_code', 'name', 'phone', 'line1', 'line2', 'city', 'postal_code', 'state', 'short_address', 'label'].map((k) => [k, f[k].value.trim()]));
    if (v.country_code !== 'SA') v.short_address = '';
    const miss = [['country_code', 'country'], ['name', 'full name'], ['phone', 'phone'], ['line1', 'address'], ['city', 'city']].filter(([k]) => !v[k]).map(([, t]) => t);
    if (miss.length) { d.querySelector('#aerr').textContent = `Please fill in: ${miss.join(', ')}`; return; }
    if (!/^\+?[0-9 ()-]{6,30}$/.test(v.phone)) { d.querySelector('#aerr').textContent = 'Check the phone number'; return; }
    if (v.short_address && !isShortAddress(v.short_address)) { d.querySelector('#aerr').textContent = 'Check the short address: 4 letters and 4 digits, for example RRRD2929'; return; }
    Book.upsert(edit ? { ...v, id: edit.id } : v);
    d.close(); d.remove(); renderLocaleChip(); if (after) after();
  };
  d.showModal();
}
function localeLabel() { const l = Locale.get(); const a = savedAddress(); if (!DeliveryCountry.get()) return esc(cs('field')); return `<span>${esc(hasAddress() ? `${a.city}, ${countryName(l.country)}` : countryName(l.country))}</span> · ${esc({ USD: '$ USD', EUR: '€ EUR', GBP: '£ GBP' }[l.currency] || l.currency)}`; }
function renderLocaleChip() { $$('.locchip').forEach((b) => { b.innerHTML = `${PIN_IC}<span>Deliver to</span> <b>${localeLabel()}</b>`; b.onclick = () => addressDialog(route); }); }

// ---------- delivery country: optional selector, header chip, change flow ----------
const CSTR = {
  title: ['Where should we deliver your order?', 'أين تريد استلام طلبك؟'],
  sub: ['We’ll show products that ship to your country.', 'نعرض المنتجات المتاحة للشحن إلى بلدك'],
  loc: ['Use my location', 'استخدام موقعي'],
  field: ['Delivery country', 'بلد التوصيل'],
  confirm: ['Confirm delivery country', 'تأكيد بلد التوصيل'],
  foot: ['You can change your country at any time.', 'يمكنك تغيير البلد في أي وقت'],
  empty: ['No products currently ship to this country.', 'لا توجد منتجات متاحة للشحن إلى هذا البلد حاليًا'],
  deliverTo: ['Deliver to', 'التوصيل إلى'],
  search: ['Search countries', 'ابحث عن بلد'],
  noMatch: ['No country matches your search.', 'لا يوجد بلد يطابق البحث'],
  locating: ['Finding your country…', 'جارٍ تحديد بلدك…'],
  denied: ['Location is off. Choose your country from the list.', 'الموقع غير مفعّل. اختر بلدك من القائمة'],
  failed: ['We couldn’t find your country. Choose it from the list.', 'تعذّر تحديد بلدك. اختره من القائمة'],
  outside: ['We don’t deliver to %s yet. Choose another country.', 'لا نوصل إلى %s حاليًا. اختر بلدًا آخر'],
  found: ['Is this right? We found: %s', 'هل هذا صحيح؟ وجدنا: %s'],
  suggested: ['Suggested', 'مقترح'],
  europe: ['Europe', 'أوروبا'], americas: ['North America', 'أمريكا الشمالية'], oceania: ['Oceania', 'أوقيانوسيا'], other: ['More countries', 'دول أخرى'],
  close: ['Close', 'إغلاق'],
  changeCountry: ['Change country', 'تغيير البلد'],
  unavailTitle: ['Not available in %s', 'غير متاح في %s'],
  why_unavailable: ['This product can’t be shipped to this country.', 'لا يمكن شحن هذا المنتج إلى هذا البلد.'],
  why_over_limit: ['Delivery to this country takes longer than we allow.', 'التوصيل إلى هذا البلد يستغرق أطول من المدة التي نسمح بها.'],
  why_pending_verification: ['We’re still checking delivery to this country.', 'ما زلنا نتحقق من التوصيل إلى هذا البلد.'],
  why_out_of_stock: ['This product is out of stock.', 'هذا المنتج غير متوفر حاليًا.'],
  why_market_not_open: ['We don’t sell to this country yet.', 'لا نبيع في هذا البلد بعد.'],
  why_not_available: ['This product is no longer available.', 'هذا المنتج لم يعد متاحًا.'],
  why_variant_not_found: ['This option is no longer available.', 'هذا الخيار لم يعد متاحًا.'],
  cartBlocked: ['Some items can’t be delivered to %s. Remove them or change the country to check out.', 'بعض المنتجات لا يمكن توصيلها إلى %s. احذفها أو غيّر البلد لإتمام الطلب.'],
  changed: ['Delivery country: %s', 'بلد التوصيل: %s'],
  productOnly: ['Product price · shipping excluded', 'سعر المنتج دون الشحن'],
  totalChanged: ['The total is now %s after we checked your address. Confirm to continue.', 'أصبح الإجمالي %s بعد التحقق من عنوانك. أكّد للمتابعة.'],
  confirmTotal: ['Confirm and continue', 'تأكيد ومتابعة'],
};
const cs = (k, arg) => { const [en, ar] = CSTR[k] || [k, k]; const v = KinanLang.lang === 'ar' ? ar : KinanLang.t(en); return arg === undefined ? v : v.replace('%s', arg); };
const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
const LOC_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>';
const SEARCH_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
const markets = () => (cfg.countries || []).map(([code, en, ar, region]) => ({ code, en, ar: ar || en, region: region || 'other' }));
const marketName = (code) => { const m = markets().find((x) => x.code === code); return m ? (KinanLang.lang === 'ar' ? m.ar : m.en) : code; };
/** The confirmed delivery country (a two-letter code, nothing personal) for the server, so a product page can
 *  arrive with its prices for that country already in it. */
function countryCookie(code) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = /^[A-Z]{2}$/.test(code || '') ? `kn_cc=${code}; Path=/; Max-Age=31536000; SameSite=Lax${secure}` : `kn_cc=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
}
const DeliveryCountry = {
  KEY: 'kinan_country',
  get: () => confirmedCountry(),
  /** Confirm a country: kept on this device (and the account), the catalogue reloads, the cart is checked again. */
  set(code, { quiet = false } = {}) {
    if (!markets().some((market) => market.code === code)) return;
    const prev = DeliveryCountry.get();
    try { localStorage.setItem(DeliveryCountry.KEY, JSON.stringify({ code, at: Date.now(), v: 1 })); } catch {}
    window.KinanCountry = code;
    countryCookie(code);
    Locale.set({ country: code });
    if (me && me.role === 'buyer' && me.delivery_country !== code) { me.delivery_country = code; api('/api/buyer/profile', 'PATCH', { delivery_country: code }).catch(() => {}); }
    api('/api/country/confirm', 'POST', { country: code }).catch(() => {});
    renderCountryChip(); renderLocaleChip();
    if (prev !== code && !quiet) { toast(cs('changed', marketName(code))); route(); }
  },
  /** Choices made before this feature (an explicit country, or the account's) count as confirmed. */
  migrate() {
    if (DeliveryCountry.get()) return;
    let old = {}; try { old = JSON.parse(localStorage.getItem('kinan_locale') || '{}'); } catch {}
    const known = (c) => markets().some((m) => m.code === c);
    const code = [me?.delivery_country, old.v === 2 && old.country, savedAddress().country_code].find(known);
    if (code && known(code)) { try { localStorage.setItem(DeliveryCountry.KEY, JSON.stringify({ code, at: Date.now(), v: 1, migrated: true })); } catch {} }
  }
};
function renderCountryChip() {
  const code = DeliveryCountry.get();
  $$('.cchip').forEach((b) => {
    b.innerHTML = code ? `${PIN_IC}<span>${esc(cs('deliverTo'))}</span> <b>${esc(marketName(code))}</b>${CHEV}` : `${PIN_IC}<b>${esc(cs('field'))}</b>${CHEV}`;
    b.setAttribute('aria-label', code ? `${cs('deliverTo')} ${marketName(code)}. ${cs('changeCountry')}` : cs('field'));
    b.onclick = () => countrySelector();
  });
}
/**
 * Open the country selector on demand, leaving the catalogue available until a choice is confirmed.
 * Searchable list (combobox + listbox), keyboard: arrows, Home/End, Enter; location only on request.
 */
function locateDeliveryCountry() {
  if (!navigator.geolocation) return Promise.reject(new Error('Location unavailable'));
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      api(`/api/geo/country?lat=${coords.latitude.toFixed(1)}&lon=${coords.longitude.toFixed(1)}`).then(resolve, reject);
    }, reject, { timeout: 10000, maximumAge: 600000 });
  });
}

function countrySelector() {
  document.querySelector('dialog.cdlg')?.remove();
  const all = markets();
  const guess = (() => { const t = tzCountry(); return all.some((m) => m.code === t) ? t : null; })();
  // the suggestion (this phone's time zone) is preselected; nothing is saved until the customer confirms
  let chosen = DeliveryCountry.get() || guess || null; let suggested = chosen; let active = -1; let shown = [];
  const ar = KinanLang.lang === 'ar';
  const d = document.createElement('dialog'); d.className = 'cdlg'; d.setAttribute('data-no-tr', ''); d.setAttribute('aria-labelledby', 'ctitle'); d.dir = ar ? 'rtl' : 'ltr';
  d.innerHTML = `<form method="dialog" novalidate>
    <div class="chead"><button type="button" class="cclose" aria-label="${esc(cs('close'))}">×</button>
      <div class="cemblem" aria-hidden="true">${PIN_IC}</div>
      <h2 id="ctitle">${esc(cs('title'))}</h2><p class="csub">${esc(cs('sub'))}</p></div>
    <div class="ctools">
      <button type="button" class="cloc" id="cloc">${LOC_IC}<span>${esc(cs('loc'))}</span></button>
      <div class="cstatus" id="cstatus" role="status" aria-live="polite"></div>
      <label class="cfield" for="cq">${esc(cs('field'))}</label>
      <div class="csearch">${SEARCH_IC}<input id="cq" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(cs('search'))}" role="combobox" aria-expanded="true" aria-controls="clist" aria-autocomplete="list"></div>
    </div>
    <ul class="clist" id="clist" role="listbox" aria-label="${esc(cs('field'))}"></ul>
    <div class="cfoot"><button class="btn" id="cok" type="button" disabled>${esc(cs('confirm'))}</button><p>${esc(cs('foot'))}</p></div>
  </form>`;
  document.body.append(d);
  const list = d.querySelector('#clist'); const q = d.querySelector('#cq'); const ok = d.querySelector('#cok'); const status = d.querySelector('#cstatus');
  const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[إأآا]/g, 'ا');
  const nameOf = (m) => (ar ? m.ar : m.en);
  const paint = () => {
    const term = norm(q.value.trim());
    const match = (m) => !term || norm(m.en).includes(term) || norm(m.ar).includes(term) || m.code.toLowerCase() === term;
    const order = ['europe', 'americas', 'oceania', 'other'];
    const sorted = all.filter(match).sort((a, b) => nameOf(a).localeCompare(nameOf(b), ar ? 'ar' : 'en'));
    const groups = [];
    if (!term && suggested) { const m = all.find((x) => x.code === suggested); if (m) groups.push(['suggested', [m]]); }
    for (const g of order) { const items = sorted.filter((m) => m.region === g); if (items.length) groups.push([g, items]); }
    shown = groups.flatMap(([, items]) => items);
    if (!shown.length) { list.innerHTML = `<li class="cnone" role="presentation">${esc(cs('noMatch'))}</li>`; q.removeAttribute('aria-activedescendant'); return; }
    let i = 0;
    list.innerHTML = groups.map(([g, items]) => `<li role="presentation" class="cgroup" aria-hidden="true">${esc(cs(g))}</li>${items.map((m) => { const id = `copt-${i++}`; return `<li id="${id}" role="option" class="copt" data-code="${m.code}" aria-selected="${m.code === chosen}"><span class="ccode">${m.code}</span><span class="cn">${esc(nameOf(m))}${ar ? '' : m.en !== m.ar ? '' : ''}</span><span class="tick" aria-hidden="true"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></span></li>`; }).join('')}`).join('');
    setActive(Math.max(0, shown.findIndex((m) => m.code === chosen)), false);
  };
  const setActive = (n, scroll = true) => {
    const opts = [...list.querySelectorAll('.copt')]; if (!opts.length) return;
    active = Math.max(0, Math.min(opts.length - 1, n));
    opts.forEach((o, k) => o.classList.toggle('active', k === active));
    q.setAttribute('aria-activedescendant', opts[active].id);
    if (scroll) opts[active].scrollIntoView({ block: 'nearest' });
  };
  const choose = (code) => {
    chosen = code; ok.disabled = !chosen;
    list.querySelectorAll('.copt').forEach((o) => o.setAttribute('aria-selected', String(o.dataset.code === chosen)));
    const m = all.find((x) => x.code === code); if (m) ok.textContent = `${cs('confirm')} · ${nameOf(m)}`;
  };
  list.addEventListener('click', (e) => { const o = e.target.closest('.copt'); if (o) { choose(o.dataset.code); setActive([...list.querySelectorAll('.copt')].indexOf(o), false); } });
  list.addEventListener('dblclick', (e) => { const o = e.target.closest('.copt'); if (o) { choose(o.dataset.code); done(); } });
  q.addEventListener('input', () => { paint(); setActive(0); });
  q.addEventListener('keydown', (e) => {
    const opts = [...list.querySelectorAll('.copt')];
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Home' && opts.length && !q.value) { e.preventDefault(); setActive(0); }
    else if (e.key === 'End' && opts.length && !q.value) { e.preventDefault(); setActive(opts.length - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); const o = opts[active]; if (o) { if (chosen === o.dataset.code) done(); else choose(o.dataset.code); } }
  });
  // Location: asked only when the customer taps the button; the country is suggested, not chosen for them
  let locSeq = 0;
  d.querySelector('#cloc').onclick = () => {
    const btn = d.querySelector('#cloc'); const seq = ++locSeq;
    status.className = 'cstatus'; status.textContent = cs('locating'); btn.setAttribute('aria-busy', 'true');
    const fail = (key, arg) => { if (seq !== locSeq) return; btn.removeAttribute('aria-busy'); status.className = 'cstatus err'; status.textContent = cs(key, arg); q.focus(); };
    locateDeliveryCountry().then((r) => {
        if (seq !== locSeq) return;
        if (!r.country) return fail(r.detected ? 'outside' : 'failed', r.detected ? (new Intl.DisplayNames([KinanLang.lang], { type: 'region' }).of(r.detected) || r.detected) : undefined);
        btn.removeAttribute('aria-busy'); suggested = all.some((market) => market.code === r.country) ? r.country : null; if (!suggested) return fail('failed'); q.value = ''; paint(); choose(r.country);
        status.className = 'cstatus'; status.textContent = cs('found', marketName(r.country)); ok.focus();
    }).catch((err) => fail(err?.code === 1 ? 'denied' : 'failed'));
  };
  const done = () => { if (!chosen) return; const code = chosen; d.close(); d.remove(); DeliveryCountry.set(code); };
  ok.onclick = done;
  d.querySelector('.cclose').onclick = () => { d.close(); d.remove(); };
  d.addEventListener('cancel', () => d.remove());
  paint(); choose(chosen); ok.disabled = !chosen;
  d.showModal(); setTimeout(() => q.focus(), 30);
  return d;
}

const OPT_AR = { color: 'اللون', colour: 'اللون', size: 'المقاس', style: 'النمط', type: 'النوع', model: 'الموديل', material: 'الخامة', capacity: 'السعة', length: 'الطول', option: 'الخيار', pattern: 'النقشة', specification: 'المواصفات', specs: 'المواصفات', quantity: 'الكمية', 'shoe size': 'مقاس الحذاء', 'plug type': 'نوع القابس' };
function optName(n) { const k = String(n || '').trim(); return KinanLang.lang === 'ar' ? OPT_AR[k.toLowerCase()] || k : k; }
function variantLabel(props, fallback = 'Standard') {
  if (!props) return fallback;
  try {
    const j = JSON.parse(props);
    if (Array.isArray(j)) return j.map((x) => (typeof x === 'object' ? (x.value_name || x.value || Object.values(x).join(' ')) : x)).join(' / ') || fallback;
    if (j && typeof j === 'object') return Object.values(j).join(' / ') || fallback;
  } catch {}
  return String(props).split(/[;,]/).map((p) => p.split(':').pop()).filter(Boolean).join(' / ') || fallback;
}
const noImg = `<div class="noimg">${ICONS.box}</div>`;
const STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';
const stars = (r, n) => r ? `<span class="stars" title="${r} / 5">${STAR}<b>${r}</b>${n !== undefined ? `<span class="muted">(${n})</span>` : ''}</span>` : '';
const WA = '<svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>';
const HEART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2z"/></svg>';
/** Product title / description in the reader's language (Arabic when available). */
const T = (p) => (KinanLang.lang === 'ar' && p.title_ar) || p.title;

// ---------- shell ----------
$('#brand').innerHTML = K.brand('Shop');
$('#sicon').innerHTML = ICONS.search;
$('#scam').onclick = photoSource;
$('#sai').onclick = () => toggleAssist(true);
for (const input of ['#scamfile', '#scamcapture']) {
  $(input).onchange = (e) => { const file = e.target.files[0]; e.target.value = ''; searchByPhoto(file); };
}
$('#sgoicon').innerHTML = ICONS.search;
$('#nav-sell').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.5 5 4.5h14l1.5 5"/><path d="M3.5 9.5a2.8 2.8 0 0 0 5.6 0 2.9 2.9 0 0 0 5.8 0 2.8 2.8 0 0 0 5.6 0"/><path d="M5 12v7.5h14V12"/><path d="M10 19.5v-4.5h4v4.5"/></svg>';
$('#nav-orders').innerHTML = ICONS.box;
const accountIcon = () => (me && me.role === 'buyer' ? K.avatar(me) : ICONS.user);
function updateBadge() {
  const n = Cart.count();
  $$('#nav-cart, #acct-cart').forEach((a) => { a.innerHTML = ICONS.cart + (n ? `<span class="badge">${n}</span>` : ''); });
  renderTabbar();
}
function renderTabbar() {
  $('#nav-account').innerHTML = accountIcon();
  const h = location.hash || '#/'; const n = Cart.count();
  const tabs = [['#/', 'Shop', ICONS.shop], ['#/cart', 'Cart', ICONS.cart], ['#/orders', 'Orders', ICONS.box], ['#/account', 'Account', accountIcon()]];
  $('#tabbar').innerHTML = tabs.map(([href, t, ic]) => {
    const on = href === '#/' ? (h === '#/' || h.startsWith('#/p/') || h.startsWith('#/s/') || h.startsWith('#/search') || h.startsWith('#/shops') || h.startsWith('#/c/') || h.startsWith('#/x/')) : href === '#/account' ? (h.startsWith(href) || h.startsWith('#/wallet') || h.startsWith('#/saved') || h.startsWith('#/request')) : h.startsWith(href);
    return `<a href="${href}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}>${ic}${t}${href === '#/cart' && n ? `<span class="badge">${n}</span>` : ''}</a>`;
  }).join('');
}
// ---------- search bar with suggestions ----------
const shopMatches = (q) => api(`/api/shops?${new URLSearchParams({ q })}`);
const Search = (() => {
  const f = $('#sf'), input = f.q, box = $('#ssug');
  const KEY = 'kinan_recent_q';
  const recent = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const remember = (q) => { try { localStorage.setItem(KEY, JSON.stringify([q, ...recent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6))); } catch {} };
  let timer = null, seq = 0, idx = -1;
  const close = () => { clearTimeout(timer); seq++; box.classList.remove('open'); idx = -1; };
  const sync = () => f.classList.toggle('has-text', input.value.length > 0);
  const go = (q) => { q = q.trim(); close(); input.blur(); if (q) remember(q); location.hash = q ? `#/search/${encodeURIComponent(q)}` : '#/'; };
  const open = (html) => { box.innerHTML = html; box.classList.toggle('open', Boolean(html)); idx = -1; };
  function showRecent() {
    const r = recent();
    open(r.length ? `<div class="sh"><span>Recent searches</span><button type="button" data-clear>Clear</button></div>${r.map((q) => `<a href="#/search/${encodeURIComponent(q)}" data-q="${esc(q)}"><span class="si">${ICONS.search}</span><span>${esc(q)}</span></a>`).join('')}` : '');
  }
  function suggest(q) {
    const my = ++seq;
    let shops = [], products = [];
    const paint = () => {
      if (my !== seq || input.value.trim() !== q) return;
      const selected = idx >= 0 ? box.querySelectorAll('a')[idx]?.getAttribute('href') : null;
      open(shops.map((shop) => `<a href="#/s/${encodeURIComponent(shop.id)}"><span class="si">${shopLogo(shop)}</span><span dir="auto" data-no-tr>${esc(shop.name)}</span><small>Shop</small></a>`).join('') +
        `<a href="#/search/${encodeURIComponent(q)}" data-q="${esc(q)}"><span class="si">${ICONS.search}</span><span>Search for “${esc(q)}”</span></a>` +
        products.map((p) => `<a href="#/p/${esc(p.id)}">${p.images[0] ? `<img class="si" src="${esc(p.images[0])}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="si">${ICONS.box}</span>`}<span dir="auto">${esc(T(p))}</span><small>${money(p.min_price, p.currency)}</small></a>`).join(''));
      if (selected) {
        const links = [...box.querySelectorAll('a')];
        idx = links.findIndex((link) => link.getAttribute('href') === selected);
        links[idx]?.classList.add('on');
      }
    };
    paint();
    shopMatches(q).then((matches) => { shops = matches; paint(); }).catch(() => {});
    api(`/api/catalog?${new URLSearchParams({ q, limit: 6, view: 'card' })}`)
      .then((d) => { products = d.items || []; paint(); }).catch(() => {});
  }
  input.addEventListener('input', () => {
    close(); sync(); const q = input.value.trim();
    if (!q) return showRecent();
    timer = setTimeout(() => suggest(q), 220);
  });
  input.addEventListener('focus', () => { if (!input.value.trim()) showRecent(); else suggest(input.value.trim()); });
  input.addEventListener('keydown', (e) => {
    const items = [...box.querySelectorAll('a')];
    if (e.key === 'Escape') return close();
    if (!items.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    idx = idx < 0 ? (e.key === 'ArrowDown' ? 0 : items.length - 1) : (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((a, i) => a.classList.toggle('on', i === idx));
  });
  box.addEventListener('mousedown', (e) => e.preventDefault());
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear]')) { try { localStorage.removeItem(KEY); } catch {} return close(); }
    const a = e.target.closest('a'); if (!a) return;
    if (a.dataset.q) { e.preventDefault(); input.value = a.dataset.q; sync(); go(a.dataset.q); } else close();
  });
  input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) close(); }, 120));
  f.querySelector('.sclear').onclick = () => { input.value = ''; sync(); input.focus(); showRecent(); };
  f.onsubmit = (e) => {
    e.preventDefault();
    const sel = idx >= 0 ? box.querySelectorAll('a')[idx] : null;
    if (sel) { if (sel.dataset.q) return go(sel.dataset.q); close(); input.blur(); location.hash = sel.getAttribute('href'); return; }
    go(input.value);
  };
  return { set(q) { close(); input.value = q || ''; sync(); } };
})();

K.onUnauthorized = () => { me = null; };

function trackPage(...args) { return lazyRoute('orders').then((m) => m.trackPage(...args)); } // route-orders.js

/* Route modules (route-*.js) are imported on first use. Their versioned URLs come from #kn-chunks in shop.html,
   which the server stamps with ?v=<hash> like every other asset, so a deploy never mixes old and new code. */
const lazyChunks = new Map();
function lazyRoute(name) {
  if (!lazyChunks.has(name)) {
    let url = '/assets/route-' + name + '.js';
    try { url = JSON.parse(document.getElementById('kn-chunks').textContent)[name] || url; } catch { /* default URL */ }
    const p = import(url);
    p.catch(() => lazyChunks.delete(name)); // a failed download (offline) is retried on the next visit
    lazyChunks.set(name, p);
  }
  return lazyChunks.get(name);
}

document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('[data-skip]')) return;
  e.preventDefault();
  const main = $('#view'); main.setAttribute('tabindex', '-1'); main.focus();
});
const syncOffline = () => { const bar = $('#offline'); if (bar) bar.hidden = navigator.onLine !== false; };
window.addEventListener('online', syncOffline); window.addEventListener('offline', syncOffline); syncOffline();

const routes = [
  [/^#\/?$/, home], [/^#\/search\/(.+)$/, (q) => home(decodeURIComponent(q))], [/^#\/s\/([\w-]+)$/, shopPage],
  [/^#\/p\/([\w-]+)$/, product], [/^#\/cart$/, cart], [/^#\/add\/(.+)$/, addLink], [/^#\/checkout$/, checkout], [/^#\/pay\/([\w-]+)$/, pay], [/^#\/paid\/([\w-]+)(?:\/(failed))?$/, paid],
  [/^#\/shops$/, shopsList], [/^#\/c\/([\w-]+)$/, (c) => home('', c)], [/^#\/x\/([\w-]+)(?:\/([\w-]+))?$/, (c, g) => collectionPage(c, g || '')], [/^#\/wallet$/, walletPage], [/^#\/points$/, pointsPage], [/^#\/deals$/, dealsPage], [/^#\/giftcards(?:\/([\w-]+))?$/, (c) => giftcardsPage(c || '')], [/^#\/photo$/, photoPage], [/^#\/photo\/item\/([\w-]+)$/, photoItemPage], [/^#\/request$/, requestPage], [/^#\/saved$/, savedPage],
  [/^#\/track(?:\/([\w%-]+))?$/, trackPage], [/^#\/orders$/, ordersList], [/^#\/orders\/([\w-]+)$/, orderDetail], [/^#\/orders\/([\w-]+)\/customs$/, customsPage], [/^#\/account$/, account], [/^#\/code\/([\w-]{3,24})$/, codePage], [/^#\/signin(?:\/(.+))?$/, (next) => signin(next)], [/^#\/signup(?:\/(.+))?$/, (next) => signin(next, 'up')], [/^#\/reels$/, () => location.replace('/reels')]
];
const browsingPage = (hash) => /^#\/(?:$|(?:search|c|x|s)\/|(?:shops|deals)$)/.test(hash);
const browseViews = new Map();
const scrollPositions = new Map();
let displayedPage = null;
const shopHash = () => !location.hash || location.hash === '#' ? '#/' : location.hash;
const deliveryContext = () => JSON.stringify([window.KinanCountry, Locale.get(), hasAddress(), me?.id]);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function rememberPage(map, key, value, limit) {
  map.delete(key);
  map.set(key, value);
  if (map.size > limit) map.delete(map.keys().next().value);
}

async function route() {
  renderTabbar();
  const h = shopHash();
  // Account and checkout need the buyer session before their page is opened.
  if (sessionReady && !/^#\/(?:$|search\/|c\/|deals$)/.test(h)) {
    await sessionReady;
    if (h !== shopHash()) return;
  }
  const match = routes.find(([pattern]) => pattern.test(h));
  if (!match) { location.hash = '#/'; return; }
  const [pattern, render] = match;
  const context = deliveryContext();
  const previous = displayedPage;
  const switching = previous && previous.hash !== h;
  if (switching) {
    const key = previous.context + previous.hash;
    rememberPage(scrollPositions, key, window.scrollY, 24);
    if (previous.ready && browsingPage(previous.hash)) {
      previous.filters = filters;
      previous.strips = $$('.xstrip', previous.view).map((el) => [el, el.scrollLeft]);
      previous.savedAt = Date.now();
      previous.view.dispatchEvent(new Event('browsehide'));
      rememberPage(browseViews, key, previous, 6);
    }
  }
  const key = context + h;
  const cached = switching && browseViews.get(key);
  const oldView = $('#view');
  if (cached) browseViews.delete(key);
  if (cached && Date.now() - cached.savedAt < 5 * 60e3) {
    displayedPage = cached;
    oldView.replaceWith(cached.view);
    filters = cached.filters;
    Search.set(h.startsWith('#/search/') ? decodeURIComponent(h.slice('#/search/'.length)) : '');
    renderLocaleChip();
    for (const [el, left] of cached.strips) el.scrollLeft = left;
    window.scrollTo(0, scrollPositions.get(key) || 0);
    cached.view.dispatchEvent(new Event('browseshow'));
    return;
  }
  const view = previous ? oldView.cloneNode(false) : oldView;
  if (previous) oldView.replaceWith(view);
  const back = previous?.hash === '#/photo' || (previous && browsingPage(previous.hash)) ? previous.hash : '#/';
  const page = { hash: h, context, view, ready: false, back };
  displayedPage = page;
  const top = switching ? (scrollPositions.get(key) || 0) : 0;
  window.scrollTo(0, 0);
  try {
    const loaded = await render(...h.match(pattern).slice(1));
    if (displayedPage !== page || h !== shopHash()) return;
    page.ready = loaded !== false;
    if (top) window.scrollTo(0, top);
  } catch (e) {
    if (displayedPage !== page || h !== shopHash()) return;
    view.innerHTML = KinanUI.renderEmpty({ art: navigator.onLine === false ? 'offline' : 'support', role: 'alert', title: 'Something went wrong', desc: e.message, actionsHtml: '<a class="btn ghost" href="#/">Back to shop</a>' });
  }
}
window.addEventListener('hashchange', () => {
  if (displayedPage?.hash !== shopHash()) void route();
});

/**
 * Copies text; true when it worked. The selection way comes first, inside the tap itself: browsers opened from a mail app
 * often refuse navigator.clipboard, and a refused promise uses up the tap on iPhone.
 */
async function copyText(text) {
  const back = document.activeElement; const ta = document.createElement('textarea');
  ta.value = text; ta.readOnly = true; ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.append(ta); ta.focus({ preventScroll: true }); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* not supported */ }
  ta.remove(); back?.focus?.({ preventScroll: true });
  if (ok) return true;
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function requireBuyer(next) {
  if (me && me.role === 'buyer') return true;
  location.hash = `#/signin/${encodeURIComponent(next || location.hash.slice(1))}`;
  return false;
}

const pushOnboardingKey = 'kinan_shop_push_intro';
const pushOrderKey = 'kinan_shop_push_pending_order';
const pushLinkKey = 'kinan_shop_push_link_after_signin';
const pushStore = {
  get(store, key) { try { return window[store].getItem(key); } catch { return null; } },
  set(store, key, value) { try { window[store].setItem(key, value); } catch {} },
  remove(store, key) { try { window[store].removeItem(key); } catch {} }
};
let pushIntroShown = false;
let pushOrderShown = '';
let pushOfferLoading = false;

async function offerOrderNotifications(orderId = '') {
  if (pushOfferLoading || document.querySelector('dialog[open]')) return;
  if (orderId ? pushOrderShown === orderId : pushIntroShown || pushStore.get('localStorage', pushOnboardingKey)) return;
  pushOfferLoading = true;
  try {
    if (sessionReady) await sessionReady;
    const state = await K.pushState();
    if (document.querySelector('dialog[open]')) return;
    if (state === 'on' || state === 'denied') {
      pushStore.set('localStorage', pushOnboardingKey, '1');
      if (orderId) pushStore.remove('sessionStorage', pushOrderKey);
      return;
    }
    if (state !== 'off' && state !== 'install') return;
    if (orderId) {
      pushOrderShown = orderId;
      pushStore.remove('sessionStorage', pushOrderKey);
    }
    pushIntroShown = true;
    pushStore.set('localStorage', pushOnboardingKey, '1');
    const ar = KinanLang.lang === 'ar';
    const d = document.createElement('dialog');
    d.className = 'addrdlg';
    d.dir = ar ? 'rtl' : 'ltr';
    d.setAttribute('aria-labelledby', 'shop-notification-title');
    d.setAttribute('data-no-tr', '');
    d.innerHTML = `<div class="stack" style="padding:22px">
      <h2 id="shop-notification-title">${ar ? 'إشعارات الطلب' : 'Order notifications'}</h2>
      <p>${state === 'install'
        ? (ar ? 'أضف KINAN إلى الشاشة الرئيسية، ثم فعّل الإشعارات من التطبيق.' : 'Add KINAN to your home screen, then turn on notifications from the app.')
        : (ar ? 'فعّل الإشعارات لتعرف متى يُشحن طلبك ويخرج للتسليم ويصل إليك.' : 'Get updates when your order ships, goes out for delivery and arrives.')}</p>
      <div class="row">
        ${state === 'install' ? `<a class="btn" href="/download">${ar ? 'طريقة التثبيت' : 'How to install'}</a>`
          : `<button type="button" class="btn" data-push-allow>${ar ? 'تفعيل الإشعارات' : 'Turn on notifications'}</button>`}
        <button type="button" class="btn ghost" data-push-later>${ar ? 'لاحقًا' : 'Not now'}</button>
      </div><p class="muted small" role="status" data-push-status></p>
    </div>`;
    d.addEventListener('close', () => d.remove(), { once: true });
    d.querySelector('[data-push-later]').onclick = () => d.close();
    const allow = d.querySelector('[data-push-allow]');
    if (allow) allow.onclick = async () => {
      allow.disabled = true;
      try {
        if (me?.role === 'buyer') {
          await K.enablePush('shop');
          $('#ordpush')?.replaceChildren();
          toast(ar ? 'تم تفعيل الإشعارات' : 'Notifications are on');
        } else {
          const permission = K.inApp ? 'granted' : await Notification.requestPermission();
          if (permission === 'granted') {
            pushStore.set('sessionStorage', pushLinkKey, '1');
            const next = location.hash.slice(1) || '/';
            location.hash = '#/signin/' + encodeURIComponent(next);
            toast(ar ? 'سجّل الدخول لربط الإشعارات بطلباتك' : 'Sign in to link notifications to your orders');
          }
        }
        d.close();
      } catch (e) {
        d.querySelector('[data-push-status]').textContent = KinanLang.t(e.message);
        allow.disabled = false;
      }
    };
    document.body.append(d);
    d.showModal();
  } finally { pushOfferLoading = false; }
}

async function linkPendingPush() {
  if (me?.role !== 'buyer' || !pushStore.get('sessionStorage', pushLinkKey)) return;
  if (!K.inApp && window.Notification?.permission !== 'granted') return;
  try {
    await K.enablePush('shop');
    pushStore.remove('sessionStorage', pushLinkKey);
  } catch { /* account settings retain the manual activation option */ }
}

// ---------- views ----------
/** While shipping for some products is still being worked out, check again and update their prices in place. */
let priceTimer = null;
function followPrices(query, items, tries = 0) {
  clearTimeout(priceTimer);
  if (!items.some((x) => x.ship_pending) || tries > 25) return;
  const view = $('#view');
  priceTimer = setTimeout(async () => {
    if (!view.isConnected) return;
    const d = await api(`/api/catalog?${query}`).catch(() => null); if (!d || !view.isConnected) return;
    for (const p of d.items) {
      const card = view.querySelector(`[data-pid="${CSS.escape(p.id)}"]`); if (!card) continue;
      if (p.delivered_price != null) {
        card.querySelector('[data-price]').textContent = money(p.delivered_price, p.currency);
        const note = card.querySelector('[data-shipnote]');
        if (note) note.textContent = KinanLang.t('Incl. shipping');
        const badge = card.querySelector('.dealbadge');
        const offer = card.querySelector('[data-deal-price]');
        if (badge && offer && p.deal) {
          badge.textContent = `−${p.deal.pct}%`;
          offer.querySelector('s').textContent = money(p.was_min_price, p.currency);
        } else if (!p.deal) {
          badge?.remove();
          offer?.remove();
        }
      }
    }
    if (view.querySelector('[data-pid]')) followPrices(query, d.items, tries + 1);
  }, tries < 5 ? 3000 : 6000);
}
function productCard(p) {
  Pdp.remember(p);
  const img = p.images[0];
  return `<a class="card" href="#/p/${esc(p.id)}" data-pid="${esc(p.id)}">
    <div class="ph">${img ? `${K.img(img, 350, 'alt="" loading="lazy"')}` : noImg}${p.deal ? `<span class="dealbadge">−${p.deal.pct}%</span>` : ''}<span class="tag" data-price>${money(p.delivered_price ?? p.min_price, p.currency)}</span></div>
    <div class="body"><div class="t" dir="auto">${esc(T(p))}</div>${p.deal && p.was_min_price ? `<div class="small" data-deal-price><s class="muted">${money(p.was_min_price, p.currency)}</s> <b class="dealtxt">${KinanLang.t('Deal')}</b></div>` : ''}${p.rating ? stars(p.rating, p.reviews) : ''}<div class="muted small" data-shipnote>${!DeliveryCountry.get() ? esc(cs('productOnly')) : p.delivered_price != null ? 'Incl. shipping' : p.ship_pending ? 'Calculating shipping…' : '+ shipping'}</div>${p.taxes_included ? `<span class="ddp soft" data-ddp>${esc(KinanLang.t('DDP · Duties included'))}</span>` : ''}${cardEta(p)}${p.ships_from && EU_WH.has(p.ships_from) ? '<div class="small euship">Ships from Europe</div>' : p.ships_from === 'GB' ? '<div class="small euship">Ships from the UK</div>' : ''}${p.shop ? `<span class="muted row cardshop" role="link" tabindex="0" data-shop="${esc(p.shop.id)}" style="gap:6px">${shopLogo(p.shop, 'sm')}<span>${esc(p.shop.name)}</span></span>` : ''}</div></a>`;
}
// The shop name and logo on a card open the shop (the rest of the card opens the product)
const openCardShop = (e) => {
  const el = e.target.closest && e.target.closest('.cardshop'); if (!el) return;
  if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); e.stopPropagation(); location.hash = `#/s/${el.dataset.shop}`;
};
document.addEventListener('click', openCardShop, true); document.addEventListener('keydown', openCardShop, true);
/** Delivery time under each product card: the server's estimate for this country, else the measured time. */
function cardEta(p) {
  if (!DeliveryCountry.get()) return '';
  const days = p.eta ? (p.eta[0] < p.eta[1] ? `${p.eta[0]}–${p.eta[1]}` : String(p.eta[1])) : realDays(p, window.KinanCountry || Locale.get().country);
  return days ? `<div class="small muted cardeta">🚚 ${KinanLang.t('Delivery')} <b dir="ltr">${esc(days)}</b> ${KinanLang.t('days')}</div>` : '';
}
const EU_WH = new Set(['DE', 'FR', 'ES', 'IT', 'PL', 'CZ', 'NL', 'BE', 'AT', 'HU', 'PT', 'IE', 'SE', 'DK']);
// The 3D object of every department (sourcing.js) and seller category (shipping.js); the pictures are listed in ui.js.
const DEPT_OBJECT = {
  'home-kitchen': 'kitchen', 'home-decor': 'home', 'garden-outdoor': 'garden', pets: 'pets', beauty: 'beauty', sports: 'sports', electronics: 'tech',
  phone: 'phone', car: 'car', 'baby-kids': 'kids', toys: 'toys', fashion: 'fashion', 'tools-diy': 'tools', office: 'office',
  'health-wellness': 'health', travel: 'travel', 'party-crafts': 'party', gaming: 'gaming', motorcycle: 'motorcycle', 'auto-parts': 'autoparts',
  bikes: 'bikes', fishing: 'fishing', music: 'music', 'home-security': 'security', appliances: 'appliances', hardware: 'hardware',
  home: 'home', women: 'fashion', men: 'fashion', shoes_bags: 'fashion', kids: 'kids'
};
const deptObject = (id) => (Object.hasOwn(DEPT_OBJECT, id) ? DEPT_OBJECT[id] : 'catalogue');
const depts = () => (cfg.collections || []).filter((c) => c.kind === 'department');
const xmasLive = () => (cfg.collections || []).find((c) => c.id === 'christmas' && Date.now() < c.ends);
const daysToXmas = () => Math.max(0, Math.ceil((Date.UTC(2026, 11, 25) - Date.now()) / 86400e3));
const skeletonGrid = () => `<div class="grid">${Array.from({ length: 8 }, () => '<div><div class="skeleton" style="aspect-ratio:1"></div><div class="skeleton" style="height:14px;margin-top:10px;width:80%"></div></div>').join('')}</div>`;

const initial = (n) => esc(String(n || '?').trim().charAt(0).toUpperCase());
const shopLogo = (shop, size = '') => shop?.logo ? `<img class="slogo ${size}" src="${esc(shop.logo)}" alt="">` : `<span class="slogo ${size}" aria-hidden="true">${initial(shop?.name)}</span>`;
let filters = { sort: 'new', min_price: '', max_price: '' };
const curSym = () => ({ USD: '$', EUR: '€', GBP: '£' })[Locale.get().currency] || '$';
const activeFilterCount = () => (filters.min_price ? 1 : 0) + (filters.max_price ? 1 : 0);
// Active filter chips (phones): each removes itself; "Clear all" resets the price range.
const tbChips = () => activeFilterCount() ? `${filters.min_price ? `<button type="button" class="kn-chip is-active" aria-pressed="true" data-clear-f="min_price">${KinanLang.t('Min')} <bdi dir="ltr">${esc(curSym() + filters.min_price)}</bdi> ×</button>` : ''}${filters.max_price ? `<button type="button" class="kn-chip is-active" aria-pressed="true" data-clear-f="max_price">${KinanLang.t('Max')} <bdi dir="ltr">${esc(curSym() + filters.max_price)}</bdi> ×</button>` : ''}<button type="button" class="kn-btn kn-btn--ghost" data-clear-f="all">${KinanLang.t('Clear all')}</button>` : '';
// Phones: sort + a "Filter" button that opens a bottom drawer. Desktop: the same fields inline (CSS display: contents).
const toolbar = () => `<form class="toolbar" id="tb">
    <select name="sort" aria-label="Sort"><option value="new">Newest</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option></select>
    <button type="button" class="kn-btn kn-btn--secondary tb-filter" aria-haspopup="dialog" aria-controls="tbf">${KinanLang.t('Filter')}<span class="tb-count">${activeFilterCount() ? ` (<bdi dir="ltr">${activeFilterCount()}</bdi>)` : ''}</span></button>
    <div class="kn-drawer tb-drawer" id="tbf" aria-labelledby="tbf-title">
      <div class="kn-drawer__scrim" data-close></div>
      <div class="kn-drawer__panel">
        <header class="kn-drawer__head"><h2 id="tbf-title">${KinanLang.t('Filter')}</h2><button type="button" class="kn-btn kn-btn--icon kn-btn--ghost" data-close aria-label="Close">×</button></header>
        <div class="kn-drawer__body">
          <label class="tb-field-label" for="tb-min">${KinanLang.t('Price')}</label>
          <input id="tb-min" name="min_price" type="number" min="0" step="1" placeholder="Min ${curSym()}" aria-label="Minimum price" value="${esc(filters.min_price)}">
          <input name="max_price" type="number" min="0" step="1" placeholder="Max ${curSym()}" aria-label="Maximum price" value="${esc(filters.max_price)}">
        </div>
        <footer class="kn-drawer__foot"><button type="button" class="btn ghost tb-clear" data-clear-f="all">${KinanLang.t('Clear all')}</button><button class="btn sm ghost">Apply</button></footer>
      </div>
    </div>
    <div class="tb-active" aria-live="polite">${tbChips()}</div></form>`;
function wireToolbar(reload) {
  const f = $('#tb'); if (!f) return;
  f.sort.value = filters.sort;
  f.sort.onchange = () => f.requestSubmit();
  let closeDrawer = null;
  const drawer = f.querySelector('#tbf');
  const sync = () => {
    f.querySelector('.tb-active').innerHTML = tbChips();
    const n = activeFilterCount();
    f.querySelector('.tb-count').innerHTML = n ? ` (<bdi dir="ltr">${n}</bdi>)` : '';
  };
  f.onsubmit = (e) => {
    e.preventDefault(); filters = { sort: f.sort.value, min_price: f.min_price.value, max_price: f.max_price.value };
    if (closeDrawer) { closeDrawer(); closeDrawer = null; }
    sync(); reload();
  };
  f.querySelector('.tb-filter').onclick = (e) => {
    if (!window.KinanUI || !drawer) return;
    // Closed state is CSS-only (no [hidden]) so the same fields stay inline on desktop.
    drawer.dataset.open = ''; drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true');
    closeDrawer = KinanUI.openDrawer(drawer, e.currentTarget, document, () => {
      drawer.hidden = false; delete drawer.dataset.open; drawer.removeAttribute('role'); drawer.removeAttribute('aria-modal'); closeDrawer = null;
    });
  };
  f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-clear-f]'); if (!b) return;
    const k = b.dataset.clearF;
    if (k === 'all' || k === 'min_price') f.min_price.value = '';
    if (k === 'all' || k === 'max_price') f.max_price.value = '';
    f.requestSubmit();
  });
}
const toBase = (v) => { const r = (cfg.fx && cfg.fx.rates && cfg.fx.rates[Locale.get().currency]) || 1; return String(Math.round((Number(v) / r) * 100) / 100); };
// view=card: every list below renders product cards only, so the server sends just what a card shows
const catalogQuery = (extra) => new URLSearchParams({ limit: 100, view: 'card', sort: filters.sort, ...(filters.min_price ? { min_price: toBase(filters.min_price) } : {}), ...(filters.max_price ? { max_price: toBase(filters.max_price) } : {}), ...extra }).toString();
const catalogPageSize = 24;
let firstCatalog;
function fetchCatalogPage(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Catalog request timed out')), 12000);
  const promise = api(`/api/catalog?${query}`, 'GET', undefined, { signal: controller.signal })
    .finally(() => clearTimeout(timer));
  return { query, country: window.KinanCountry, controller, promise };
}

const emptyFiltered = () => filters.min_price || filters.max_price;

/** Calls next() once when `el` comes within about two screens of view (endless scrolling). Browsers without
    IntersectionObserver get a plain button instead. */
function watchMore(el, next) {
  if (!el) return;
  if (!('IntersectionObserver' in window)) {
    el.innerHTML = `<button type="button" class="btn">${KinanLang.t('Show more products')}</button>`;
    const button = el.querySelector('button');
    button.onclick = () => { void next(); };
    return () => button.remove();
  }
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    if (el.isConnected) void next();
  }, { rootMargin: '0px 0px 1600px 0px' });
  io.observe(el);
  return () => io.disconnect();
}

async function home(q = '', category = '') {
  // The home page has no sort or price fields, so a filter chosen on another page must not silently apply here.
  if (!q && !category) filters = { sort: 'new', min_price: '', max_price: '' };
  const v = $('#view');
  const back = `<a class="back" href="#/">${ICONS.back} All products</a>`;
  v.innerHTML = `${q ? KinanUI.renderPageHead({ title: `Results for “${q}”`, backHref: '#/', backLabel: 'All products' })
    : category ? `${back}${KinanUI.renderBand({ title: (cfg.categories || []).find((c) => c.id === category)?.en || 'Products', art: deptObject(category) })}` : ''}
    ${!q && !category ? campaignBand() : ''}
    ${!q && !category && cfg.deals ? `<section class="aisle" id="dealsrow"><div class="sechead deals-head"><h2>🔥 ${KinanLang.t('Today’s deals')}</h2><span class="row" style="gap:10px">${validEnd(cfg.deals.ends) ? `<span class="countdown" data-countdown="${validEnd(cfg.deals.ends)}" data-no-tr></span>` : ''}<a href="#/deals">${KinanLang.t('See all')} →</a></span></div><div class="xstrip" id="dealstrip">${Array.from({ length: 4 }, () => '<div class="skeleton" style="aspect-ratio:1"></div>').join('')}</div></section>` : ''}
    ${!q && !category ? '<div id="seenrow"></div>' : ''}
    ${q ? '<div id="matching-shops"></div>' : ''}
    <div class="cats" id="cats">${!q && !category ? homeChips() : ''}</div>
    ${q || category ? `${q ? '<div class="sechead"><h2>Products</h2></div>' : ''}
    ${toolbar()}` : `<h1 class="kn-vh">${KinanLang.t('All products')}</h1>`}
    <div id="results">${skeletonGrid()}</div>`;
  // The 3D home page (owner request, 25 Dec 2026). /shop?home=plain still opens on the products alone.
  const preview3d = !q && !category && new URLSearchParams(location.search).get('home') !== 'plain';
  if (preview3d) {
    // Hold the products back until the hero is in place, so the old page never flashes; at most 1.5 s.
    v.classList.add('h3-wait');
    const show = () => v.classList.remove('h3-wait');
    setTimeout(show, 1500);
    homePreview(v).catch(() => {}).finally(show);
  }
  Search.set(q);
  const matchPanel = v.querySelector('#matching-shops');
  if (matchPanel) void shopMatches(q).then((matches) => {
    if (!v.contains(matchPanel) || !matches.length) return;
    matchPanel.innerHTML = `<section><div class="sechead"><h2>Shops</h2></div>
      <div class="shopgrid">${matches.map((sh) => `<a class="panel shopcard" href="#/s/${encodeURIComponent(sh.id)}">${shopLogo(sh, 'lg')}<b dir="auto" data-no-tr>${esc(sh.name)}</b></a>`).join('')}</div></section>`;
  }).catch(() => {});
  // The catalog API is paginated; keep fetching subsequent pages on demand.
  // Reset the cursor when search, category or toolbar filters change.
  let requestVersion = 0;
  let pageRequest;
  let stopMore;
  const armMore = () => {
    stopMore?.();
    const more = v.querySelector('#catalog-more-wrap');
    if (v.isConnected && more && !more.hasChildNodes()) stopMore = watchMore(more, () => load(true));
  };
  v.addEventListener('browsehide', () => stopMore?.());
  v.addEventListener('browseshow', armMore);
  const load = async (append = false) => {
    append = append === true;
    const version = ++requestVersion;
    const results = v.querySelector('#results');
    if (!results) return;
    const existing = append ? (results.querySelectorAll('.grid > .card').length) : 0;
    if (!append) results.innerHTML = skeletonGrid();
    else {
      const wrap = results.querySelector('#catalog-more-wrap');
      if (wrap) wrap.innerHTML = `<p class="muted">${KinanLang.t('Loading more products…')}</p>`;
    }
    const query = catalogQuery({ q, limit: catalogPageSize, offset: existing, ...(category ? { category } : {}) });
    pageRequest?.controller.abort();
    const prefetched = firstCatalog;
    firstCatalog = null;
    if (prefetched?.query === query && prefetched.country === window.KinanCountry && !prefetched.controller.signal.aborted) {
      pageRequest = prefetched;
    } else {
      prefetched?.controller.abort();
      pageRequest = fetchCatalogPage(query);
    }
    try {
      const d = await pageRequest.promise;
      if (version !== requestVersion || !v.contains(results)) return;
      const items = d.items || [];
      if (v.isConnected) followPrices(query, items);
      const total = Number(d.total) || 0;
      if (append) {
        const grid = results.querySelector('.grid');
        if (grid) grid.insertAdjacentHTML('beforeend', items.map(productCard).join(''));
      } else {
        results.innerHTML = items.length ? `<div class="grid">${items.map(productCard).join('')}</div>`
          : !q && !emptyFiltered() && DeliveryCountry.get() ? `<div data-no-tr>${KinanUI.renderEmpty({ art: 'van', title: cs('empty'), desc: marketName(DeliveryCountry.get()), actionsHtml: `<button type="button" class="btn" id="emptychange">${esc(cs('changeCountry'))}</button>` })}</div>`
          : KinanUI.renderEmpty(q || emptyFiltered()
            ? { art: 'search', title: 'No products match', desc: 'Try a different word or price range — or ask us to find it for you.', actionsHtml: '<a class="btn" href="#/request">Request an item</a>' }
            : { art: category ? '' : 'van', title: 'New products are on the way', desc: 'Sellers are adding their first items. Check back soon.', actionsHtml: '<a class="btn" href="#/request">Request an item</a>' });
        results.querySelector('#emptychange')?.addEventListener('click', () => countrySelector());
      }
      results.querySelector('#catalog-more-wrap')?.remove();
      const shown = existing + items.length;
      if (items.length && shown < total) {
        // Endless scrolling: the next products load by themselves well before the shopper reaches the end
        results.insertAdjacentHTML('beforeend', '<div id="catalog-more-wrap" style="text-align:center;padding:24px 0;min-height:60px"></div>');
        armMore();
      }
      return true;
    } catch (e) {
      if (version !== requestVersion || !v.contains(results) || e.name === 'AbortError') return;
      if (append) {
        const wrap = results.querySelector('#catalog-more-wrap');
        if (wrap) {
          wrap.innerHTML = `<button type="button" class="btn ghost">${KinanLang.t('Try again')}</button>`;
          wrap.querySelector('button').onclick = () => { void load(true); };
        }
      } else {
        results.innerHTML = KinanUI.renderEmpty({ art: 'offline', role: 'alert', title: 'Products could not load', desc: 'Please check your connection and try again.', actionsHtml: '<button type="button" class="btn" id="retry-catalog">Try again</button>' });
        results.querySelector('#retry-catalog')?.addEventListener('click', () => { void load(); });
      }
      console.warn('[catalog] failed to load', e.message);
    }
  };
  wireToolbar(load); renderLocaleChip();
  // The deals shelf sits above the grid. Start both requests before waiting for either.
  const dealStrip = v.querySelector('#dealstrip');
  if (dealStrip) void paintDealCards(dealStrip, { shelf: true });
  if (!await load()) return false;
  if (!v.isConnected) return;
  const seen = v.querySelector('#seenrow'); if (seen) fillSeen(seen);
  if (preview3d) homePreviewBands(v).catch(() => {});
  const secondary = [];
  // The home page already has its department row; category and search pages list the seller categories.
  if (q || category || !depts().length) secondary.push(async () => {
    const cs = await api('/api/categories');
    const el = v.querySelector('#cats'); if (!el) return;
    const shown = cs.filter((item) => item.count > 0);
    if (shown.length) el.innerHTML = `<a class="chip ${category ? '' : 'on'}" href="#/">All</a>${shown.map((item) => `<a class="chip ${item.id === category ? 'on' : ''}" href="#/c/${item.id}">${esc(item.en)}</a>`).join('')}`;
  });
  // At most two optional requests at once, instead of a burst of 6-8.
  const pageContext = deliveryContext();
  const workers = Array.from({ length: Math.min(2, secondary.length) }, async () => {
    while (secondary.length && deliveryContext() === pageContext) {
      const task = secondary.shift();
      try { await task(); } catch { /* optional shelves are best effort */ }
    }
  });
  void Promise.all(workers);
}

async function collectionPage(id, group = '') {
  const c = (cfg.collections || []).find((x) => x.id === id);
  const v = $('#view');
  if (!c) { v.innerHTML = KinanUI.renderEmpty({ art: 'waiting', title: 'This collection has ended', desc: 'Browse everything else in the shop.', actionsHtml: '<a class="btn" href="#/">Back to shop</a>' }); return; }
  if (c.kind === 'department') return departmentPage(c, group);
  const d2x = daysToXmas();
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} All products</a>
    <section class="xmas-hero"><span class="xh-tree" aria-hidden="true">🎄</span>
      <span class="kicker">Kinan · Christmas 2026</span>
      <h1>The Christmas Shop</h1>
      <p>Decorations, twinkling lights, cosy jumpers and gifts — packed in European warehouses so they reach you before Christmas.</p>
      <div class="xh-row">${d2x ? `<span class="pill">⏳ <span data-days>${d2x}</span> <span>days to Christmas</span></span>` : ''}<span class="pill">📦 <span>Order by ${esc(c.order_by)}</span></span><button class="pill" id="xcode" type="button">XMAS10 · 10% off</button><button class="pill" id="xshare" type="button" style="background:rgba(255,255,255,.14);color:#fff8ec;border-color:rgba(255,255,255,.28)">${ICONS.share} Share</button></div>
    </section>
    <div class="cats"><a class="chip ${group ? '' : 'on'}" href="#/x/${esc(id)}">All</a>${c.groups.map((g) => `<a class="chip ${g.id === group ? 'on' : ''}" href="#/x/${esc(id)}/${esc(g.id)}">${esc(g.en)}</a>`).join('')}</div>
    <div class="sechead"><h2>${group ? esc(c.groups.find((g) => g.id === group)?.en || 'Products') : 'All Christmas products'}</h2><span class="muted small">${c.count} products</span></div>
    ${toolbar()}<div id="results">${skeletonGrid()}</div>`;
  $('#xcode').onclick = async () => { try { await navigator.clipboard.writeText('XMAS10'); } catch { /* shown below */ } toast(KinanLang.t('Code XMAS10 copied — use it at checkout')); };
  $('#xshare').onclick = () => shareLink(`${location.origin}/christmas`, 'Kinan Christmas Shop');
  const load = async () => {
    v.querySelector('#results').innerHTML = skeletonGrid();
    const query = catalogQuery({ collection: id, ...(group ? { group } : {}) });
    const d = await api(`/api/catalog?${query}`); if (v.isConnected) followPrices(query, d.items);
    v.querySelector('#results').innerHTML = d.items.length ? `<div class="grid">${d.items.map(productCard).join('')}</div>` : KinanUI.renderEmpty({ title: 'No products match', desc: 'Try a different price range.' });
  };
  wireToolbar(load); await load();
}

async function departmentPage(c, group = '') {
  const v = $('#view'); const ar = KinanLang.lang === 'ar';
  const name = ar && c.name_ar ? c.name_ar : c.name;
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} All products</a>
    ${KinanUI.renderBand({ title: name, desc: KinanLang.t('Popular products shipped fast from European and UK warehouses.'), art: deptObject(c.id),
      metaHtml: `<span class="kn-tag">${c.count} ${KinanLang.t('products')}</span><button class="kn-tag" id="dshare" type="button">${ICONS.share} ${KinanLang.t('Share')}</button>` })}
    <div class="cats"><a class="chip ${group ? '' : 'on'}" href="#/x/${esc(c.id)}">${KinanLang.t('All')}</a>${c.groups.map((g) => `<a class="chip ${g.id === group ? 'on' : ''}" href="#/x/${esc(c.id)}/${esc(g.id)}">${esc(ar && g.ar ? g.ar : g.en)}</a>`).join('')}</div>
    ${group ? `<div class="sechead"><h2>${esc((ar && c.groups.find((g) => g.id === group)?.ar) || c.groups.find((g) => g.id === group)?.en || name)}</h2></div>` : ''}
    ${toolbar()}<div id="results">${skeletonGrid()}</div>`;
  $('#dshare').onclick = () => shareLink(`${location.origin}/shop/${c.id}`, `Kinan ${c.name}`);
  const load = async () => {
    v.querySelector('#results').innerHTML = skeletonGrid();
    const query = catalogQuery({ collection: c.id, ...(group ? { group } : {}) });
    const d = await api(`/api/catalog?${query}`); if (v.isConnected) followPrices(query, d.items);
    v.querySelector('#results').innerHTML = d.items.length ? `<div class="grid">${d.items.map(productCard).join('')}</div>` : KinanUI.renderEmpty({ title: 'No products match', desc: 'Try a different price range.' });
  };
  wireToolbar(load); await load();
}

function homePreview(...args) { return lazyRoute('home3d').then((m) => m.homePreview(...args)); } // route-home3d.js
function homePreviewBands(...args) { return lazyRoute('home3d').then((m) => m.homePreviewBands(...args)); } // route-home3d.js
function shopsList(...args) { return lazyRoute('shops').then((m) => m.shopsList(...args)); } // route-shops.js

async function shareLink(url, title) {
  if (K.inApp) { await window.KinanNative.call('share', { title, url }); return; }
  if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied — paste it anywhere'); } catch { prompt('Copy this link', url); }
}

function shopPage(...args) { return lazyRoute('shops').then((m) => m.shopPage(...args)); } // route-shops.js

/**
 * Product pages without waiting: product details are fetched ahead of the tap (cards on screen, a finger or the mouse
 * on a card) and kept for a short while per delivery country. Prefetches do not count as product views; opening the
 * page refreshes it in the background (and counts the view), repainting only if the price or stock changed.
 */
const Pdp = (() => {
  const FRESH = 120e3; const cache = new Map(); const inflight = new Map(); const cards = new Map();
  const key = (id) => `${id}|${window.KinanCountry || ''}`;
  const url = (id, pre) => `/api/catalog/${encodeURIComponent(id)}${pre ? '?prefetch=1' : ''}`;
  const put = (id, data) => { cache.set(key(id), { at: Date.now(), data }); if (cache.size > 120) cache.delete(cache.keys().next().value); return data; };
  const fetchOne = (id, pre) => {
    const k = key(id) + (pre ? '' : '!');
    if (inflight.has(k)) return inflight.get(k);
    const job = api(url(id, pre)).then((d) => put(id, d)).finally(() => inflight.delete(k));
    inflight.set(k, job); return job;
  };
  const sig = (d) => JSON.stringify([d.skus, d.availability, d.min_price]);
  let queue = []; let busy = 0;
  const pump = () => {
    while (busy < 2 && queue.length) {
      const id = queue.shift(); if (cache.get(key(id)) && Date.now() - cache.get(key(id)).at < FRESH) continue;
      busy++; fetchOne(id, true).then((d) => { const u = d.images && d.images[0]; if (u) { const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = K.sized(u, 640); } }).catch(() => {}).finally(() => { busy--; pump(); });
    }
  };
  return {
    remember(p) { if (p && p.id) cards.set(p.id, p); },
    card: (id) => cards.get(id) || null,
    fresh(id) { const h = cache.get(key(id)); return h && Date.now() - h.at < FRESH ? h.data : null; },
    /** Product data the server put in the page for the same delivery country (see embeddedProduct in src/http/pages.js). */
    embedded(id) {
      const el = document.getElementById('kn-pdp');
      if (!el || el.dataset.cc !== (window.KinanCountry || '')) return null;
      el.remove(); // used once: later visits to other products go through the API
      try { const d = JSON.parse(el.textContent); return d && d.id === id ? put(id, d) : null; } catch { return null; }
    },
    load: (id) => fetchOne(id, false),
    prefetch(id, urgent) {
      if (!id || String(id).startsWith('lyo_') || navigator.connection?.saveData) return;
      const h = cache.get(key(id)); if (h && Date.now() - h.at < FRESH) return;
      queue = queue.filter((x) => x !== id); urgent ? queue.unshift(id) : queue.push(id); if (queue.length > 24) queue.length = 24; pump();
    },
    revalidate(id, shown) {
      fetchOne(id, false).then((d) => { if (sig(d) !== sig(shown) && location.hash.startsWith(`#/p/${id}`)) product(id); }).catch(() => {});
    },
    preview(c) {
      const img = c.images && c.images[0];
      return `<a class="back" href="#/">${ICONS.back} All products</a><div class="pdp"><div class="gallery"><div class="main">${img ? K.img(img, 350, 'alt=""') : noImg}</div></div>
        <div class="stack-lg" style="align-content:start"><div class="stack"><h1 style="font-size:clamp(22px,3.4vw,30px)" dir="auto">${esc(T(c))}</h1>
        <div class="price" style="font-size:26px;font-weight:700">${money(c.delivered_price ?? c.min_price, c.currency)}</div></div>
        <div class="skeleton" style="height:44px"></div><div class="skeleton" style="height:120px"></div></div></div>`;
    }
  };
})();
// Fetch ahead: a finger down or the mouse on a card (opens ~instantly), and cards that scroll into view (idle, 2 at a time)
document.addEventListener('pointerdown', (e) => { const a = e.target.closest && e.target.closest('a[data-pid]'); if (a) Pdp.prefetch(a.dataset.pid, true); }, { passive: true, capture: true });
document.addEventListener('pointerover', (e) => { const a = e.target.closest && e.target.closest('a[data-pid]'); if (a) Pdp.prefetch(a.dataset.pid, true); }, { passive: true });
const pdpSeen = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  for (const en of entries) if (en.isIntersecting) { pdpSeen.unobserve(en.target); Pdp.prefetch(en.target.dataset.pid); }
}, { rootMargin: '100px' }) : null;
if (pdpSeen) new MutationObserver(() => { for (const a of document.querySelectorAll('a[data-pid]:not([data-pf])')) { a.dataset.pf = '1'; pdpSeen.observe(a); } }).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });

function product(...args) { return lazyRoute('pdp').then((m) => m.product(...args)); } // route-pdp.js

function addLink(...args) { return lazyRoute('request').then((m) => m.addLink(...args)); } // route-request.js

/** Import charges of a whole cart, from the quote: the promise only when every item is covered, else the items customs may charge for. */
function importNote(q, items) {
  const t = (x) => esc(KinanLang.t(x));
  if (q.import_cover === 'all') return !q.taxes_included ? '' : `<span class="ddp" data-ddp>${t('DDP · Duties included')}</span>`;
  if (!['part', 'unknown'].includes(q.import_cover)) return '';
  const names = (q.import_not_covered || []).map((i) => items[i]?.title).filter(Boolean);
  return `<div class="cu-note"><b>${t('Import charges are included for some items only.')}</b> ${t('Customs may ask you to pay on delivery for:')}<ul>${names.map((n) => `<li><bdi>${esc(n)}</bdi></li>`).join('')}</ul></div>`;
}
function deliveryGroups(quote, items) {
  const groups = quote.delivery_groups || [];
  if (!groups.length) return '';
  const t = (label) => esc(KinanLang.t(label));
  return `<p><b>${t('Delivery estimates')}</b></p>${groups.map((group) => {
    const titles = group.line_indexes.map((index) => items[index]).filter(Boolean)
      .map((item) => `${item.title}${item.props ? ` (${item.props})` : ''}`);
    const label = group.kind === 'warehouse' ? 'Warehouse delivery' : 'Direct delivery';
    const estimate = group.days ? `${esc(group.days)} ${t('days')}` : t('Delivery time unavailable');
    return `<p><b>${t(label)} · ${estimate}</b><br><span class="muted">${titles.map(esc).join(' · ')}</span></p>`;
  }).join('')}`;
}

function cart(...args) { return lazyRoute('cart').then((m) => m.cart(...args)); } // route-cart.js

function checkout(...args) { return lazyRoute('checkout').then((m) => m.checkout(...args)); } // route-checkout.js

/** "Pay in 3 with Klarna" under the price (Stripe's message; shows only where Klarna is switched on in Stripe and the currency fits). */
let klarnaEl = null; let klarnaT = null;

const stripeLocale = () => (['ar', 'fr', 'de', 'it', 'es'].includes(KinanLang.lang) ? KinanLang.lang : 'en');

function loadStripe() {
  return new Promise((res, rej) => {
    if (window.Stripe) return res(window.Stripe);
    const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = () => res(window.Stripe); s.onerror = () => rej(new Error('Could not load the payment form. Check your connection.'));
    document.head.append(s);
  });
}

function pay(...args) { return lazyRoute('checkout').then((m) => m.pay(...args)); } // route-checkout.js
function paid(...args) { return lazyRoute('checkout').then((m) => m.paid(...args)); } // route-checkout.js

function ordersList(...args) { return lazyRoute('orders').then((m) => m.ordersList(...args)); } // route-orders.js

const STEPS = [['paid', 'Order confirmed'], ['procuring', 'Preparing your order'], ['awaiting_parcels', 'Quality check'], ['ready_to_ship', 'Checked and packed'], ['shipped', 'Dispatched — in transit to you'], ['delivered', 'Delivered']];
const DIRECT_STEPS = [['paid', 'Order confirmed'], ['procuring', 'Preparing your order'], ['shipped', 'On its way to you'], ['delivered', 'Delivered']];
const RETURN_REASONS = [['damaged', 'Arrived damaged'], ['wrong_item', 'Wrong item'], ['not_as_described', 'Not as described'], ['missing_parts', 'Missing parts'], ['changed_mind', 'Changed my mind'], ['other', 'Other']];
const RETURN_STATUS = { requested: ['Return requested', 'warn'], approved: ['Return approved', 'ok'], refunded: ['Refunded', 'ok'], rejected: ['Return declined', 'bad'] };

// Where the parcel is: the latest step in bold, the earlier ones under "All updates"
const TRACK_STAGE = { 1: 'Left the warehouse', 2: 'With the shipping partner', 3: 'Being returned to the warehouse', 4: 'Left with the shipping partner', 5: 'On the way to your country', 6: 'Arrived in your country', 7: 'At customs', 8: 'Cleared customs', 9: 'With your local post', 10: 'Out for delivery', 11: 'Ready to pick up', 12: 'Delivered', 13: 'Delivery problem', 14: 'Being returned' };

function orderDetail(...args) { return lazyRoute('orders').then((m) => m.orderDetail(...args)); } // route-orders.js
function customsPage(...args) { return lazyRoute('orders').then((m) => m.customsPage(...args)); } // route-orders.js

// ---------- Saved payment cards (kept by Stripe; Kinan only sees brand, last 4 digits and expiry) ----------
const CARD_BRAND = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', diners: 'Diners Club', jcb: 'JCB', unionpay: 'UnionPay', cartes_bancaires: 'Cartes Bancaires' };
const cardName = (c) => CARD_BRAND[c.brand] || 'Card';
const cardExp = (c) => c.exp_month ? `${String(c.exp_month).padStart(2, '0')}/${String(c.exp_year).slice(-2)}` : '';
const CARD_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/></svg>';

function account(...args) { return lazyRoute('account').then((m) => m.account(...args)); } // route-account.js

function savedPage(...args) { return lazyRoute('account').then((m) => m.savedPage(...args)); } // route-account.js

// Countdown clocks (today's deals)
setInterval(() => {
  for (const el of document.querySelectorAll('[data-countdown]')) {
    const left = Math.max(0, Number(el.dataset.countdown) - Date.now());
    if (!left) { el.hidden = true; continue; }
    const d = Math.floor(left / 86400e3), h = Math.floor(left % 86400e3 / 3600e3), m = Math.floor(left % 3600e3 / 60e3), sec = Math.floor(left % 60e3 / 1000);
    el.textContent = `${d ? `${d}${KinanLang.lang === 'ar' ? 'ي' : 'd'} ` : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
}, 1000);

// ---------- recently viewed & similar ----------
const Seen = {
  get() { try { return JSON.parse(localStorage.getItem('kinan_seen') || '[]').filter((x) => typeof x === 'string'); } catch { return []; } },
  add(id) { try { localStorage.setItem('kinan_seen', JSON.stringify([id, ...Seen.get().filter((x) => x !== id)].slice(0, 24))); } catch { /* private mode */ } }
};
function stripSection(title, items, id) {
  return items.length ? `<section class="aisle" ${id ? `id="${id}"` : ''}><div class="sechead"><h2>${title}</h2></div><div class="xstrip">${items.map(productCard).join('')}</div></section>` : '';
}
async function fillSeen(el, skip) {
  const ids = Seen.get().filter((x) => x !== skip).slice(0, 12);
  if (!el || ids.length < 2) return;
  const d = await api(`/api/catalog/many?ids=${encodeURIComponent(ids.join(','))}`).catch(() => ({ items: [] }));
  if (d.items.length >= 2) el.innerHTML = stripSection(KinanLang.t('Recently viewed'), d.items);
}

// ---------- report content, consent for AI (route-report.js) ----------
function openReport(...args) { return lazyRoute('report').then((m) => m.openReport(...args)); } // route-report.js
function askAiConsent(...args) { return lazyRoute('report').then((m) => m.askAiConsent(...args)); } // route-report.js
const say = (s) => KinanLang.t(s);
const FLAG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4.5h12.5l-2.5 4 2.5 4H5"/></svg>';
const flagButton = (attrs) => `<button type="button" class="flagbtn" ${attrs} aria-label="${say('Report')}" title="${say('Report')}">${FLAG}</button>`;
async function report(kind, what) {
  try { if (await openReport({ kind, ...what, t: say, api })) toast(say('Thank you. Our team will check it.')); } catch { toast(say('Could not connect. Try again.')); }
}
const aiConsent = () => K.aiConsent(() => askAiConsent({ t: say }));

// ---------- shopping assistant ----------
const Assist = { msgs: [], open: false, busy: false };
function assistantButton() {
  if (!cfg.ai || document.getElementById('aspanel')) return;
  // Opened from the help dock (helpDock) — one floating button instead of two stacked ones.
  document.body.insertAdjacentHTML('beforeend', `<div id="aspanel" class="aspanel" hidden role="dialog" aria-label="${KinanLang.t('Shopping assistant')}">
      <div class="ashead"><b>✨ ${KinanLang.t('Shopping assistant')}</b><button type="button" id="asclose" aria-label="Close">×</button></div>
      <div class="asbody" id="asbody"></div>
      <form class="asform" id="asform"><input name="m" maxlength="600" autocomplete="off" placeholder="${KinanLang.t('e.g. a gift for my mum under €30')}" required><button class="btn" aria-label="Send">➤</button></form>
    </div>`);

  $('#asclose').onclick = () => { Assist.open = false; $('#aspanel').hidden = true; };
  $('#asform').onsubmit = async (e) => {
    e.preventDefault(); if (Assist.busy) return;
    const text = e.target.m.value.trim(); if (!text) return;
    if (!await aiConsent() || Assist.busy) return;
    e.target.m.value = ''; Assist.msgs.push({ role: 'user', text }); Assist.busy = true; renderAssist();
    try {
      const r = await api('/api/assistant', 'POST', { messages: Assist.msgs.map(({ role, text: t }) => ({ role, text: t })), currency: Locale.get().currency, lang: KinanLang.lang });
      Assist.msgs.push({ role: 'assistant', text: r.reply, items: r.items || [] });
    } catch (err) { Assist.msgs.push({ role: 'assistant', text: err.message, items: [], failed: true }); }
    Assist.busy = false; renderAssist();
  };
}
function toggleAssist(open = !Assist.open) {
  if (!$('#aspanel')) return;
  Assist.open = open; $('#aspanel').hidden = !open;
  if (open) { renderAssist(); $('#asform').m.focus(); }
}
// Checkout and payment are a focused flow: the tab bar is hidden there.
function focusFlow() { if (window.KinanUI) document.body.classList.toggle('in-checkout', KinanUI.fabHiddenFor(location.hash)); }
window.addEventListener('hashchange', focusFlow);
if (document.body) focusFlow(); else document.addEventListener('DOMContentLoaded', focusFlow);
// Help dock: the assistant and WhatsApp behind one button; hidden on checkout and payment, raised on product and cart.
function helpDock() {
  const wa = cfg.whatsapp ? `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent('Hello Kinan')}` : '';
  if ((!cfg.ai && !wa) || document.querySelector('.kn-fab-dock') || !window.KinanUI) return;
  document.body.insertAdjacentHTML('beforeend', KinanUI.renderFabDock({ lang: KinanLang.lang, whatsappUrl: wa, assistant: !!cfg.ai }));
  const dock = document.querySelector('.kn-fab-dock');
  KinanUI.bindFabDock(dock);
  dock.addEventListener('click', (e) => { if (e.target.closest('[data-open-assistant]')) toggleAssist(true); });
  window.addEventListener('hashchange', () => { if (KinanUI.fabHiddenFor(location.hash)) toggleAssist(false); });
}
function renderAssist() {
  const b = $('#asbody'); if (!b) return;
  const hello = `<div class="asmsg bot">${KinanLang.t('Hi! Tell me what you are looking for — a gift, a budget, a room to decorate — and I will find it on Kinan.')}</div><p class="muted small asnote">${KinanLang.t('AI answers can be wrong. Messages go to OpenAI, Anthropic or Google.')}</p>`;
  b.innerHTML = hello + Assist.msgs.map((m, i) => m.role === 'user' ? `<div class="asmsg me" dir="auto">${esc(m.text)}</div>`
    : `<div class="asrow"><div class="asmsg bot" dir="auto">${esc(m.text)}</div>${m.failed ? '' : flagButton(`data-asreport="${i}"`)}</div>${(m.items || []).length ? `<div class="asitems">${m.items.map((p) => `<a href="#/p/${esc(p.id)}" class="asitem">${p.images?.[0] ? `${K.img(p.images[0], 120, 'alt="" loading="lazy"')}` : ''}<span><b dir="auto">${esc(T(p)).slice(0, 70)}</b><span class="small">${money(p.min_price, p.currency)}</span>${p.why ? `<span class="muted small" dir="auto">${esc(p.why)}</span>` : ''}</span></a>`).join('')}</div>` : ''}`).join('')
    + (Assist.busy ? `<div class="asmsg bot muted">${KinanLang.t('Thinking…')}</div>` : '');
  for (const f of $$('[data-asreport]', b)) f.onclick = () => report('assistant', { text: Assist.msgs[f.dataset.asreport].text });
  b.scrollTop = b.scrollHeight;
}

function codePage(...args) { return lazyRoute('account').then((m) => m.codePage(...args)); } // route-account.js
function giftcardsPage(...args) { return lazyRoute('account').then((m) => m.giftcardsPage(...args)); } // route-account.js

// ---------- sale campaigns (Black Friday…) ----------
// A countdown is shown only for a real, future end time sent by the server — never a made-up timer.
const validEnd = (ts) => { const n = Number(ts); return Number.isFinite(n) && n > Date.now() ? n : 0; };
// Home opens on the products (owner request): one scrolling row leads to Christmas and the departments. Services live in Account.
const homeChips = () => !depts().length ? '' : `<a class="chip on" href="#/">${KinanLang.t('All')}</a>${xmasLive() ? `<a class="chip" href="#/x/christmas">🎄 ${KinanLang.t('Christmas Shop')}</a>` : ''}${depts().map((d) => `<a class="chip" href="#/x/${esc(d.id)}">${d.emoji || ''} ${esc(KinanLang.lang === 'ar' && d.name_ar ? d.name_ar : d.name)}</a>`).join('')}`;

function campaignBand() {
  const c = cfg.campaign; if (!c) return '';
  const name = esc(KinanLang.lang === 'ar' ? c.name_ar : c.name);
  return c.live
    ? `<a class="camp-band live" href="#/deals"><div><span class="cb-kicker">🖤 ${name}</span><b>${KinanLang.t('Up to')} ${c.max_pct}% ${KinanLang.t('off')} · ${KinanLang.t('new deals every day')}</b><span class="cb-sub">${KinanLang.t('Ends in')} <span class="countdown" data-countdown="${c.ends}" data-no-tr></span></span></div><span class="cb-cta">${KinanLang.t('Shop the sale')}</span></a>`
    : `<div class="camp-band soon"><div><span class="cb-kicker">🖤 ${name}</span><b>${KinanLang.t('Starts in')} <span class="countdown" data-countdown="${c.starts}" data-no-tr></span></b><span class="cb-sub">${KinanLang.t('Up to')} ${c.max_pct}% ${KinanLang.t('off')} — ${KinanLang.t('turn on notifications to hear first')}</span></div>${'Notification' in window && Notification.permission !== 'granted' ? `<button class="cb-cta" id="campnotify">${KinanLang.t('Notify me')}</button>` : ''}</div>`;
}
document.addEventListener('click', async (e) => {
  if (e.target.closest('#campnotify')) {
    e.preventDefault();
    if (sessionReady) await sessionReady;
    if (!me) { location.hash = `#/signin/${encodeURIComponent('/')}`; return; }
    try { await K.enablePush('shop'); toast(KinanLang.t('We will let you know when the sale starts')); e.target.closest('#campnotify')?.remove(); } catch (err) { toast(err.message); }
  }
});
async function paintDealCards(el, { shelf = false } = {}) {
  const ids = cfg.deals?.ids || [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const { items } = ids.length
      ? await api('/api/catalog/many?ids=' + encodeURIComponent(ids.join(',')), 'GET', undefined, { signal: controller.signal })
      : { items: [] };
    if (!el.isConnected) return;
    if (items.length) {
      const cards = shelf ? items : [...items].sort((a, b) => (b.deal?.pct || 0) - (a.deal?.pct || 0));
      el.innerHTML = cards.map(productCard).join('');
    } else if (shelf) {
      el.closest('#dealsrow')?.remove();
    } else {
      el.innerHTML = KinanUI.renderEmpty({ title: KinanLang.t('No deals right now'), desc: KinanLang.t('New deals every day at midnight'), actionsHtml: `<a class="btn" href="#/">${KinanLang.t('Back to shop')}</a>` });
    }
  } catch {
    if (!el.isConnected) return;
    el.innerHTML = KinanUI.renderEmpty({ title: KinanLang.t('Deals could not load'), actionsHtml: `<button type="button" class="btn sm ghost">${KinanLang.t('Try again')}</button>` });
    const retry = el.querySelector('button');
    retry.onclick = async () => { retry.disabled = true; await paintDealCards(el, { shelf }); };
  } finally { clearTimeout(timer); }
}

async function dealsPage() {
  const v = $('#view');
  const c = cfg.campaign && cfg.campaign.live ? cfg.campaign : null;
  const title = c ? (KinanLang.lang === 'ar' ? c.name_ar : c.name) : KinanLang.t('Today’s deals');
  const ends = cfg.deals && validEnd(cfg.deals.ends);
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} ${KinanLang.t('Back to shop')}</a>
    ${KinanUI.renderBand({ title, desc: cfg.deals ? KinanLang.t('New deals every day at midnight') : '', art: 'waiting', metaHtml: ends ? `<span class="kn-tag">${KinanLang.t('Ends in')} <span class="countdown" data-countdown="${ends}" data-no-tr></span></span>` : '' })}
    <div class="grid" id="dealgrid">${Array.from({ length: 8 }, () => '<div class="skeleton" style="aspect-ratio:1"></div>').join('')}</div>`;
  await paintDealCards(v.querySelector('#dealgrid'));
}

function pointsPage(...args) { return lazyRoute('account').then((m) => m.pointsPage(...args)); } // route-account.js

// ---------- search by photo ----------
let photoResult = null;
let photoSearchVersion = 0;
async function photoSource() {
  if (!await aiConsent()) return;
  const d = document.createElement('dialog');
  d.id = 'photo-source';
  d.dir = KinanLang.lang === 'ar' ? 'rtl' : 'ltr';
  d.setAttribute('aria-labelledby', 'photo-source-title');
  d.innerHTML = `<form method="dialog" class="stack">
    <h2 id="photo-source-title">${esc(KinanLang.t('Search by photo'))}</h2>
    <button class="btn" type="button" data-picker="scamcapture">${esc(KinanLang.t('Open camera'))}</button>
    <button class="btn ghost" type="button" data-picker="scamfile">${esc(KinanLang.t('Open gallery'))}</button>
    <button class="btn quiet">${esc(KinanLang.t('Cancel'))}</button>
  </form>`;
  d.addEventListener('close', () => d.remove(), { once: true });
  for (const button of $$('[data-picker]', d)) button.onclick = () => {
    d.close();
    $('#' + button.dataset.picker).click();
  };
  document.body.append(d);
  d.showModal();
}
function shrinkPhoto(file, max = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo could not be opened')); };
    img.src = url;
  });
}
// A small copy for the supplier's image search, which takes at most 100 KB
async function searchPhoto(file) {
  for (const [max, q] of [[640, 0.8], [520, 0.72], [420, 0.66], [340, 0.6]]) {
    const data = await shrinkPhoto(file, max, q);
    if ((data.length - data.indexOf(',') - 1) * 3 / 4 <= 95 * 1024) return data;
  }
  return null;
}
async function searchByPhoto(file) {
  if (!file || !await aiConsent()) return;
  const version = ++photoSearchVersion;
  const country = window.KinanCountry;
  const isCurrent = () => version === photoSearchVersion && country === window.KinanCountry;
  let data;
  try { data = await shrinkPhoto(file); } catch (e) { if (isCurrent()) toast(e.message); return; }
  if (!isCurrent()) return;
  // The search starts as soon as the photo is chosen or taken: first what it shows, then the products
  photoResult = { image: data, loading: 'look', country };
  if (location.hash === '#/photo') photoPage(); else location.hash = '#/photo';
  const compact = searchPhoto(file).catch(() => null);
  try {
    const recognized = await api('/api/search/image', 'POST', { image: data, include_catalog: true });
    if (!isCurrent()) return;
    if (!recognized.query) {
      photoResult = { image: data, country, message: recognized.message };
    } else {
      const items = recognized.items || [];
      photoResult = { image: data, country, query: recognized.query, items };
      if (!items.some((item) => item.match === 'exact')) {
        photoResult.loading = 'search';
        if (location.hash === '#/photo') photoPage();
        const small = await compact;
        if (!isCurrent()) return;
        const found = await api('/api/search/image/products', 'POST', { search_image: small, query: recognized.query, alternatives: recognized.alternatives, criteria: recognized.criteria });
        if (!isCurrent()) return;
        photoResult = { ...photoResult, loading: null, items: found.items || items, message: found.message };
      }
    }
  } catch (e) {
    if (!isCurrent()) return;
    photoResult = { ...photoResult, loading: null, error: e.message };
  }
  if (location.hash === '#/photo') photoPage();
  else refreshPhotoAlternatives();
  photoPrices(version);
  if (photoResult.items?.some((item) => item.importing)) void followPhotoImport(version);
}

// Prices arrive card by card (3 at a time): KINAN's price for the customer's country, or "price unavailable"
async function photoPrices(version) {
  for (let round = 0; round < 4; round++) {
    const r = photoResult; if (!r?.items || version !== photoSearchVersion || r.country !== window.KinanCountry) return;
    const refs = r.items.filter((x) => x.price_status === 'pending' && !x.importing).slice(0, 3).map((x) => x.ref);
    if (!refs.length) return;
    let got;
    try { got = await api('/api/search/image/quotes', 'POST', { refs }); } catch { got = { quotes: refs.map((ref) => ({ ref, price_status: 'unavailable', reason: 'Price unavailable right now — try again later' })) }; }
    if (version !== photoSearchVersion || photoResult !== r || r.country !== window.KinanCountry) return;
    for (const q of got.quotes || []) { const it = r.items.find((x) => x.ref === q.ref); if (it) Object.assign(it, q, { image: it.image || q.image || null }); }
    if (location.hash === '#/photo') paintPhotoCards();
    else refreshPhotoAlternatives();
  }
  // cards further down are priced when opened
  const r = photoResult; if (r && r.items) { r.items.forEach((x) => { if (x.price_status === 'pending' && !x.importing) x.price_status = 'open'; }); if (location.hash === '#/photo') paintPhotoCards(); }
}

async function followPhotoImport(version) {
  const result = photoResult;
  const item = result.items.find((row) => row.importing);
  const current = () => version === photoSearchVersion && photoResult === result && result.country === window.KinanCountry;
  for (let attempt = 0; attempt < 8; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    if (!current()) return;
    try {
      const { quotes } = await api('/api/search/image/quotes', 'POST', { refs: [item.ref], status_only: true });
      if (!current()) return;
      const updated = quotes?.[0];
      if (!updated?.in_kinan) continue;
      Object.assign(item, updated, { image: updated.image || item.image });
      if (location.hash === '#/photo') paintPhotoCards(); else refreshPhotoAlternatives();
      if (updated.listing_id) break;
    } catch { /* The next status check can recover from a temporary failure. */ }
  }
  if (!current()) return;
  item.importing = false;
  if (item.price_status === 'pending') item.price_status = 'open';
  if (location.hash === '#/photo') paintPhotoCards(); else refreshPhotoAlternatives();
}

function photoCard(item) {
  const href = item.listing_id ? `#/p/${esc(item.listing_id)}` : `#/photo/item/${esc(item.ref)}`;
  const tag = item.importing && !item.listing_id ? KinanLang.t('Checking product…') : item.price_status === 'ready' ? money(item.price, item.currency)
    : item.price_status === 'pending' ? KinanLang.t('Calculating price…')
    : item.price_status === 'open' ? KinanLang.t('See price') : KinanLang.t('Price unavailable');
  const note = item.price_status === 'unavailable' || item.price_status === 'review' ? (item.reason || 'Price unavailable — not for sale until Kinan verifies it') : item.days ? `${KinanLang.t('Delivery')} ${item.days} ${KinanLang.t('days')}` : '';
  const duty = item.price_status === 'ready' && item.import_duty_at_checkout ? `<div class="muted small">${esc(KinanLang.t('+ EU import duty at checkout'))}</div>` : '';
  return `<a class="card photo-card" href="${href}" data-ref="${esc(item.ref || item.listing_id)}">
    <div class="ph">${item.image ? K.img(item.image, 350, 'alt="" loading="lazy"') : noImg}<span class="tag${item.price_status === 'ready' ? '' : ' muted'}" data-price>${esc(tag)}</span></div>
    <div class="body"><div class="t" dir="auto" data-no-tr>${esc(T(item))}</div>
      <div class="small"><span class="pill ${item.match === 'exact' ? 'ok' : ''}">${esc(KinanLang.t(item.match === 'exact' ? 'Exact match' : 'Similar'))}</span></div>
      ${note ? `<div class="muted small">${esc(KinanLang.t(note))}</div>` : ''}${duty}
      <div class="muted small">${esc(KinanLang.t('Sold by'))} <b>${esc(item.shop || 'Kinan')}</b></div></div></a>`;
}
function paintPhotoCards() {
  const r = photoResult; const box = $('#photocards'); if (!box || !r || !r.items) return;
  const exact = r.items.filter((x) => x.match === 'exact'); const similar = r.items.filter((x) => x.match !== 'exact');
  box.innerHTML = (exact.length ? `<h2 class="photosec">${esc(KinanLang.t('Matching products'))}</h2><div class="grid">${exact.map(photoCard).join('')}</div>` : '')
    + (similar.length ? `<h2 class="photosec">${esc(KinanLang.t('Similar products'))}</h2><div class="grid">${similar.map(photoCard).join('')}</div>` : '');
}

function photoPage() {
  const v = $('#view'); const r = photoResult;
  if (!r || r.country !== window.KinanCountry) { location.hash = '#/'; return; }
  const head = `<div class="photohead"><img src="${esc(r.image)}" alt=""><div><h1 style="font-size:22px">${esc(KinanLang.t('Search by photo'))}</h1>${r.query ? `<p dir="auto" class="muted">${esc(KinanLang.t('Looks like'))} <b data-no-tr>${esc(r.query)}</b></p>` : ''}<button class="btn quiet" type="button" id="again">${esc(KinanLang.t('Another photo'))}</button></div></div>`;
  const items = r.items || [];
  const message = r.loading === 'look' ? 'Looking at your photo…' : 'Looking for more matches…';
  const progress = r.loading ? `<div class="photo-progress stack" role="status"><p class="muted">${esc(KinanLang.t(message))}</p><progress aria-label="${esc(KinanLang.t(message))}"></progress></div>` : '';
  const content = items.length ? '<div id="photocards"></div>'
    : r.loading ? skeletonGrid()
    : KinanUI.renderEmpty({ art: 'search', title: KinanLang.t(r.error || r.message || 'We could not find a product close to your photo'), desc: KinanLang.t('Try another photo, or search with words.') });
  v.innerHTML = `<a class="back" href="#/">${ICONS.back} Shop</a>${head}${progress}${content}`;
  if (items.length) paintPhotoCards();
  $('#again').onclick = photoSource;
}

function photoAlternatives(key) {
  const result = photoResult;
  if (!result || result.country !== window.KinanCountry) return '';
  const items = result.items || [];
  const identifies = (item) => item.listing_id === key || item.ref === key;
  if (!items.some(identifies)) return '';
  const other = items.filter((item) => !identifies(item)).slice(0, 8);
  return other.length ? `<section class="stack"><h2 class="photosec">${esc(KinanLang.t('More matches from your photo'))}</h2><div class="grid">${other.map(photoCard).join('')}</div></section>` : '';
}

function refreshPhotoAlternatives() {
  const section = $('[data-photo-alternatives]');
  if (section) section.innerHTML = photoAlternatives(section.dataset.photoAlternatives);
}

// A product found by photo that Kinan does not sell yet: Kinan's own page (photos, options, price for the customer's
// country). "Add to cart" checks stock, shipping and price again and puts it through Kinan's product review first.
async function photoItemPage(ref) {
  const v = $('#view');
  v.innerHTML = `<div class="pdp"><div class="skeleton" style="aspect-ratio:1"></div><div class="stack"><div class="skeleton" style="height:32px"></div><div class="skeleton" style="height:120px"></div></div></div>`;
  let p;
  const country = window.KinanCountry;
  const current = () => location.hash === `#/photo/item/${ref}` && country === window.KinanCountry;
  try { p = await api(`/api/search/image/item/${encodeURIComponent(ref)}`); } catch (e) {
    if (!current()) return;
    v.innerHTML = `<a class="back" href="#/photo">${ICONS.back} ${esc(KinanLang.t('Search by photo'))}</a>${KinanUI.renderEmpty({ art: 'search', role: 'alert', title: KinanLang.t(e.message) })}`; return;
  }
  if (!current()) return;
  if (p.listing_id) { location.replace(`#/p/${p.listing_id}`); return; }
  let sku = p.skus.find((s) => s.purchasable) || p.skus.find((s) => s.in_stock) || p.skus[0]; let qty = 1; let imgIdx = 0; let optImg = false;
  const days = p.delivery ? (p.delivery.min_days && p.delivery.min_days < p.delivery.max_days ? `${p.delivery.min_days}–${p.delivery.max_days}` : String(p.delivery.max_days)) : '';
  v.innerHTML = `<a class="back" href="#/photo">${ICONS.back} ${esc(KinanLang.t('Search by photo'))}</a>
    <div class="pdp">
      <div class="gallery"><div class="main" id="mainimg"></div>
        ${p.images.length > 1 ? `<div class="thumbs">${p.images.map((u, i) => `<button data-i="${i}" aria-label="Photo ${i + 1}">${K.img(u, 120, 'alt="" loading="lazy"')}</button>`).join('')}</div>` : ''}</div>
      <div class="stack-lg" style="align-content:start">
        <div class="stack">
          <div class="muted row" style="gap:8px">${shopLogo({ name: p.shop.name }, 'sm')}<span>${esc(KinanLang.t('Sold by'))} <b>${esc(p.shop.name)}</b></span></div>
          <h1 style="font-size:clamp(22px,3.4vw,30px)" dir="auto" data-no-tr>${esc(p.title)}</h1>
          <div id="price"></div>
        </div>
        ${p.option_groups ? `<div class="stack" id="optgroups">${p.option_groups.map((g, gi) => `<div class="optgroup"><div class="oghead"><b>${esc(optName(g.name))}:</b><span data-ogsel="${gi}"></span></div>
          <div class="variants">${g.values.map((o) => `<button type="button" data-og="${gi}" data-ov="${esc(o.value)}" class="${o.image ? 'pic' : ''}">${o.image ? K.img(o.image, 120, 'alt="" loading="lazy"') : ''}<span>${esc(o.value)}</span></button>`).join('')}</div></div>`).join('')}</div>`
        : p.skus.length > 1 ? `<div class="stack"><h3>${esc(KinanLang.t('Option'))}</h3><div class="variants" id="variants">${p.skus.map((s) => `<button data-sku="${esc(s.id)}" ${s.in_stock || p.review_required ? '' : 'disabled'}>${esc(variantLabel(s.props))}</button>`).join('')}</div></div>` : ''}
        ${p.review_required ? '' : `<div class="row"><div class="qty"><button type="button" id="qm" aria-label="Less">−</button><input id="qv" inputmode="numeric" value="1" aria-label="Quantity"><button type="button" id="qp" aria-label="More">+</button></div><span class="muted" id="stock"></span></div>
        <div class="row"><button class="btn" id="add" style="flex:1">${esc(KinanLang.t('Add to cart'))}</button></div>`}
        <div class="small" id="photonote" role="status"></div>
        ${days ? `<div class="panel flat stack small"><div class="eta"><div><span class="muted">${esc(KinanLang.t('Delivery'))}</span><b>${esc(days)} ${esc(KinanLang.t('days'))}</b></div><div><span class="muted">Tracking</span><b>Included</b></div></div>
          <div class="muted">This item is sent in its own parcel, so it may arrive separately from your other items.</div></div>` : ''}
        ${p.safety ? `<details class="panel flat small"><summary><b>${KinanLang.t('Product safety')}</b></summary><div class="desc" style="margin-top:8px"><ul style="margin:0 0 8px;padding-inline-start:18px">${p.safety.warnings.map((w) => `<li dir="auto">${esc(w)}</li>`).join('')}</ul><p><b>${KinanLang.t('EU responsible person')}:</b> ${esc(p.safety.responsible.name)}, ${esc(p.safety.responsible.address)}, ${esc(p.safety.responsible.email)}</p>${p.safety.manufacturer ? `<p><b>${KinanLang.t('Manufacturer')}:</b> ${esc(p.safety.manufacturer.name)}${p.safety.manufacturer.address ? `, ${esc(p.safety.manufacturer.address)}` : ''}</p>` : ''}</div></details>` : ''}
        <details class="panel flat small"><summary><b>${esc(KinanLang.t('Returns'))}</b></summary><p class="desc" style="margin-top:8px">${esc(p.return_policy || 'Returns are accepted only for items that arrive damaged or different from the listing. Contact Kinan support within 7 days of delivery with photos.')}</p></details>
        ${p.description ? `<details class="panel flat pdesc"><summary><b>${KinanLang.t('About this product')}</b></summary><p class="desc" dir="auto" data-no-tr style="margin-top:8px">${esc(p.description)}</p></details>` : ''}
      </div>
    </div><div data-photo-alternatives="${esc(ref)}">${photoAlternatives(ref)}</div>`;
  const note = (text, kind = 'muted') => { const el = $('#photonote'); if (el) el.innerHTML = text ? `<span class="${kind}">${esc(KinanLang.t(text))}</span>` : ''; };
  const paint = () => {
    const img = optImg && sku.image ? sku.image : p.images[imgIdx];
    $('#mainimg').innerHTML = img ? K.img(img, 640, `alt="${esc(p.title)}" fetchpriority="high" decoding="async"`) : noImg;
    $$('.thumbs button').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === imgIdx));
    $$('#variants button').forEach((b) => b.classList.toggle('on', b.dataset.sku === sku.id));
    $('#price').innerHTML = sku.price_status === 'ready'
      ? `<span class="tag lg">${money(sku.price * qty, p.currency)}</span> <span class="muted small">${esc(KinanLang.t('Price for delivery to'))} ${esc(countryName(window.KinanCountry || Locale.get().country))}</span>${p.taxes_included ? `<div class="muted small"><span class="ddp" data-ddp>${esc(KinanLang.t('DDP · Duties included'))}</span> ${esc(KinanLang.t('Import duty and taxes for your country are included in this price — nothing more to pay on delivery.'))}</div>` : ''}`
      : `<span class="tag lg muted">${esc(KinanLang.t('Price unavailable'))}</span>`;
    if (p.review_required) { note(p.reason); return; }
    $('#stock').textContent = KinanLang.t(sku.in_stock ? (sku.stock < 20 ? `Only ${sku.stock} left` : 'In stock') : 'Out of stock');
    const ok = p.purchasable && sku.purchasable;
    $('#add').disabled = !ok;
    note(ok ? '' : p.reason || (sku.price_status === 'ready' ? 'This option cannot be bought right now — choose another' : 'Price unavailable — not for sale until Kinan verifies it'), 'warn');
    $('#qv').value = qty;
  };
  $$('.thumbs button').forEach((b) => b.onclick = () => { imgIdx = Number(b.dataset.i); optImg = false; paint(); });
  $$('#variants button').forEach((b) => b.onclick = () => { sku = p.skus.find((s) => s.id === b.dataset.sku); qty = Math.min(qty, Math.max(1, sku.stock)); optImg = true; paint(); });
  if (p.option_groups) {
    let pick = [...(sku.pick || [])];
    const match = (pk) => p.skus.find((s) => s.pick && s.pick.every((x, i) => x === pk[i]));
    const paintOpts = () => {
      $$('[data-og]').forEach((b) => {
        const gi = Number(b.dataset.og); const val = b.dataset.ov; const t = match(pick.map((x, i) => (i === gi ? val : x)));
        b.classList.toggle('on', pick[gi] === val); b.classList.toggle('na', !t || !t.in_stock);
        b.disabled = !p.skus.some((s) => s.pick && s.pick[gi] === val && s.in_stock);
      });
      $$('[data-ogsel]').forEach((el) => { el.textContent = pick[Number(el.dataset.ogsel)] || ''; });
    };
    $$('[data-og]').forEach((b) => b.onclick = () => {
      const gi = Number(b.dataset.og); pick[gi] = b.dataset.ov;
      let s = match(pick);
      if (!s || !s.in_stock) { const ok = p.skus.filter((x) => x.pick && x.pick[gi] === pick[gi] && x.in_stock); s = ok.sort((a, c) => c.pick.filter((x, i) => x === pick[i]).length - a.pick.filter((x, i) => x === pick[i]).length)[0] || s; if (s) pick = [...s.pick]; }
      if (s) { sku = s; qty = Math.min(qty, Math.max(1, sku.stock)); optImg = true; }
      paintOpts(); paint();
    });
    paintOpts();
  }
  if (p.review_required) { paint(); return; }
  const setQty = (n) => { qty = Math.max(1, Math.min(Number(n) || 1, sku.stock || 1, 999)); paint(); };
  $('#qm').onclick = () => setQty(qty - 1); $('#qp').onclick = () => setQty(qty + 1); $('#qv').onchange = (e) => setQty(e.target.value);
  $('#add').onclick = async () => {
    if (!requireBuyer(`/photo/item/${ref}`)) return;
    const btn = $('#add'); btn.disabled = true; note('Checking stock, shipping and price…');
    try {
      const out = await api(`/api/search/image/item/${encodeURIComponent(ref)}/cart`, 'POST', { option: sku.id });
      if (out.state === 'active' && out.listing_id) {
        if (out.item) { Cart.add({ ...out.item, qty }); toast(KinanLang.t('Added to cart')); }
        location.hash = `#/p/${out.listing_id}`; return;
      }
      p.purchasable = false; p.reason = out.message; paint();
    } catch (e) { note(e.message, 'bad'); btn.disabled = false; }
  };
  paint();
}

function walletPage(...args) { return lazyRoute('account').then((m) => m.walletPage(...args)); } // route-account.js

const REQ = { new: ['Waiting for Kinan’s price', 'warn'], quoted: ['Price ready', 'ok'], listed: ['Now in the shop', 'ok'], declined: ['Not available', 'bad'], accepted: ['Added to your cart', 'ok'] };
function requestPage(...args) { return lazyRoute('request').then((m) => m.requestPage(...args)); } // route-request.js

// Sign in with a phone number: number → code by SMS or WhatsApp (st.wa) → signed in (a new number creates the account)
function phoneSignin(next, step = 'num', st = {}) {
  const t = (x) => KinanLang.t(x);
  $('#view').innerHTML = `<div class="auth" style="min-height:70vh"><form class="panel stack" id="pf">
      <h2>${t(st.wa ? 'Sign in with WhatsApp' : 'Sign in with your phone')}</h2>
      ${step === 'num' ? `<label class="field">${t('Mobile number')}<input name="phone" type="tel" inputmode="tel" required autocomplete="tel" placeholder="+356 7912 3456" value="${esc(st.phone || '')}"></label>
        <span class="muted small">${t(st.wa ? 'With the country code. We send you a 6-digit code on WhatsApp.' : 'With the country code. We send you a 6-digit code by SMS.')}</span>`
      : `<p>${t('We sent a code to')} <b dir="ltr">${esc(st.masked || st.phone)}</b></p>
        <label class="field">${t('6-digit code')}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required></label>
        <label class="field">${t('Your name (new customers)')}<input name="name" autocomplete="name"></label>
        <a href="#" class="muted small" id="pagain">${t('Send a new code')}</a>`}
      <div class="error" id="perr">${esc(st.err || '')}</div>
      <button class="btn">${step === 'num' ? t('Send code') : t('Sign in')}</button>
      <a href="#" class="muted small" id="pback">${t('Use email instead')}</a>
    </form></div>`;
  $('#pback').onclick = (e) => { e.preventDefault(); signin(encodeURIComponent(next)); };
  const again = $('#pagain'); if (again) again.onclick = (e) => { e.preventDefault(); phoneSignin(next, 'num', { phone: st.phone, wa: st.wa }); };
  $('#pf').onsubmit = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const btn = e.target.querySelector('button.btn'); btn.disabled = true;
    try {
      if (step === 'num') { const r = await api('/api/auth/phone/start', 'POST', { phone: f.phone, lang: KinanLang.lang, ...(st.wa ? { channel: 'whatsapp' } : {}) }); return phoneSignin(next, 'code', { phone: f.phone, masked: r.phone, wa: st.wa }); }
      const r = await api('/api/auth/phone/verify', 'POST', { phone: st.phone, code: f.code, name: f.name, lang: KinanLang.lang });
      me = asMe(r.user); linkPendingPush(); toast(r.created ? 'Welcome to Kinan' : 'Signed in'); Book.sync();
      location.hash = '#' + next; if (location.hash === '#' + next) route();
    } catch (err) { $('#perr').textContent = err.message; btn.disabled = false; }
  };
}

function signin(next, mode = 'in', msg = '') {
  next = next ? decodeURIComponent(next) : '/';
  const other = me && me.role !== 'buyer';
  $('#view').innerHTML = `<div class="auth" style="min-height:70vh"><form class="panel stack" id="lf">
      <h2>${mode === 'in' ? 'Sign in to Kinan' : 'Create your Kinan account'}</h2>
      <div class="seg"><button type="button" data-m="in" class="${mode === 'in' ? 'on' : ''}">Sign in</button><button type="button" data-m="up" class="${mode === 'up' ? 'on' : ''}">Create account</button></div>
      ${other ? `<p class="muted">You’re signed in as a ${esc(me.role)}. Sign in with a customer account to shop.</p>` : ''}
      <div id="contas"></div>
      ${K.googleButton(cfg, 'shop', '#' + next)}
      ${cfg.phone_signin ? `<button type="button" class="btn gbtn block" id="phonego">📱 <span>${KinanLang.t('Continue with phone number')}</span></button>` : ''}
      ${mode === 'up' ? '<label class="field">Name<input name="name" required autocomplete="name"></label>' : ''}
      <label class="field">Email<input name="email" type="email" required autocomplete="username"></label>
      <label class="field">Password<input name="password" type="password" required minlength="${mode === 'up' ? 8 : 1}" autocomplete="${mode === 'up' ? 'new-password' : 'current-password'}"></label>
      ${mode === 'up' ? '<span class="muted">At least 8 characters. By creating an account you agree to the <a href="/terms" target="_blank">Terms of Service</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</span>' : '<span class="muted small">By continuing you agree to the <a href="/terms" target="_blank">Terms of Service</a> and <a href="/privacy" target="_blank">Privacy Policy</a>.</span>'}
      <div class="error">${esc(msg)}</div>
      <button class="btn">${mode === 'in' ? 'Sign in' : 'Create account'}</button>
      ${mode === 'in' ? '<a class="muted small" href="/reset?app=shop">Forgot your password?</a>' : ''}
    </form></div>`;
  $$('.seg button').forEach((b) => b.onclick = () => signin(encodeURIComponent(next), b.dataset.m));
  if (!other) K.continueAs($('#contas'), 'shop', (r) => {
    me = asMe(r.user); linkPendingPush(); toast(r.created ? 'Welcome to Kinan' : 'Signed in'); Book.sync();
    location.hash = '#' + next; if (location.hash === '#' + next) route();
  });
  const pg = $('#phonego'); if (pg) pg.onclick = () => phoneSignin(next);
  const wa = $('[data-wa]'); if (wa) wa.onclick = () => phoneSignin(next, 'num', { wa: true });
  $('#lf').onsubmit = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const btn = e.target.querySelector('button.btn:not([type="button"])'); btn.disabled = true;
    try {
      if (mode === 'up' && cfg.signup_email_code) { const r = await api('/api/auth/email/start', 'POST', { email: f.email, lang: KinanLang.lang }); return emailCodeStep(next, f, r.resend_in); }
      if (mode === 'up') await api('/api/auth/register', 'POST', { ...f, role: 'buyer' });
      await passwordSignin(next, mode, f);
    } catch (err) { signin(encodeURIComponent(next), mode, err.message); }
  };
}
async function passwordSignin(next, mode, f) {
  const r = await api('/api/auth/login', 'POST', { email: f.email, password: f.password, app: 'shop' });
  if (asMe(r.user).role !== 'buyer') { if (K.inApp) await K.disablePush().catch(() => {}); await api('/api/auth/logout', 'POST'); return signin(encodeURIComponent(next), mode, 'This is not a customer account. Sellers sign in at the Seller Center.'); }
  me = asMe(r.user);
  if (me.display_currency !== undefined) Locale.set({ cur: me.display_currency });
  else if (Locale.get().cur) api('/api/buyer/profile', 'PATCH', { display_currency: Locale.get().cur }).catch(() => {});
  linkPendingPush(); toast(mode === 'up' ? 'Welcome to Kinan' : 'Signed in'); Book.sync();
  location.hash = '#' + next; if (location.hash === '#' + next) route();
}
// A new customer types the 6-digit code from the email; the account is created only then. `f` (name, email, password) stays in memory.
function emailCodeStep(next, f, wait = 60) {
  const t = (x) => KinanLang.t(x);
  $('#view').innerHTML = `<div class="auth" style="min-height:70vh"><form class="panel stack" id="ef">
      <h2>${t('Confirm your email')}</h2>
      <p>${t('We sent a code to')} <b dir="ltr" style="overflow-wrap:anywhere">${esc(f.email)}</b></p>
      <label class="field">${t('6-digit code')}<input name="code" dir="ltr" inputmode="numeric" autocomplete="one-time-code" pattern="\\d{6}" maxlength="6" required style="text-align:center;font-size:24px;font-weight:700;letter-spacing:6px"></label>
      <span class="muted small">${t('The code works for 10 minutes. If you do not see the email, look in your spam folder.')}</span>
      <div class="error" id="eerr" role="alert"></div>
      <button class="btn">${t('Create account')}</button>
      <button type="button" class="btn ghost" id="eagain"></button>
      <a href="#" class="muted small" id="eback">${t('Use another email')}</a>
    </form></div>`;
  const input = $('#ef input'); const again = $('#eagain'); const err = (m) => { $('#eerr').textContent = t(m); }; input.focus();
  const until = Date.now() + wait * 1000;
  const tick = () => {
    if (!again.isConnected) return; const left = Math.ceil((until - Date.now()) / 1000);
    again.disabled = left > 0; again.textContent = left > 0 ? `${t('Send a new code')} (${left})` : t('Send a new code'); if (left > 0) setTimeout(tick, 1000);
  };
  tick();
  again.onclick = async () => {
    again.disabled = true; err('');
    try { const r = await api('/api/auth/email/start', 'POST', { email: f.email, lang: KinanLang.lang }); emailCodeStep(next, f, r.resend_in); toast('We sent a new code'); } catch (e) { err(e.message); again.disabled = false; }
  };
  $('#eback').onclick = (e) => { e.preventDefault(); signin(encodeURIComponent(next), 'up'); $('#lf [name=name]').value = f.name || ''; $('#lf [name=email]').focus(); };
  $('#ef').onsubmit = async (e) => {
    e.preventDefault(); const btn = $('#ef button.btn'); btn.disabled = true; err('');
    try { await api('/api/auth/register', 'POST', { ...f, code: input.value, role: 'buyer' }); } catch (x) { err(x.message); btn.disabled = false; input.select(); return; }
    try { await passwordSignin(next, 'up', f); } catch (x) { signin(encodeURIComponent(next), 'in', x.message); } // the account exists now
  };
}

// ---------- install prompt ----------
let deferredInstall = null;
if (!K.inApp) window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; wireInstall(); });
function wireInstall() {
  const b = $('#installbtn'); if (!b) return;
  b.style.display = deferredInstall ? 'inline-flex' : 'none';
  b.onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; b.style.display = 'none'; };
}

// ---------- boot ----------
(async () => {
  if (K.inApp) {
    const style = document.createElement('style');
    style.textContent = '#installbtn,a[href^="/download"]{display:none!important}';
    document.head.append(style);
    let modal = false;
    new MutationObserver(() => {
      const open = !!document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])');
      if (modal !== open) {
        modal = open;
        window.KinanNative.call('modal', { open }).catch(() => {});
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'aria-modal'] });
  }
  updateBadge();
  const params = new URLSearchParams(location.search);
  const loginError = K.takeLoginError();
  // Back from a bank check (3-D Secure) or a wallet app: confirm the payment with Stripe before showing the order
  const backFromPay = params.get('order');
  if (backFromPay) {
    const result = params.get('redirect_status');
    const place = result === 'failed' ? ['paid', '/failed'] : result ? ['paid', ''] : ['orders', ''];
    history.replaceState(null, '', `/shop#/${place[0]}/${encodeURIComponent(backFromPay)}${place[1]}`);
    if (params.get('redirect_status') === 'succeeded') await api(`/api/buyer/orders/${encodeURIComponent(backFromPay)}/confirm-card`, 'POST').catch(() => {});
  }
  const savedCountry = DeliveryCountry.get();
  if (['', '#', '#/'].includes(location.hash)) {
    window.KinanCountry = savedCountry || undefined;
    firstCatalog = fetchCatalogPage(catalogQuery({ q: '', limit: catalogPageSize, offset: 0 }));
    firstCatalog.promise.catch(() => {}); // The home route may consume the result after configuration loads.
  }
  const configReady = api('/api/config/public').catch(() => cfg);
  sessionReady = api('/api/me').then(asMe).catch(() => null).then((user) => {
    me = user; renderTabbar();
    if (me?.role === 'buyer') {
      if (me.display_currency !== undefined) Locale.set({ cur: me.display_currency });
      else if (Locale.get().cur) api('/api/buyer/profile', 'PATCH', { display_currency: Locale.get().cur }).catch(() => {});
    }
    linkPendingPush();
    Cart.sync(); Book.sync();
    // keep the account and this device in step: an account without a country takes this device's
    const local = DeliveryCountry.get();
    if (me && me.role === 'buyer' && local && me.delivery_country !== local) { me.delivery_country = local; api('/api/buyer/profile', 'PATCH', { delivery_country: local }).catch(() => {}); }
  }).finally(() => { sessionReady = null; });
  cfg = await configReady;
  // Restore an explicit device, account or address choice without blocking browsing with a dialog.
  DeliveryCountry.migrate();
  if (!DeliveryCountry.get() && sessionReady) { await Promise.race([sessionReady, new Promise((r) => setTimeout(r, 1500))]); DeliveryCountry.migrate(); }
  window.KinanCountry = DeliveryCountry.get() || undefined;
  countryCookie(window.KinanCountry);
  renderCountryChip();
  const catalogRoute = () => /^#?\/?(?:$|search\/|c\/|x\/|p\/|deals|s\/)/.test((location.hash || '#/').replace(/^#/, '#'));
  // Phones have no country bar in the header: the selector sits above the footer there.
  $('#foot').innerHTML = `<div class="wrap mob-only footcountry"><button type="button" class="cchip" aria-haspopup="dialog" data-no-tr></button></div>${K.footer(cfg.operator)}`;
  renderCountryChip();
  K.analyticsConsent(cfg.analytics);
  assistantButton();
  $('#sai').hidden = !cfg.ai;
  helpDock();
  if (loginError) {
    if (sessionReady) await sessionReady;
    signin(encodeURIComponent('/'), 'in', loginError);
  } else {
    route().then(() => { if (K.inApp) window.KinanNative.call("ready"); if (catalogRoute()) return offerOrderNotifications(); }).catch(() => {});
  }
  K.registerSW();
  try { K.presence('shop'); } catch { /* optional */ }
})();
