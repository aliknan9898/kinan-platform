// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Live AliExpress catalogue ("on-demand catalogue").
 *
 * The bulk importer (aeSourcing.js) copies supplier products into db.listings ahead of time. Because db.js keeps
 * every collection in memory, each imported product (plus one eligibility document per market) costs RAM forever,
 * and the catalogue size is capped by the server's memory.
 *
 * This module serves the AliExpress catalogue without importing it:
 *  1. search / product pages are fetched from AliExpress when a shopper asks, and kept only in a bounded
 *     in-process cache (TtlCache) that expires on its own — nothing is written to the database;
 *  2. a product becomes a real listing ("materialised") only when a shopper adds it to the cart, with a fresh
 *     price and stock read (never the cached one) and a delivery check for the shopper's country;
 *  3. while the live catalogue is on, the bulk importer can pause itself (settings.pause_bulk_import).
 *
 * Off by default (settings.enabled = false). Nothing changes in production until the owner switches it on.
 * Shoppers never see the supplier: product and variant ids are opaque (encrypted / HMAC), like publicIds.js.
 */
const crypto = require('crypto');
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');
const { TtlCache } = require('./ttlCache');

const SETTINGS_ID = 'set_ae_live';
const DEFAULTS = Object.freeze({
  enabled: false,
  pause_bulk_import: true,
  markup_pct: null,          // null → the AliExpress importer's markup (aeSourcing.prefs().markup_pct)
  search_ttl_min: 15,
  product_ttl_min: 360,
  delivery_ttl_min: 1440,
  max_cache_mb: 24,
  max_pending_calls: 12,     // AliExpress allows ~1 call per 1.2 s; beyond this the shopper gets a fast "busy" answer
  page_size: 20
});
const ID_PREFIX = 'lv_';
const now = () => Date.now();
const money = (n) => Math.round(Number(n) * 100) / 100;

// ---------------- settings ----------------

function settings() {
  const s = db.settings.get(SETTINGS_ID) || {};
  const out = { ...DEFAULTS, ...s };
  delete out.id;
  return out;
}
function saveSettings(b = {}) {
  const cur = settings(); const next = {};
  for (const k of ['enabled', 'pause_bulk_import']) if (typeof b[k] === 'boolean') next[k] = b[k];
  const nums = { markup_pct: [10, 400], search_ttl_min: [1, 120], product_ttl_min: [5, 1440], delivery_ttl_min: [60, 10080], max_cache_mb: [4, 128], max_pending_calls: [1, 50], page_size: [5, 50] };
  for (const [k, [lo, hi]] of Object.entries(nums)) {
    if (b[k] === undefined) continue;
    if (b[k] === null && k === 'markup_pct') { next[k] = null; continue; }
    const n = Number(b[k]);
    if (!Number.isFinite(n)) throw httpError(400, `${k} must be a number`);
    next[k] = Math.min(hi, Math.max(lo, n));
  }
  const doc = { ...cur, ...next };
  if (db.settings.get(SETTINGS_ID)) db.settings.update(SETTINGS_ID, doc); else db.settings.insert({ id: SETTINGS_ID, ...doc });
  if (next.max_cache_mb !== undefined) resetCache();
  return status();
}

const aliexpress = () => require('./aliexpress');
const enabled = () => settings().enabled === true;
/** Live catalogue answers only when it is switched on and Kinan's AliExpress account is connected (API mode). */
function ready() { return enabled() && aliexpress().status().mode === 'api'; }
function requireReady() {
  if (!enabled()) throw httpError(404, 'Not found');
  if (aliexpress().status().mode !== 'api') throw httpError(503, 'This catalogue is not available right now');
}
const markupPct = () => { const m = settings().markup_pct; return Number(m) > 0 ? Number(m) : require('./aeSourcing').prefs().markup_pct; };
const priceOf = (cost) => money(Math.max(0.5, Number(cost) * (1 + markupPct() / 100)));

/**
 * The listing a live product would become (never stored). Shown prices go through the shop's own buyer pricing
 * (catalog.buyerPrice: landed price with duty and tax for Kinan's own products, charm pricing, deals) on this draft,
 * so the live page, the cart and checkout show the same figure.
 */
function draftListing(p, delivery = null) {
  return {
    // The stored listing reads this country's shipping fee from its eligibility record (landed.aeShip). The draft has no
    // record (it is never stored), so the same quoted fee is given through the fields aeShip falls back to: with gb_fee
    // and eu_fee both set to it, aeShip returns that fee for any country. The draft is only used for this one country.
    ...(delivery ? { sourcing: { source: 'aliexpress', live: true, from: delivery.from || null,
      ...(typeof delivery.fee === 'number' && delivery.fee >= 0 ? { gb_fee: delivery.fee, eu_fee: delivery.fee } : {}),
      delivery_by_country: { [delivery.cc]: { min: delivery.min, days: delivery.days, fee: delivery.fee } } } } : {}),
    id: `lvd_${p.ae_product_id}`, seller_id: require('./buyforme').systemSeller().id, source: 'aliexpress', fulfillment: 'direct',
    ae_product_id: p.ae_product_id, item_type: 'ALIEXPRESS', title: p.title, images: p.images || [], currency: config.currency, status: 'active',
    skus: (p.skus || []).filter((s) => s.stock > 0).map((s) => ({ ...s, price: priceOf(s.cost_sale) }))
  };
}
function shownPrice(l, s, cc) {
  try { const out = require('./catalog').buyerPrice(l, s, cc || null); return Number(out.price) > 0 ? money(out.price) : s.price; } catch { return s.price; }
}

// ---------------- cache ----------------

let cache = null;
function getCache() {
  if (!cache) { const mb = settings().max_cache_mb; cache = new TtlCache({ ttlMs: 15 * 60e3, maxEntries: 2000, maxBytes: mb * 1024 * 1024 }); }
  return cache;
}
function resetCache() { cache = null; }

// Back-pressure: AliExpress calls are serialised by the client (one every ~1.2 s). A long queue would make every
// shopper wait; past `max_pending_calls` the live catalogue answers 503 at once and the app can retry.
let pendingCalls = 0;
async function guarded(fn) {
  if (pendingCalls >= settings().max_pending_calls) throw httpError(503, 'The catalogue is busy — try again in a moment');
  pendingCalls++;
  try { return await fn(); } finally { pendingCalls--; }
}

// ---------------- opaque ids ----------------
// A product id is the AliExpress product id encrypted with a key derived from the shop's public-id secret
// (AES-256-GCM, deterministic IV from an HMAC): stable, reversible on the server only, and tamper-evident.

function keys() {
  require('./publicIds').skuPub('lv', 'init'); // makes sure the shop's secret exists
  const secret = db.settings.get('set_pubid').key;
  const root = crypto.createHash('sha256').update(`kinan-ae-live|${secret}`).digest();
  return { enc: crypto.createHash('sha256').update(Buffer.concat([root, Buffer.from('enc')])).digest(), mac: crypto.createHash('sha256').update(Buffer.concat([root, Buffer.from('mac')])).digest() };
}
function encodeId(productId) {
  const pid = String(productId);
  if (!/^\d{9,20}$/.test(pid)) throw new Error('bad AliExpress product id');
  const k = keys();
  const iv = crypto.createHmac('sha256', k.mac).update(pid).digest().subarray(0, 12);
  const c = crypto.createCipheriv('aes-256-gcm', k.enc, iv);
  const body = Buffer.concat([c.update(pid, 'utf8'), c.final()]);
  return ID_PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
function decodeId(publicId) {
  const s = String(publicId || '');
  if (!s.startsWith(ID_PREFIX) || s.length > 80) return null;
  try {
    const raw = Buffer.from(s.slice(ID_PREFIX.length), 'base64url');
    if (raw.length < 29) return null;
    const k = keys();
    const d = crypto.createDecipheriv('aes-256-gcm', k.enc, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    const pid = Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
    return /^\d{9,20}$/.test(pid) ? pid : null;
  } catch { return null; }
}
const isLiveId = (s) => String(s || '').startsWith(ID_PREFIX);
/** Public variant id inside the live catalogue (HMAC of product + AliExpress sku), never the supplier's sku id. */
function skuPubLive(productId, aeSkuId) {
  return `v_${crypto.createHmac('sha256', keys().mac).update(`live|${productId}|${aeSkuId}`).digest('base64url').slice(0, 16)}`;
}

// ---------------- existing listings ----------------

/** The listing already made from this AliExpress product, if any (bulk-imported or materialised earlier). */
function existingListing(productId) {
  return db.listings.find((l) => l.source === 'aliexpress' && String(l.ae_product_id) === String(productId)) || null;
}
/** A product the team rejected, or a listing an admin took down, must never come back through the live catalogue. */
function blocked(l) {
  return Boolean(l && (l.review?.state === 'rejected' || ['rejected', 'removed', 'blocked'].includes(l.status)));
}

// ---------------- search ----------------

const hosted = (u) => { try { const m = require('./media'); return m.enabled() ? m.hosted(u) : u; } catch { return u; } };
const httpsUrl = (u) => (u ? String(u).replace(/^\/\//, 'https://').replace(/^http:/, 'https:') : null);

/** One page of AliExpress search results as shop cards. Cached for `search_ttl_min`. */
async function search({ q, page = 1, country } = {}) {
  requireReady();
  const term = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (term.length < 2) throw httpError(400, 'Type at least two letters to search');
  const pg = Math.min(50, Math.max(1, Math.floor(Number(page) || 1)));
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : 'GB';
  const st = settings();
  const key = `s|${term.toLowerCase()}|${pg}|${cc}|${String(config.currency)}|${markupPct()}`;
  const items = await getCache().wrap(key, () => guarded(async () => {
    const ae = require('../aliexpress/client');
    const { findAll } = require('./aeSourcing');
    const j = await ae.call('aliexpress.ds.text.search', {
      keyWord: term, local: 'en_US', countryCode: require('../countries').supplierCode('aliexpress', cc),
      currency: String(config.currency).toUpperCase(), pageSize: st.page_size, pageIndex: pg, sortBy: 'orders,desc'
    }, await aliexpress().token());
    const seen = new Set();
    return findAll(j, ['itemId', 'item_id', 'product_id', 'productId']).map((x) => {
      const id = String(x.itemId || x.item_id || x.product_id || x.productId);
      const cost = Number(String(x.targetSalePrice ?? x.salePrice ?? x.target_sale_price ?? x.sale_price ?? '').replace(/[^\d.]/g, ''));
      return { id, title: String(x.title || x.subject || x.product_title || '').slice(0, 200), image: httpsUrl(x.itemMainPic || x.itemMainPicUrl || x.item_main_pic || x.product_main_image_url || x.imageUrl || x.image), cost: cost > 0 ? cost : null, rating: Number(String(x.evaluateRate ?? x.evaluate_rate ?? '').replace(/[^\d.]/g, '')) || null };
    }).filter((x) => /^\d{9,20}$/.test(x.id) && x.cost && x.title && !seen.has(x.id) && seen.add(x.id));
  }), st.search_ttl_min * 60e3);
  // cards are built per request (not cached) so a blocked product disappears at once
  const cards = [];
  for (const x of items) {
    const ex = existingListing(x.id);
    if (blocked(ex)) continue;
    const draft = draftListing({ ae_product_id: x.id, title: x.title, images: x.image ? [x.image] : [], skus: [{ mp_sku_id: 'card', ae_sku_id: 'card', stock: 1, cost_sale: x.cost }] });
    cards.push({
      id: ex && ex.status === 'active' ? ex.id : encodeId(x.id), live: !(ex && ex.status === 'active'),
      title: x.title, image: x.image ? hosted(x.image) : null, min_price: shownPrice(draft, draft.skus[0], country), currency: config.currency, rating: x.rating
    });
  }
  return { q: term, page: pg, items: cards, has_more: items.length >= st.page_size };
}

// ---------------- product page ----------------

async function fetchFresh(productId, cc) {
  const shipTo = require('../countries').supplierCode('aliexpress', cc || 'GB');
  return guarded(() => aliexpress().fetchProduct(productId, shipTo));
}
async function productRaw(productId, cc) {
  return getCache().wrap(`p|${productId}|${cc || 'GB'}|${String(config.currency)}`, () => fetchFresh(productId, cc), settings().product_ttl_min * 60e3);
}

/** Buyer view of a live product. No supplier cost, supplier ids or exact stock leave the server. */
function toView(publicId, p, cc, delivery = null) {
  const draft = draftListing(p, delivery);
  const skus = draft.skus.map((s) => ({
    mp_sku_id: skuPubLive(p.ae_product_id, s.ae_sku_id || s.mp_sku_id), props: s.props, ...(s.opts ? { opts: s.opts } : {}),
    ...(s.image ? { image: hosted(s.image) } : {}), price: shownPrice(draft, s, cc), in_stock: true, low_stock: s.stock < 5
  }));
  return {
    id: publicId, live: true, title: p.title, description: p.description, images: p.images.map(hosted), currency: config.currency,
    skus, min_price: skus.length ? Math.min(...skus.map((s) => s.price)) : null, available: skus.length > 0
  };
}

async function product(publicId, { country } = {}) {
  requireReady();
  const pid = decodeId(publicId);
  if (!pid) throw httpError(404, 'Product not available');
  const ex = existingListing(pid);
  if (blocked(ex)) throw httpError(404, 'Product not available');
  // already a real listing: the shop should open the normal product page
  if (ex && ex.status === 'active') return { id: ex.id, live: false, redirect: `/p/${ex.id}` };
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  let p;
  try { p = await productRaw(pid, cc); } catch (e) { if (e.status) throw e; throw httpError(502, 'This product could not be loaded — try again'); }
  // with a country, price the draft with its delivery quote (cached) exactly as the real listing will be priced
  let delivery = null;
  if (cc) {
    const s = pickSku(p);
    try { const q = s ? await deliveryRaw(pid, s.ae_sku_id, cc) : null; if (q && Number(q.days) > 0) delivery = { cc, from: q.from, min: Number(q.min) || Number(q.days), days: Number(q.days), fee: q.fee ?? null }; } catch { /* priced without it */ }
  }
  return toView(publicId, p, cc, delivery);
}

// ---------------- delivery (per country, on demand) ----------------

async function deliveryRaw(productId, aeSkuId, cc) {
  return getCache().wrap(`d|${productId}|${aeSkuId}|${cc}`, () => guarded(() => require('./aeSourcing').freight(productId, aeSkuId, require('../countries').supplierCode('aliexpress', cc))), settings().delivery_ttl_min * 60e3);
}

async function delivery(publicId, { country, sku } = {}) {
  requireReady();
  const pid = decodeId(publicId);
  if (!pid) throw httpError(404, 'Product not available');
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  if (!cc) throw httpError(400, 'Choose a delivery country');
  const p = await productRaw(pid, cc);
  const s = pickSku(p, sku);
  if (!s) return { country: cc, available: false, reason: 'out_of_stock' };
  const q = await deliveryRaw(pid, s.ae_sku_id, cc);
  if (!q) return { country: cc, available: false, reason: 'no_route' };
  const lim = require('./eligibility').limitFor(cc);
  return { country: cc, available: Number(q.days) <= lim, min_days: Number(q.min) || Number(q.days), max_days: Number(q.days), fee: q.fee ?? null, currency: config.currency, ...(Number(q.days) > lim ? { reason: 'transit_over_limit' } : {}) };
}

function pickSku(p, skuPub) {
  const live = p.skus.filter((s) => s.stock > 0 && s.ae_sku_id);
  if (!live.length) return null;
  if (skuPub) return live.find((s) => skuPubLive(p.ae_product_id, s.ae_sku_id) === skuPub) || null;
  return [...live].sort((a, b) => a.cost_sale - b.cost_sale)[0];
}

// ---------------- materialise (add to cart) ----------------

const making = new Map(); // productId → in-flight promise: two shoppers adding the same product make one listing

/**
 * Turn a live product into a real listing so it can go in the cart and through checkout.
 * Reads price and stock fresh from AliExpress (never the cache), applies the same local intake rules as the importer,
 * checks delivery to the shopper's country, and goes through the catalogue's publication gate (smartImportPolicy).
 * Returns { listing_id, mp_sku_id } with the public variant id the cart expects.
 */
async function materialize(publicId, { country, sku } = {}) {
  requireReady();
  const pid = decodeId(publicId);
  if (!pid) throw httpError(404, 'Product not available');
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  if (making.has(pid)) await making.get(pid).catch(() => {});
  const run = (async () => {
    const ex = existingListing(pid);
    if (blocked(ex)) throw httpError(404, 'Product not available');
    if (ex && ex.status !== 'active') throw httpError(409, 'This product is being checked by our team — try again later');

    const fresh = await fetchFresh(pid, cc).catch((e) => { throw e.status ? e : httpError(502, 'This product could not be loaded — try again'); });
    getCache().set(`p|${pid}|${cc || 'GB'}|${String(config.currency)}`, fresh, settings().product_ttl_min * 60e3);
    const chosen = pickSku(fresh, sku);
    if (!chosen) throw httpError(409, sku ? 'This option is no longer available' : 'This product is out of stock');

    const A = require('./aeSourcing').prefs();
    if (chosen.cost_sale < A.min_cost || chosen.cost_sale > A.max_cost) throw httpError(422, 'This product is not available in our shop');

    let l = ex;
    if (!l) {
      const intake = require('./localProductReview').checkIntake({ title: fresh.title, images: fresh.images });
      if (intake.reason) throw httpError(422, 'This product is not available in our shop');
      const kinan = require('./buyforme').systemSeller();
      l = db.listings.insert({
        seller_id: kinan.id, source: 'aliexpress', fulfillment: 'direct', ae_product_id: fresh.ae_product_id,
        source_link: `https://www.aliexpress.com/item/${fresh.ae_product_id}.html`, taobao_item_id: null, mp_id: null, item_type: 'ALIEXPRESS',
        title: fresh.title, description: fresh.description, custom_description: true, images: intake.images, own_images: [],
        begin_amount: 1, currency: config.currency, category: require('./shipping').cleanCategory(null),
        skus: draftListing(fresh).skus,
        last_synced_at: now(), sync_error: null, ae_live: true, ae_live_at: now(),
        status: 'active', review: { state: 'approved', decided_at: now(), decided_by: 'ae_live', note: 'Added from the live AliExpress catalogue when a shopper chose it' }
      });
      if (l.status !== 'active') throw httpError(409, 'This product is being checked by our team — try again later');
      require('./translate').translateListing(l.id).catch(() => {});
    }

    const target = l.skus.find((s) => String(s.ae_sku_id) === String(chosen.ae_sku_id));
    if (!target) throw httpError(409, 'This option is no longer available');
    if (cc) await recordDelivery(l, target, pid, cc);
    return { listing_id: l.id, mp_sku_id: require('./publicIds').skuPub(l.id, target.mp_sku_id), price: shownPrice(db.listings.get(l.id), target, cc), currency: config.currency };
  })();
  making.set(pid, run);
  try { return await run; } finally { if (making.get(pid) === run) making.delete(pid); }
}

/** Delivery answer for one country, stored as an eligibility record (same shape as the importer's). */
async function recordDelivery(l, sku, pid, cc) {
  const E = require('./eligibility');
  let q = null;
  try { q = await deliveryRaw(pid, sku.ae_sku_id, cc); } catch (e) { console.warn('[ae-live] delivery', e.message); return; }
  const ok = q && Number(q.days) > 0;
  const life = E.config().ttl_days;
  E.writeRecord(l.id, cc, sku.mp_sku_id, 'ae_direct', {
    state: ok ? 'eligible' : 'unavailable', reason: ok ? 'verified' : 'no_route', supplier: 'aliexpress', origin: q?.from || null, method: q?.method || null,
    min_days: ok ? (Number(q.min) || Number(q.days)) : null, max_days: ok ? Number(q.days) : null, fee: q?.fee ?? null,
    currency: String(config.currency || 'usd').toUpperCase(), verified_at: now(), expires_at: now() + (ok ? life.eligible : life.unavailable) * 86400e3,
    attempts: 0, next_retry_at: now() + ((ok ? life.eligible : life.unavailable) - 1) * 86400e3, last_error: null
  });
  // the shop's delivery estimates (cards, cart, product page) read sourcing.delivery_by_country, as for imported products
  if (ok) {
    db.listings.update(l.id, (x) => ({
      ...x,
      sourcing: {
        ...(x.sourcing || {}), source: 'aliexpress', live: true, from: q.from || x.sourcing?.from || null,
        delivery_by_country: { ...(x.sourcing?.delivery_by_country || {}), [cc]: { min: Number(q.min) || Number(q.days), days: Number(q.days), fee: q.fee ?? null } }
      }
    }));
  }
}

// ---------------- storage report (read-only) ----------------

/**
 * How much the stored AliExpress catalogue costs, and which bulk-imported products nobody has used.
 * Read-only: it never removes anything. Removing listings needs the owner's approval (CLAUDE.md).
 */
function storageReport({ days = 60 } = {}) {
  const d = Math.min(365, Math.max(7, Math.floor(Number(days) || 60)));
  const cutoff = now() - d * 86400e3;
  const used = new Set();
  for (const c of db.carts.peek(() => true)) for (const it of c.items || []) used.add(it.listing_id);
  for (const w of db.wishlist.peek(() => true)) if (w.listing_id) used.add(w.listing_id);
  for (const o of db.orders.peek(() => true)) for (const ln of o.lines || o.items || []) if (ln.listing_id) used.add(ln.listing_id);
  const ae = db.listings.peek((l) => l.source === 'aliexpress');
  const elg = new Map();
  for (const e of db.eligibility.peek(() => true)) elg.set(e.listing_id, (elg.get(e.listing_id) || 0) + 1);
  const size = (x) => { try { return Buffer.byteLength(JSON.stringify(x)); } catch { return 0; } };
  let bytes = 0; let idleBytes = 0; let idle = 0; let live = 0; let eligibilityDocs = 0; const sample = [];
  for (const l of ae) {
    const b = size(l); bytes += b; eligibilityDocs += elg.get(l.id) || 0;
    if (l.ae_live) live++;
    const born = l.auto_added_at || l.ae_live_at || l.created_at || 0;
    if (!used.has(l.id) && born && born < cutoff) { idle++; idleBytes += b; if (sample.length < 20) sample.push({ id: l.id, title: String(l.title || '').slice(0, 80), status: l.status, added_at: born }); }
  }
  return {
    idle_after_days: d, aliexpress_listings: ae.length, materialised_live: live, eligibility_docs: eligibilityDocs,
    listings_mb: Math.round(bytes / 1048576 * 10) / 10, idle_listings: idle, idle_mb: Math.round(idleBytes / 1048576 * 10) / 10, sample,
    note: 'Read-only report. Nothing was removed.'
  };
}

function status() {
  const s = settings();
  return { settings: s, ready: ready(), aliexpress_mode: aliexpress().status().mode, pending_calls: pendingCalls, cache: getCache().info() };
}

module.exports = {
  settings, saveSettings, status, enabled, ready, search, product, delivery, materialize, storageReport,
  encodeId, decodeId, isLiveId, skuPubLive, _resetCache: resetCache
};
