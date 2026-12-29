'use strict';
/**
 * AliExpress catalog builder — the same rules as the CJ one (sourcing.js):
 *  (delivery: at most `max_days`, 21 days by default, to any one checked market)
 *  1. searches AliExpress (dropshipping search) with the same department keywords, most-ordered first
 *  2. keeps only products that reach the customer in at most `max_days` days — the fastest delivery option
 *     of each "ships from" option, for the UK and for Germany (EU)
 *  3. the AI reviews each one (photos + text, quality ≥ min_quality), sorts it into a department, and keeps only clean
 *     photos of the product, best first
 *  4. adds it to Kinan's own shop, live, and reports on Telegram
 */
const db = require('../db');
const { config } = require('../config');

const now = () => Date.now();
const list = (v) => (Array.isArray(v) ? v : []);
const money = (v) => Math.round(Number(v) * 100) / 100;
const SID = 'ae_sourcing';
// destinations checked at import (any one within the limit is enough); the eligibility queue checks every market afterwards
const DELIVERY_MARKETS = ['GB', 'US', 'DE', 'FR', 'ES', 'IT', 'PL', 'MT', 'CA', 'AU', 'NZ'];
const DAILY_TARGET = 1000;      // products a day until the owner chooses another number
const MAX_DAILY = 10000;
const MAX_PER_RUN = 500;
const TRIED_ID = 'ae_sourcing_tried'; const MAX_TRIED = 20000;
// Products checked at the same time. The AliExpress client spaces the calls, so more workers never mean more calls a second.
const WORKERS = () => Math.min(8, Math.max(1, Math.floor(Number(process.env.AE_IMPORT_WORKERS ?? (process.env.NODE_TEST_CONTEXT ? 1 : 5)) || 1)));
const MAX_AI_BACKLOG = 150;
const AI_RETRY_DELAY = 15 * 60e3;
const AI_QUOTA_DELAY = 60 * 60e3;
// Owner's rule (23 Nov 2026): at least 99 orders ("99+")
const MIN_SUPPLIER_ORDERS = 99;

function state() { return db.settings.get(SID) || {}; }
function save(patch) { const s = db.settings.get(SID); return s ? db.settings.update(SID, typeof patch === 'function' ? patch : { ...patch }) : db.settings.insert({ id: SID, ...(typeof patch === 'function' ? patch({}) : patch) }); }
function prefs() {
  const p = state().prefs || {};
  return {
    enabled: p.enabled !== false,
    local_intake: p.local_intake !== false,
    per_run: Math.min(MAX_PER_RUN, Math.max(1, Math.floor(Number(p.per_run) === 50 ? 150 : Number(p.per_run) || 150))),
    per_day: Math.min(MAX_DAILY, Math.max(0, Math.floor(Number(p.per_day ?? DAILY_TARGET) || 0))),
    max_days: require('./sourcing').deliveryLimit(p.max_days, 3, p.delivery_limit_3w),
    min_orders: p.demand_rule_99 ? Math.max(MIN_SUPPLIER_ORDERS, Math.floor(Number(p.min_orders) || 0)) : MIN_SUPPLIER_ORDERS,
    markup_pct: Math.min(400, Math.max(10, Number(p.markup_pct) || require('./sourcing').prefs().markup_pct)),
    min_cost: Math.max(0, Number(p.min_cost ?? 1)), max_cost: Math.min(300, Math.max(2, Number(p.max_cost) || 80))
  };
}
function savePrefs(b = {}) {
  const cur = state().prefs || {};
  const next = { ...cur, max_days: prefs().max_days, min_orders: prefs().min_orders, delivery_limit_3w: true, demand_rule_99: true };
  for (const k of ['per_run', 'per_day', 'max_days', 'min_orders', 'markup_pct', 'min_cost', 'max_cost']) if (b[k] !== undefined && b[k] !== '') next[k] = Number(b[k]);
  if (b.enabled !== undefined) next.enabled = Boolean(b.enabled);
  if (typeof b.local_intake === 'boolean') next.local_intake = b.local_intake;
  save({ prefs: next }); return prefs();
}

/** Every object in a nested AliExpress response that has one of `keys` (their lists come wrapped in many shapes). */
function findAll(v, keys, out = []) {
  if (Array.isArray(v)) { for (const x of v) findAll(x, keys, out); return out; }
  if (v && typeof v === 'object') { if (keys.some((k) => v[k] !== undefined)) out.push(v); else for (const x of Object.values(v)) findAll(x, keys, out); }
  return out;
}
const num = (...v) => { for (const x of v) { const n = Number(String(x ?? '').replace(/[^\d.]/g, '')); if (x !== undefined && x !== null && x !== '' && Number.isFinite(n)) return n; } return null; };

// A supplier's displayed "1,000+" is only evidence of at least 1,000.
// Treat missing, abbreviated and non-numeric counts as unverified.
function supplierOrders(...values) {
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)\+?$/.test(text)) continue;
    const count = Number(text.replace(/[, +]/g, ''));
    if (Number.isSafeInteger(count)) return count;
  }
  return 0;
}

const logged = {};
function logShape(name, j) { if (logged[name]) return; logged[name] = true; console.log(`[ae-sourcing] ${name} response:`, JSON.stringify(j).slice(0, 1200)); }

/** Dropshipping search, most-ordered first. */
const wait = (ms) => new Promise((r) => setTimeout(r, process.env.NODE_TEST_CONTEXT ? 0 : ms));
let lastSearch = 0;
async function search(kw, country, page = 1) {
  const ae = require('../aliexpress/client'); const tok = await require('./aliexpress').token();
  // AliExpress refuses searches sent too close together (NGSELECTION_SEARCH_ERROR): at most one every 3 seconds, one retry after 8
  const gap = 3000 - (now() - lastSearch); if (gap > 0) await wait(gap);
  lastSearch = now();
  const ask = () => ae.call('aliexpress.ds.text.search', { keyWord: kw, local: 'en_US', countryCode: country, currency: String(config.currency).toUpperCase(), pageSize: 30, pageIndex: page, sortBy: 'orders,desc' }, tok);
  const j = await ask(); // the client already retries once after a "too frequent" or search error
  logShape('search', j);
  return findAll(j, ['itemId', 'item_id', 'product_id', 'productId']).map((x) => ({
    id: String(x.itemId || x.item_id || x.product_id || x.productId),
    title: String(x.title || x.subject || x.product_title || ''),
    image: x.itemMainPicUrl || x.itemMainPic || x.item_main_pic || x.item_main_pic_url || x.itemMainImage || x.itemImage || x.product_main_image_url || x.productMainImageUrl || x.imageUrl || x.image || null,
    orders: supplierOrders(x.orders, x.lastest_volume, x.volume, x.sales),
    price: num(x.targetSalePrice, x.salePrice, x.target_sale_price, x.sale_price, x.app_sale_price),
    rating: num(x.evaluateRate, x.evaluate_rate, x.score)
  })).filter((x) => /^\d{9,20}$/.test(x.id));
}

/** AliExpress's ready-made product feeds (bestsellers, fast delivery, local warehouses…), refreshed daily. */
async function feeds() {
  const c = state().feeds;
  if (c && now() - c.at < (c.list.length ? 24 : 3) * 3600e3) return c.list; // no feeds yet (app in Test): ask again in 3 hours
  const ae = require('../aliexpress/client'); const tok = await require('./aliexpress').token();
  const j = await ae.call('aliexpress.ds.feedname.get', {}, tok);
  logShape('feednames', j);
  const all = findAll(j, ['promo_name']).map((x) => ({ name: String(x.promo_name), count: num(x.product_num) || 0, desc: String(x.promo_desc || '') }));
  // fast and local ones first: UK / Europe / fast delivery / Choice
  const rank = (f) => (/(\buk\b|gb|united kingdom|britain)/i.test(f.name + f.desc) ? 4 : 0) + (/fast|express|local|warehouse|overseas|3 ?days|5 ?days|7 ?days/i.test(f.name + f.desc) ? 3 : 0) + (/choice|plaza|europe|\beu\b/i.test(f.name + f.desc) ? 2 : 0) + (/best ?sell|top|hot/i.test(f.name + f.desc) ? 1 : 0);
  const pick = all.filter((f) => rank(f) > 0 && f.count > 0).sort((a, b) => rank(b) - rank(a) || b.count - a.count).slice(0, 12);
  console.log('[ae-sourcing] feeds:', JSON.stringify(pick.map((f) => `${f.name} (${f.count})`)));
  save({ feeds: { at: now(), list: pick } });
  return pick;
}
async function feedItems(name, page, category) {
  const ae = require('../aliexpress/client'); const tok = await require('./aliexpress').token();
  const j = await ae.call('aliexpress.ds.recommend.feed.get', { feed_name: name, country: 'GB', target_currency: String(config.currency).toUpperCase(), target_language: 'EN', page_size: 50, page_no: page, sort: 'volumeDesc', ...(category ? { category_id: category } : {}) }, tok);
  logShape('feed', j);
  return findAll(j, ['product_id']).map((x) => ({ id: String(x.product_id), title: String(x.product_title || ''), orders: supplierOrders(x.lastest_volume, x.volume), price: num(x.target_sale_price, x.sale_price), rating: num(x.evaluate_rate) })).filter((x) => /^\d{9,20}$/.test(x.id));
}

/** Every delivery of one option (sku) to a country, fastest first: [{ days, min, fee, from, method }]. */
async function freightOptions(productId, skuId, country) {
  const ae = require('../aliexpress/client'); const tok = await require('./aliexpress').token();
  const j = await ae.call('aliexpress.ds.freight.query', { queryDeliveryReq: { quantity: 1, shipToCountry: country, productId, selectedSkuId: skuId, language: 'en_US', currency: String(config.currency).toUpperCase(), locale: 'en_US' } }, tok);
  logShape('freight', j);
  // look for the delivery options themselves (the envelope also has a "code", so that key must not be used to find them)
  return findAll(j, ['max_delivery_days', 'maxDeliveryDays', 'min_delivery_days', 'delivery_date_desc']).map((o) => ({
    days: num(o.max_delivery_days, o.maxDeliveryDays, o.guaranteed_delivery_days), min: num(o.min_delivery_days, o.minDeliveryDays),
    // "shipping_fee_cent" is sent in currency units ("1.99"), despite its name; free shipping → 0
    fee: o.free_shipping === true ? 0 : (num(o.shipping_fee_format, o.shipping_fee, o.shippingFee) ?? (String(o.shipping_fee_cent ?? '').includes('.') ? num(o.shipping_fee_cent) : (num(o.shipping_fee_cent) ?? 0) / 100) ?? 0),
    from: String(o.ship_from_country || o.shipFromCountry || '').toUpperCase() || null, method: String(o.code || o.company || '')
  })).filter((o) => o.days).sort((a, b) => a.days - b.days || a.fee - b.fee);
}
/**
 * One delivery: the cheapest that arrives within `maxDays` (the same rule as CJ, eligibility.decide), because its fee is
 * part of the price. Without a limit, or when none is in time: the fastest. Null when there is no delivery.
 */
async function freight(productId, skuId, country, maxDays = 0) {
  const opts = await freightOptions(productId, skuId, country);
  return opts.filter((o) => o.days <= maxDays).sort((a, b) => a.fee - b.fee || a.days - b.days)[0] || opts[0] || null;
}

function saveDelivery(id, verified) {
  // the delivery answers become eligibility records for this option, one per checked country
  try {
    const E = require('./eligibility'); const kept = db.listings.get(id); const ks = kept.skus.find((x) => x.ae_sku_id === verified.skuId) || kept.skus[0];
    const life = E.config().ttl_days;
    for (const [country, q] of Object.entries(verified.results)) {
      const ok = q && Number(q.days) > 0;
      E.writeRecord(id, country, ks.mp_sku_id, 'ae_direct', { state: ok ? 'eligible' : 'unavailable', reason: ok ? 'verified' : 'no_route', supplier: 'aliexpress', origin: q?.from || null, method: q?.method || null, min_days: ok ? (Number(q.min) || Number(q.days)) : null, max_days: ok ? Number(q.days) : null, fee: q?.fee ?? null, currency: String(config.currency || 'usd').toUpperCase(), verified_at: now(), expires_at: now() + (ok ? life.eligible : life.unavailable) * 86400e3, attempts: 0, next_retry_at: now() + ((ok ? life.eligible : life.unavailable) - 1) * 86400e3, last_error: null, fee_rule: 'cheapest' });
    }
  } catch (e) { console.warn('[ae-sourcing] eligibility', e.message); }
}

let running = false;
let activeRun = null; let stopAsked = false;

/** Ids already looked at under the same rules. Kept apart from the state, which is written at every product. */
function loadTried(rules, s0) {
  const saved = db.settings.get(TRIED_ID);
  if (saved?.rules === rules) return new Set(list(saved.ids));
  return new Set(!saved && s0.rules === rules ? list(s0.tried) : []);
}
function saveTried(rules, tried) {
  const doc = { rules, ids: [...tried].slice(-MAX_TRIED) };
  if (db.settings.get(TRIED_ID)) db.settings.update(TRIED_ID, doc); else db.settings.insert({ id: TRIED_ID, ...doc });
}

/** Options worth a delivery check: in the price range, cheapest first, one per warehouse (delivery depends on the origin). */
function optionsToCheck(skus, p) {
  const seen = new Set();
  return skus.filter((s) => s.ae_sku_id && s.cost_sale >= p.min_cost && s.cost_sale <= p.max_cost).sort((a, b) => a.cost_sale - b.cost_sale).filter((s) => {
    const origin = String(list(s.opts).find((o) => /ships? from/i.test(o.name))?.value || '').toLowerCase();
    if (seen.has(origin)) return false;
    seen.add(origin); return true;
  }).slice(0, 4);
}

/** Live products per department in Kinan's own shop: the emptiest departments are filled first. */
function deptCounts(seller) {
  const out = {};
  for (const l of db.listings.peek((x) => x.seller_id === seller.id && x.status === 'active')) for (const c of list(l.collections)) out[c] = (out[c] || 0) + 1;
  return out;
}

/** One run: add up to `count` AliExpress products to Kinan's shop. */
async function run({ count } = {}, by = 'auto') {
  if (running) return { skipped: 'running' };
  const aes = require('./aliexpress'); const src = require('./sourcing'); const live = require('./importEvents'); const guard = require('./importGuard');
  const link = aes.status();
  if (!link.connected || link.api_configured === false) return { skipped: 'AliExpress account not connected' }; // no keys on this server, or the sign-in expired
  const p = prefs();
  const today = new Date().toISOString().slice(0, 10);
  const s0 = state(); const doneToday = s0.day === today ? (s0.day_added || 0) + (s0.day_staged || 0) : 0;
  const target = Math.min(MAX_PER_RUN, Math.max(0, Math.floor(Number(count) || p.per_run)), Math.max(0, p.per_day - doneToday));
  if (!target) return { skipped: 'daily limit reached' };
  running = true; stopAsked = false;
  if (await guard.full()) { running = false; live.emit('AliExpress', 'paused', { reason: 'Server memory is almost full' }); return { skipped: 'memory almost full' }; }
  const kinan = require('./buyforme').systemSeller();
  const have = new Set(db.listings.peek((l) => l.ae_product_id).map((l) => String(l.ae_product_id)));
  // products refused under different rules (delivery days, price range) get a second look when the rules change
  const rules = `v4-any-market|${DELIVERY_MARKETS.join(",")}|${p.max_days}|${p.min_cost}|${p.max_cost}|${p.min_orders}`;
  const tried = loadTried(rules, s0);
  if (s0.rules !== rules || s0.tried) save((x) => { const { tried: moved, ...rest } = x; return { ...rest, rules }; });
  const pending = new Map(list(s0.ai_backlog).filter(({ c }) => c?.id && !have.has(c.id)).map((entry) => [entry.c.id, entry]));
  const attempted = new Set();
  const workers = Math.min(WORKERS(), target);
  const st = { started_at: now(), by, target, workers, added: 0, checked: 0, skipped: 0, reasons: {}, by_dept: {}, last: [], running: true,
    queries: { discovery: 0, details: 0, freight: 0, import: 0, review: 0 }, deferred: 0, staged: 0 };
  const saveBacklog = (patch = {}) => save({ ai_backlog: [...pending.values()], ...patch });
  activeRun = st;
  live.emit('AliExpress', 'started', { count: target });
  const added = [];
  let localOnly = p.local_intake && Number(s0.ai_retry_after) > now();
  let sinceSaved = 0;
  const skip = (why, id, cur = {}) => {
    st.skipped++; st.reasons[why] = (st.reasons[why] || 0) + 1;
    if (id) { tried.add(id); if (++sinceSaved >= 100) { sinceSaved = 0; saveTried(rules, tried); } }
    live.emit('AliExpress', 'rejected', { title: cur.title || id, item: cur.id || id, reason: why, cost: cur.cost, days: cur.days });
    console.log(`[ae-sourcing] ✗ ${id || cur.id} ${why}${cur.cost != null ? ` · cost ${cur.cost}` : ''}${cur.days ? ` · ${cur.days} days` : ''}`);
  };
  const q = src.queue(src.prefs());
  const start = Number(s0.cursor) || 0; let fails = 0; let aiFails = 0;
  // Cheap checks on what the list itself says, before any other call is spent on the product
  const fresh = (x) => !have.has(x.id) && !tried.has(x.id) && !attempted.has(x.id) && x.orders >= p.min_orders;
  const unsuitable = (x) => (src.NOT_FOR_US.test(x.title) || require('./cj').BLOCK.test(x.title) ? 'not suitable'
    : x.price != null && x.price > p.max_cost * 1.1 ? 'price outside range' : null);
  const general = { kw: '', dept: Object.keys(src.DEPARTMENTS)[0], group: Object.keys(src.DEPARTMENTS[Object.keys(src.DEPARTMENTS)[0]].groups)[0] };
  // Where candidates come from: AliExpress's own feeds (fast, local, best sellers), then its best sellers category by
  // category starting with the emptiest departments, then the department keywords. Every source remembers its page.
  async function* fromFeed(name, category, key, item) {
    const pages = state().feed_pages || {};
    const pg = (pages[key] || 0) + 1;
    let items;
    try { st.queries.discovery++; items = await feedItems(name, pg, category); } catch (e) { console.warn('[ae-sourcing] feed', key, e.message); return false; }
    const good = items.filter(fresh);
    live.emit('AliExpress', 'search', { title: item.kw, dept: category ? item.dept : null, count: good.length });
    for (const c of good) if (fresh(c)) yield { c, item };
    save((x) => ({ ...x, feed_pages: { ...(x.feed_pages || {}), [key]: items.length ? pg : 0 } }));
    return items.length > 0;
  }
  async function* candidates() {
    yield* [...pending.values()];
    st.queries.discovery++;
    let fl = []; try { fl = await feeds(); } catch (e) { console.warn('[ae-sourcing] feeds:', e.message); }
    let cats = [];
    if (fl.length) {
      const C = require('./aeCategories'); const on = new Set(src.prefs().departments);
      cats = C.order((await C.tree()).filter((c) => on.has(c.dept)), deptCounts(kinan));
    }
    const best = (fl.find((f) => /best ?sell|top|hot/i.test(f.name + f.desc)) || fl[0])?.name;
    const byCategory = async function* (n) {
      for (const c of cats.splice(0, n)) yield* fromFeed(best, c.id, `cat:${c.id}`, { dept: c.dept, group: c.group, kw: c.name, sorted: true });
    };
    for (const f of fl) {
      for (let k = 0; k < 2; k++) if (!(yield* fromFeed(f.name, null, f.name, { ...general, kw: f.name }))) break;
      yield* byCategory(4);
    }
    yield* byCategory(60);
    // Keyword search can be refused for the whole app (NGSELECTION_SEARCH_ERROR on every word, seen for days):
    // after two refusals in a row it pauses for 12 hours and the feeds alone are used, instead of spending
    // ~20 s and 4 API calls on every keyword of every run.
    const off = Number(state().search_off_until) || 0;
    if (off > now()) { st.search_paused_until = off; return; }
    for (let qi = 0; qi < q.length; qi++) {
      const item = q[(start + qi) % q.length];
      const page = Math.max(1, Number(state().kw_pages?.[item.kw]) || 1);
      let found;
      try { st.queries.discovery++; found = await search(item.kw, 'GB', page); fails = 0; if (state().search_error) save({ search_error: null, search_off_until: 0 }); } catch (e) {
        // one keyword AliExpress cannot search: skip it; two app-wide refusals in a row: pause keyword search
        fails++; console.warn('[ae-sourcing] search', item.kw, e.message);
        if (fails >= 2 && /SEARCH_ERROR/i.test(e.message)) {
          save({ search_off_until: now() + 12 * 3600e3, search_error: String(e.message).slice(0, 120), cursor: (start + qi + 1) % q.length });
          st.search_paused_until = now() + 12 * 3600e3;
          live.emit('AliExpress', 'paused', { reason: 'Keyword search refused by AliExpress: feeds only for 12 hours' });
          console.warn('[ae-sourcing] keyword search refused by AliExpress — paused 12 h, feeds only');
          return;
        }
        if (fails >= 5) { st.error = `AliExpress search: ${e.message}`; return; }
        save({ cursor: (start + qi + 1) % q.length });
        continue;
      }
      const good = found.filter(fresh);
      live.emit('AliExpress', 'search', { title: item.kw, dept: item.dept, count: good.length });
      const turn = good.slice(0, 12); // the keywords take turns, so one word never fills a whole run
      for (const c of turn) if (fresh(c)) yield { c, item };
      // everything on this page was used: the next page next time, and the first again after the last (or after page 20)
      const next = !found.length || page >= 20 ? 1 : good.length <= turn.length ? page + 1 : page;
      save((x) => ({ ...x, cursor: (start + qi + 1) % q.length, kw_pages: { ...(x.kw_pages || {}), [item.kw]: next } }));
    }
  }

  /** The cheapest delivery of the product within the time limit: every market is asked at the same time (the client spaces the calls). */
  async function deliveryOf(c, inStock) {
    // Each destination is checked on its own (no all-markets rule): an option is kept when it reaches at least one
    // market within the limit. Every answer is stored per country (services/eligibility.js), so the product can
    // appear in the markets it reaches as soon as it is approved, and nowhere else.
    let gb = null;
    for (const sku of optionsToCheck(inStock, p)) {
      const quotes = {}; const results = {};
      const answers = await Promise.allSettled(DELIVERY_MARKETS.map((country) => {
        st.queries.freight++;
        return freight(c.id, sku.ae_sku_id, require('../countries').supplierCode('aliexpress', country), p.max_days);
      }));
      const failed = answers.find((x) => x.status === 'rejected');
      if (failed) throw failed.reason;
      DELIVERY_MARKETS.forEach((country, i) => {
        const quote = answers[i].value;
        results[country] = quote || null;
        if (country === 'GB' && quote && (!gb || quote.days < gb.days)) gb = quote;
        // per-destination qualification (Admin + daily report): how many reach each market within the limit
        st.markets = st.markets || {}; const mk = st.markets[country] || (st.markets[country] = { checked: 0, passed: 0, failed: 0 });
        mk.checked++;
        if (!quote || quote.days > p.max_days) { mk.failed++; return; }
        mk.passed++;
        quotes[country] = quote;
      });
      if (Object.keys(quotes).length) return { verified: { skuId: sku.ae_sku_id, quotes, results }, gb: quotes.GB || Object.values(quotes)[0] };
    }
    return { verified: null, gb };
  }

  /** Check one candidate from start to end; adds it, stages it for review, or says why not. */
  async function one({ c, item }) {
    const cur = { id: c.id, title: c.title }; // what is known about this product, for the log
    let retry = false;
    try {
      st.checked++; st.current = c.title || c.id;
      live.emit('AliExpress', 'checked', { title: st.current, item: c.id, orders: c.orders });
      const bad = unsuitable(c);
      if (bad) { cur.cost = c.price ?? undefined; skip(bad, c.id, cur); return; }
      let prod;
      try { st.queries.details++; prod = await aes.fetchProduct(c.id, 'GB'); }
      catch (e) { retry = pending.has(c.id); skip('product details not available', retry ? null : c.id, cur); return; }
      cur.title = prod.title;
      const named = unsuitable({ title: String(prod.title || '') });
      if (named) { skip(named, c.id, cur); return; }
      const inStock = prod.skus.filter((s) => s.stock >= 5);
      if (!inStock.length) { skip('out of stock', c.id, cur); return; }
      const cost = Math.min(...inStock.map((s) => s.cost_sale)); cur.cost = cost;
      if (cost < p.min_cost || cost > p.max_cost) { skip('price outside range', c.id, cur); return; }
      if (prod.images.length < 3) { skip('too few photos', c.id, cur); return; }
      let verified; let gb;
      try { ({ verified, gb } = await deliveryOf(c, inStock)); } catch (e) {
        retry = pending.has(c.id);
        skip('delivery check failed', null, cur);
        console.warn('[ae-sourcing] freight', c.id, e.message);
        return;
      }
      cur.days = gb?.days || undefined;
      st.days = st.days || {};
      const bucket = !gb ? 'none' : gb.days <= 10 ? '≤10' : gb.days <= 14 ? '11-14' : gb.days <= 20 ? '15-20' : gb.days <= 30 ? '21-30' : '30+';
      st.days[bucket] = (st.days[bucket] || 0) + 1;
      if (!verified) { skip(`no delivery in ${p.max_days} days to any checked market`, c.id, cur); return; }
      const eu = verified.quotes.DE || null;
      // add (not visible until the AI keeps it)
      let l;
      try { st.queries.import++; l = await aes.publish(kinan, { link: c.id }, { product: prod }); }
      catch (e) { retry = pending.has(c.id); skip(`import failed: ${e.message.slice(0, 60)}`, retry ? null : c.id, cur); return; }
      const sku = l.skus.find((s) => s.ae_sku_id === verified.skuId && s.stock >= 5);
      if (!sku || sku.cost_sale < p.min_cost || sku.cost_sale > p.max_cost) {
        db.listings.remove(l.id);
        skip('verified option changed during import', null, cur);
        return;
      }
      db.listings.update(l.id, { status: 'pending_review', ae_from: gb.from || null, skus: [{ ...sku, price: money(Math.max(0.5, sku.cost_sale * (1 + p.markup_pct / 100))) }] });
      let d;
      if (!localOnly) {
        st.queries.review++;
        d = await src.curate(db.listings.get(l.id), item, { supplierOnly: true });
      }
      if (p.local_intake && (localOnly || !d || d.error)) {
        if (!localOnly) {
          localOnly = true;
          save({ ai_retry_after: now() + (d?.status === 429 ? AI_QUOTA_DELAY : AI_RETRY_DELAY) });
        }
        const intake = require('./localProductReview').checkIntake(l);
        if (intake.reason) {
          db.listings.remove(l.id);
          skip(intake.reason, c.id, cur);
          return;
        }
        // a general feed says nothing about the department: read it from the title
        const at = item.dept !== general.dept || item.sorted ? item : { ...item, ...(src.ruleFor({ title: l.title }) || {}) };
        const dept = src.DEPARTMENTS[at.dept];
        saveDelivery(l.id, verified);
        db.listings.update(l.id, {
          images: intake.images, collections: [at.dept], collection_group: at.group, category: dept.category,
          review: { state: 'pending', submitted_at: now(), note: 'Local intake passed. Photo content and product quality require review.' },
          sourcing: { source: 'aliexpress', dept: at.dept, group: at.group, keyword: item.kw, orders: c.orders, rating: c.rating, cost, ai: 'pending', ebay_ok: false, ...deliveryFacts(verified.quotes) },
        });
        have.add(c.id);
        st.staged++;
        live.emit('AliExpress', 'staged', { title: l.title, id: l.id, dept: at.dept, cost, days: gb.days });
        const day = new Date().toISOString().slice(0, 10);
        save((x) => ({ ...x, day, day_staged: (x.day === day ? x.day_staged || 0 : 0) + 1, day_added: x.day === day ? x.day_added || 0 : 0 }));
        return;
      }
      if (!d || d.error) {
        const limited = d?.status === 429;
        retry = true;
        pending.set(c.id, { c, item });
        saveBacklog();
        db.listings.remove(l.id);
        st.deferred++;
        live.emit('AliExpress', 'deferred', { title: l.title, item: c.id, reason: limited ? 'AI rate or quota limit' : 'AI not reachable' });
        skip(limited ? 'AI rate or quota limit' : d?.error ? 'AI not reachable' : 'AI is off', null, cur);
        aiFails++;
        if (!d || limited || aiFails >= 3 || pending.size >= MAX_AI_BACKLOG) {
          const ai_retry_after = now() + (limited ? AI_QUOTA_DELAY : AI_RETRY_DELAY);
          saveBacklog({ ai_retry_after });
          st.error = limited ? 'AI rate or quota limit reached — candidate saved for retry' : 'AI unavailable — candidates saved for retry';
          stopAsked = true;
        }
        return;
      }
      if (state().ai_retry_after) save({ ai_retry_after: 0 });
      aiFails = 0;
      const minQ = src.prefs().min_quality;
      const reason = src.reviewRejection(l.id, d, minQ);
      require('./localProductReview').recordFull('aliexpress', c.id, l, d, reason);
      if (reason) { db.listings.remove(l.id); skip(reason, c.id, cur); return; }
      const D = src.DEPARTMENTS;
      const [dept, group] = /:/.test(d.section || '') && D[d.section.split(':')[0]]?.groups[d.section.split(':')[1]] ? d.section.split(':') : [D[d.department] ? d.department : item.dept, item.group];
      const sec = D[dept].groups[group] ? group : Object.keys(D[dept].groups)[0];
      db.listings.update(l.id, (x) => ({
        ...x, status: 'active', review: { state: 'approved', decided_at: now(), decided_by: 'ai' }, collections: [dept], collection_group: sec, category: D[dept].category, ae_auto: true, auto_added_at: now(),
        ...(list(d.keywords).length ? { keywords: list(d.keywords).slice(0, 12) } : {}),
        sourcing: { source: 'aliexpress', dept, group: sec, keyword: item.kw, orders: c.orders, rating: c.rating, from: gb.from, cost, at: now(), gb_days: verified.quotes.GB?.days || null, gb_min: verified.quotes.GB?.min || null, gb_fee: verified.quotes.GB?.fee ?? null, eu_days: eu?.days || null, eu_min: eu?.min || null, eu_fee: eu?.fee ?? null, delivery_by_country: Object.fromEntries(Object.entries(verified.quotes).map(([country, quote]) => [country, { min: quote.min, days: quote.days, fee: quote.fee }])),
          ai: 'ok', quality: Number(d.quality) || null, reason: String(d.reason || '').slice(0, 200), ebay_ok: false, ebay_title: String(d.ebay_title || '').slice(0, 80) }
      }));
      saveDelivery(l.id, verified);
      require('./translate').translateListing(l.id).catch(() => {});
      console.log(`[ae-sourcing] ✓ ${c.id} added · cost ${cost} · ${gb.days} days (${Object.keys(verified.quotes).join(', ')})`);
      have.add(c.id); st.added++; st.by_dept[dept] = (st.by_dept[dept] || 0) + 1;
      const kept = db.listings.get(l.id);
      const price = Math.min(...kept.skus.map((s) => s.price));
      added.push({ id: l.id, title: d.ebay_title || kept.title, dept, from: gb.from || 'AE', quality: Number(d.quality) || null, eu: eu?.days || null, gb: verified.quotes.GB?.days || null, cost, price, kw: list(d.keywords).slice(0, 4), listed: null });
      st.last = [{ id: l.id, title: kept.title }, ...st.last].slice(0, 12);
      live.emit('AliExpress', 'added', { title: kept.title, id: l.id, dept, cost, price, days: gb.days });
      const addedDay = new Date().toISOString().slice(0, 10);
      save((x) => ({ ...x, day: addedDay, day_added: (x.day === addedDay ? x.day_added || 0 : 0) + 1, day_staged: x.day === addedDay ? x.day_staged || 0 : 0 }));
    } finally {
      if (!retry && pending.delete(c.id)) saveBacklog();
    }
  }

  // Workers share one candidate source. Each reserves a place before it starts, so together they never pass the target.
  const source = candidates(); let busy = 0; let waiting = [];
  const wake = () => { const w = waiting; waiting = []; for (const r of w) r(); };
  const over = () => stopAsked || new Date().toISOString().slice(0, 10) !== today;
  async function worker() {
    while (!over() && st.added + st.staged < target) {
      if (st.added + st.staged + busy >= target) { await new Promise((r) => waiting.push(r)); continue; }
      busy++;
      try {
        const { value, done } = await source.next();
        if (done) break;
        if (over()) break;
        const { c } = value;
        if (attempted.has(c.id) || c.orders < p.min_orders || have.has(c.id)) continue;
        attempted.add(c.id);
        if (await guard.full()) {
          st.error = 'Paused: the server memory is almost full. Continues when memory is free.';
          live.emit('AliExpress', 'paused', { reason: st.error }); stopAsked = true; break;
        }
        await one(value);
      } finally { busy--; wake(); }
    }
  }
  try {
    const results = await Promise.allSettled(Array.from({ length: workers }, worker));
    const failed = results.find((x) => x.status === 'rejected');
    if (failed) throw failed.reason;
  } catch (e) { st.error = e.message; throw e; } finally {
    running = false; activeRun = null; st.running = false; st.finished_at = now();
    saveTried(rules, tried);
    save((x) => ({ ...x, last: st, ai_backlog: [...pending.values()] }));
    live.emit('AliExpress', 'finished', { count: st.added + st.staged, note: st.error });
  }
  console.log(`[ae-sourcing] done: added ${st.added}, checked ${st.checked}, skipped ${st.skipped} ${JSON.stringify(st.reasons)} fastest UK delivery (days): ${JSON.stringify(st.days || {})} per market (checked/passed): ${Object.entries(st.markets || {}).map(([k, v]) => `${k} ${v.checked}/${v.passed}`).join(', ')}${st.error ? ` — ${st.error}` : ''}`);
  require('./importDigest').record('AliExpress', st, added.map((item) => ({ ...item, status: 'active' })));
  return st;
}

/** The delivery answers as they are kept on a product (shop, seller catalogue and eBay read them). */
function deliveryFacts(quotes) {
  const gb = quotes.GB; const eu = quotes.DE;
  return { gb_days: gb?.days || null, gb_min: gb?.min || null, gb_fee: gb?.fee ?? null, eu_days: eu?.days || null, eu_min: eu?.min || null, eu_fee: eu?.fee ?? null,
    delivery_by_country: Object.fromEntries(Object.entries(quotes).map(([country, q]) => [country, { min: q.min, days: q.days, fee: q.fee }])) };
}
/** The same facts for a product that was staged before they were kept on it: read from its eligibility records. */
function storedQuotes(l, maxDays) {
  const E = require('./eligibility'); const out = {};
  for (const country of DELIVERY_MARKETS) {
    const x = E.recordOf(l.id, country, l.skus[0]?.mp_sku_id, 'ae_direct');
    if (x && x.state === 'eligible' && Number(x.max_days) > 0 && Number(x.max_days) <= maxDays) out[country] = { min: x.min_days || null, days: Number(x.max_days), fee: x.fee ?? null };
  }
  return out;
}

/** Products that passed the local checks while the AI was busy or out of quota, best sellers first. */
const isStaged = (l) => l.source === 'aliexpress' && l.status === 'pending_review' && l.sourcing?.source === 'aliexpress' && l.sourcing?.ai === 'pending';
const REVIEW_BATCH = 10;
let reviewing = false; let reviewPausedUntil = 0;
/**
 * The AI review those products are still waiting for, by the rules of a normal import: price and stock are read again,
 * the ones it keeps go live, the others are rejected with the reason. Stops for a while when the AI cannot answer.
 */
async function reviewStaged({ max = require('./ai').mistralLive() ? 30 : REVIEW_BATCH } = {}) {
  const p = prefs();
  if (reviewing || !p.enabled || now() < reviewPausedUntil || !require('./ai').enabled({ supplierOnly: true }) || require('./smartImportPolicy').gateEnabled()) return null;
  const kinan = require('./buyforme').systemSeller(); const src = require('./sourcing'); const aes = require('./aliexpress'); const live = require('./importEvents');
  const queue = db.listings.peek((l) => l.seller_id === kinan.id && isStaged(l)).sort((a, b) => (a.sourcing.review_tries || 0) - (b.sourcing.review_tries || 0) || (b.sourcing.orders || 0) - (a.sourcing.orders || 0)).slice(0, max).map((l) => l.id);
  if (!queue.length) return null;
  reviewing = true; const st = { added: 0, rejected: 0, waiting: 0, reasons: {} }; const added = []; const refused = [];
  const reject = (l, why) => {
    st.rejected++; st.reasons[why] = (st.reasons[why] || 0) + 1; refused.push({ reason: why });
    db.listings.update(l.id, (x) => ({ ...x, status: 'rejected', review: { ...x.review, state: 'rejected', reason: why, decided_at: now(), decided_by: 'ai' }, sourcing: { ...x.sourcing, ai: 'rejected' } }));
    live.emit('AliExpress', 'rejected', { title: l.title, item: l.ae_product_id, reason: why });
  };
  try {
    for (const id of queue) {
      if (!isStaged(db.listings.get(id) || {})) continue; // decided by an admin meanwhile
      const l = await aes.resync(db.listings.get(id));
      if (l.sync_error) { // the supplier did not answer: later, behind the others
        const tries = (l.sourcing.review_tries || 0) + 1;
        if (tries >= 3) reject(l, 'product details not available'); else db.listings.update(id, (x) => ({ ...x, sourcing: { ...x.sourcing, review_tries: tries } }));
        continue;
      }
      const sku = l.skus.find((k) => k.stock >= 5);
      if (!sku) { reject(l, 'out of stock'); continue; }
      if (sku.cost_sale < p.min_cost || sku.cost_sale > p.max_cost) { reject(l, 'price outside range'); continue; }
      const quotes = l.sourcing.delivery_by_country && Object.keys(l.sourcing.delivery_by_country).length ? l.sourcing.delivery_by_country : storedQuotes(l, p.max_days);
      if (!Object.keys(quotes).length) { reject(l, `no delivery in ${p.max_days} days to any checked market`); continue; }
      const at = { dept: l.sourcing.dept, group: l.sourcing.group, kw: l.sourcing.keyword };
      const d = await src.curate(l, at, { supplierOnly: true });
      if (d?.error && d.status === 422) { // its photos could not be read: this product only, the AI is fine
        const tries = (l.sourcing.review_tries || 0) + 1;
        if (tries >= 3) reject(l, 'photos could not be read'); else db.listings.update(id, (x) => ({ ...x, sourcing: { ...x.sourcing, review_tries: tries } }));
        continue;
      }
      if (!d || d.error) {
        reviewPausedUntil = now() + (d?.status === 429 ? AI_QUOTA_DELAY : AI_RETRY_DELAY);
        st.error = d?.status === 429 ? 'AI rate or quota limit' : 'AI not reachable'; break;
      }
      if (!isStaged(db.listings.get(id) || {})) continue;
      const reason = src.reviewRejection(id, d, src.prefs().min_quality);
      require('./localProductReview').recordFull('aliexpress', l.ae_product_id, l, d, reason);
      if (reason) { reject(l, reason); continue; }
      const D = src.DEPARTMENTS; const [sd, sg] = String(d.section || '').split(':');
      const dept = D[sd]?.groups[sg] ? sd : D[d.department] ? d.department : D[at.dept] ? at.dept : Object.keys(D)[0];
      const group = D[sd]?.groups[sg] ? sg : D[dept].groups[at.group] ? at.group : Object.keys(D[dept].groups)[0];
      const price = money(Math.max(0.5, sku.cost_sale * (1 + p.markup_pct / 100)));
      const kept = db.listings.update(id, (x) => ({
        ...x, status: 'active', review: { ...x.review, state: 'approved', note: null, decided_at: now(), decided_by: 'ai' }, collections: [dept], collection_group: group, category: D[dept].category,
        ae_auto: true, auto_added_at: now(), skus: x.skus.map((k) => (k.mp_sku_id === sku.mp_sku_id ? { ...k, price } : k)),
        ...(list(d.keywords).length ? { keywords: list(d.keywords).slice(0, 12) } : {}),
        sourcing: { ...x.sourcing, ...deliveryFacts(quotes), dept, group, cost: sku.cost_sale, from: x.ae_from || null, at: now(), ai: 'ok', quality: Number(d.quality) || null, reason: String(d.reason || '').slice(0, 200), ebay_ok: false, ebay_title: String(d.ebay_title || '').slice(0, 80) }
      }));
      require('./translate').translateListing(id).catch(() => {});
      st.added++; added.push({ id, title: d.ebay_title || kept.title, dept, from: kept.ae_from || 'AE', quality: Number(d.quality) || null, eu: quotes.DE?.days || null, gb: quotes.GB?.days || null, cost: sku.cost_sale, price, kw: list(d.keywords).slice(0, 4), listed: null, status: 'active' });
      live.emit('AliExpress', 'added', { title: kept.title, id, dept, cost: sku.cost_sale, price, days: quotes.GB?.days });
    }
  } finally { reviewing = false; }
  st.waiting = db.listings.peek((l) => l.seller_id === kinan.id && isStaged(l)).length;
  console.log(`[ae-review] ${st.added} live, ${st.rejected} rejected ${JSON.stringify(st.reasons)}, ${st.waiting} waiting${st.error ? ` — ${st.error}` : ''}`);
  if (st.added || st.rejected) require('./importDigest').record('AliExpress product review', {}, added, refused);
  return st;
}

/**
 * Before Mistral decides anything (MISTRAL_LIVE=1), one trial: its answer for 20 waiting products and for 10 products an
 * earlier AI review approved, written to the log only. No product is changed. Runs once per model.
 */
const TRIAL_ID = 'mistral_trial';
async function mistralTrial() {
  const ai = require('./ai');
  if (reviewing || !ai.mistralReady() || ai.mistralLive()) return null;
  const model = process.env.MISTRAL_MODEL || 'default';
  const past = db.settings.get(TRIAL_ID);
  if (past?.model === model && (past.done || past.attempts >= 5)) return null;
  const save = (x) => (db.settings.get(TRIAL_ID) ? db.settings.update(TRIAL_ID, x) : db.settings.insert({ id: TRIAL_ID, ...x }));
  const attempts = past?.model === model ? past.attempts + 1 : 1;
  save({ model, done: false, attempts });
  const src = require('./sourcing'); const min = src.prefs().min_quality;
  const orders = (a, b) => (b.sourcing.orders || 0) - (a.sourcing.orders || 0);
  const waiting = db.listings.peek(isStaged).sort(orders).slice(0, 20);
  const approved = db.listings.peek((l) => l.source === 'aliexpress' && l.status === 'active' && l.ae_auto && l.sourcing?.quality).sort((a, b) => (b.sourcing.at || 0) - (a.sourcing.at || 0)).slice(0, 10);
  const st = { waiting: { yes: 0, no: 0 }, approved: { yes: 0, no: 0 }, failed: 0 };
  reviewing = true;
  try {
    for (const [group, rows] of [['waiting', waiting], ['approved', approved]]) {
      for (const l of rows) {
        const d = await src.curate(l, { dept: l.sourcing.dept, group: l.sourcing.group, kw: l.sourcing.keyword }, { only: 'mistral' });
        if (!d || d.error) { st.failed++; if (!ai.mistralReady()) break; continue; }
        const shown = Math.min(8, list(l.images).length);
        const clean = new Set(list(d.clean_photos).filter((n) => Number.isInteger(n) && n >= 1 && n <= shown)).size;
        const why = !d.photos_ok ? 'photos' : !d.keep ? 'product' : (Number(d.quality) || 0) < min ? 'quality' : clean < 2 ? 'clean photos' : '';
        st[group][why ? 'no' : 'yes']++;
        console.log(`[mistral-trial] ${group} ${l.id} ${why ? `no (${why})` : 'yes'} q${d.quality} photos ${clean}/${shown} — ${String(l.title || '').slice(0, 70)} — ${String(d.reason || '').slice(0, 140)}`);
      }
    }
  } finally { reviewing = false; }
  const answered = st.waiting.yes + st.waiting.no + st.approved.yes + st.approved.no;
  save({ model, done: answered > 0 && st.failed <= answered, attempts, at: now(), result: st });
  console.log(`[mistral-trial] finished, nothing changed: ${JSON.stringify(st)}`);
  return st;
}

let lastSkip = '';
async function tick() { const p = prefs(); if (!p.enabled || (!p.local_intake && Number(state().ai_retry_after) > now())) return null; 
  const out = await run({}, 'auto').catch((e) => console.warn('[ae-sourcing]', e.message));
  // say why nothing was imported, once per reason and day (a skipped run used to leave no trace)
  const note = out?.skipped && typeof out.skipped === 'string' ? `${new Date().toISOString().slice(0, 10)} ${out.skipped}` : '';
  if (note && note !== lastSkip) { const s = status(); console.log(`[ae-sourcing] not started: ${out.skipped} (today ${s.today} live + ${s.today_staged} waiting, limit ${p.per_day})`); }
  if (out && out.skipped !== 'running') lastSkip = note;
  return out;
}
function status() {
  const snapshot = state();
  return { prefs: prefs(), running, current: activeRun, last: snapshot.last || null,
    ai_backlog: list(snapshot.ai_backlog).length + db.listings.peek(isStaged).length, ai_retry_after: snapshot.ai_retry_after || null,
    today: snapshot.day === new Date().toISOString().slice(0, 10) ? snapshot.day_added || 0 : 0,
    today_staged: snapshot.day === new Date().toISOString().slice(0, 10) ? snapshot.day_staged || 0 : 0 };
}
function stop() { stopAsked = true; return status(); }

module.exports = { prefs, savePrefs, run, tick, reviewStaged, mistralTrial, status, stop, search, freight, freightOptions, feeds, feedItems, findAll, _running: () => running };
