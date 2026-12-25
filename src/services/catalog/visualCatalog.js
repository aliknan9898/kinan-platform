// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Camera search inside KINAN: from the shopper's photo to a KINAN product page.
 *
 *  1. find   — search Kinan's deliverable catalogue first. If it has no exact match, rank AliExpress image/keyword
 *              results and CJ keyword results against the product features recognized in the photo.
 *  2. quote  — KINAN's sale price for the shopper's country and currency, worked out with the same rules as every other
 *              Kinan product (landed.js margin price → charm.js price in the customer's currency) from the supplier's
 *              live price and the real shipping fee to that country. No reliable price → "price unavailable".
 *  3. preview — a KINAN-branded product page (photos, description, options with each option's price, delivery, the
 *              seller and product-safety details). Supplier name, logo, links and ids never reach the shopper:
 *              results carry an encrypted reference (`vp_…`) that only this server can read.
 *  4. adopt  — "Add to cart" on a new product: stock, shipping, price and the current publishing rules are checked
 *              again, the product is imported into Kinan's shop and goes through the usual product review gate
 *              (AI review, or the admin queue when the AI cannot decide). Only an approved, active listing can be
 *              bought, and checkout re-checks its price and stock with the supplier (orders.js).
 */
const crypto = require('crypto');
const db = require('../../db');
const { config } = require('../../config');
const { httpError } = require('../../auth');
const { isMarket, supplierCode } = require('../../countries');

const now = () => Date.now();
const list = (v) => (Array.isArray(v) ? v : []);
const REF_TTL = 24 * 3600e3;
const QUOTE_TTL = 30 * 60e3;
const MAX_RESULTS = 24;
const ID = /^\d{9,20}$/;
const CJ_ID = /^[A-Za-z0-9-]{8,64}$/;
const REVIEW = 'This product needs Kinan verification before ordering';

// ---------------- opaque references (no supplier id in the shopper's browser) ----------------

function refKey() {
  return crypto.createHash('sha256').update(`kinan-visual-ref|${require('./publicIds').secret()}`).digest();
}
/**
 * An encrypted, expiring reference to one supplier product (product id + supplier order count), short enough for a
 * page address: "vp_" + base64url(iv 12 · tag 12 · "id.orders.minutes").
 */
function seal(id, orders = null, source = 'aliexpress') {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', refKey(), iv, { authTagLength: 12 });
  const text = `${id}.${Number.isSafeInteger(orders) && orders >= 0 ? orders.toString(36) : ''}.${Math.floor(now() / 60e3).toString(36)}${source === 'cj' ? '.cj' : ''}`;
  const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return `vp_${Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url')}`;
}
function open(ref) {
  const s = String(ref || '');
  if (!/^vp_[A-Za-z0-9_-]{40,135}$/.test(s)) throw httpError(400, 'Invalid product reference');
  let parts;
  try {
    const raw = Buffer.from(s.slice(3), 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', refKey(), raw.subarray(0, 12), { authTagLength: 12 });
    d.setAuthTag(raw.subarray(12, 24));
    parts = Buffer.concat([d.update(raw.subarray(24)), d.final()]).toString('utf8').split('.');
  } catch { throw httpError(400, 'Invalid product reference'); }
  const [id, o, t, source] = parts;
  if (!(source === 'cj' ? CJ_ID : ID).test(String(id)) || !(now() - parseInt(t, 36) * 60e3 < REF_TTL)) throw httpError(410, 'This search has expired — search with the photo again');
  return { id, orders: o ? parseInt(o, 36) : null, ...(source === 'cj' ? { source } : {}) };
}

// ---------------- KINAN branding of supplier text ----------------

/** Supplier text as KINAN shows it: no marketplace names, store names, links, ids or contact details. */
function brandClean(text, max = 5000) {
  return String(text || '')
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' ')
    .replace(/\b(ali\s*express|alibaba|ali\s*baba)\s+(choice|plaza|official)\b/gi, ' ')
    .replace(/\b(ali\s*express|aliexpress\.\w+|alibaba|taobao|1688|tmall|ali\s*baba)\b/gi, ' ')
    .replace(/\b(cj\s*dropshipping|cjdropshipping|cj\s*drop\s*shipping)\b/gi, ' ')
    .replace(/\b(choice|plaza)\s+(store|official)\b/gi, ' ')
    .replace(/\b(item|product|sku)\s*(id|no\.?|number)?\s*[:#]?\s*\d{9,20}\b/gi, ' ')
    .replace(/\b\d{12,20}\b/g, ' ')
    .replace(/\b(our|the)\s+(store|shop)\b[^.!?\n]*[.!?]?/gi, ' ')
    .replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ').trim().slice(0, max);
}

function productImage(value, source = 'aliexpress') {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value.startsWith('//') ? 'https:' + value : value);
    const hosts = source === 'cj' ? /(^|\.)(cjdropshipping\.com|cjdropshipping\.cn|cjpacket\.com)$/i : /(^|\.)(alicdn\.com|aliexpress-media\.com)$/i;
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !hosts.test(url.hostname)) return null;
    url.protocol = 'https:';
    return url.href;
  } catch { return null; }
}
/** Kinan's own copy of a supplier photo when media hosting is on (services/catalog/media.js); unchanged otherwise. */
function shown(u) {
  try { const media = require('./media'); return media.enabled() ? media.hosted(u) : u; } catch { return u; }
}

// ---------------- AliExpress search: by photo, then by words ----------------

// AliExpress dropshipping image search. Documented shape (aliexpress.ds.image.search): flat parameters target_language,
// target_currency, product_cnt (≤150), sort, shpt_to and image_file_bytes (the image, at most 100 KB). The newer
// aliexpress.ds.image.searchV2 is tried first and the older name when the gateway does not know it; the method that
// answers is remembered. VERIFY in the AliExpress console (App Management → API permissions) which one the app has.
// Backing off keeps shoppers from waiting: a permission refusal → 12 h, an unknown method on both names → 12 h,
// any other failure → 1 h, a timeout → 15 min. The words search is always used as well.
const IMAGE_METHODS = () => [...new Set([process.env.AE_IMAGE_SEARCH_METHOD, 'aliexpress.ds.image.searchV2', 'aliexpress.ds.image.search'].filter(Boolean))];
const IMAGE_MAX_BYTES = 100 * 1024;
const imageState = { status: 'untested', method: null, checked_at: null, off_until: 0, reason: null };
const UNKNOWN_METHOD = /InvalidApi|invalid.?method|api.*(not|does not) exist|method.*not.*(exist|found)|isv\.invalid-method/i;
const PERMISSION = /permission|not authori[sz]ed|insufficient|isv\.|access.?denied|appkey|not.*(open|available).*app/i;

function withTimeout(promise, ms) {
  let t;
  return Promise.race([promise, new Promise((resolve) => { t = setTimeout(() => resolve({ timeout: true }), ms); })]).finally(() => clearTimeout(t));
}

/** The base64 bytes of a JPEG/PNG/WebP data URL, or null when it is not one or is over AliExpress's 100 KB limit. */
function imageBytes(dataUrl) {
  const m = String(dataUrl || '').match(/^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const size = Math.floor(m[1].length * 3 / 4) - (m[1].endsWith('==') ? 2 : m[1].endsWith('=') ? 1 : 0);
  return size > 0 && size <= IMAGE_MAX_BYTES ? m[1] : null;
}

function backOff(status, reason, ms) {
  Object.assign(imageState, { status, checked_at: now(), reason: String(reason || '').slice(0, 160), off_until: now() + ms });
}

async function byImage(image, country) {
  if (process.env.AE_IMAGE_SEARCH === '0') return { status: 'off', rows: [] };
  if (imageState.off_until > now()) return { status: 'unsupported', rows: [] };
  const bytes = imageBytes(image);
  if (!bytes) return { status: 'skipped', rows: [] };
  const ae = require('../../aliexpress/client');
  const params = { image_file_bytes: bytes, product_cnt: 40, shpt_to: supplierCode('aliexpress', country), target_currency: String(config.currency).toUpperCase(), target_language: 'EN', sort: 'LAST_VOLUME_DESC' };
  const methods = imageState.method ? [imageState.method] : IMAGE_METHODS();
  let lastError = null;
  for (const method of methods) {
    let j;
    try {
      const tok = await require('../suppliers/aliexpress').token();
      j = await withTimeout(ae.call(method, params, tok), 9000);
    } catch (e) {
      lastError = e;
      const text = `${e.message} ${e.code || ''}`;
      if (UNKNOWN_METHOD.test(text)) continue; // try the other name
      if (PERMISSION.test(text)) {
        backOff('no_permission', `${method}: ${e.message}`, 12 * 3600e3);
        console.warn(`[visual] AliExpress refused ${method} for this app — words search only for 12 h:`, e.message);
        return { status: 'unsupported', rows: [] };
      }
      backOff('error', `${method}: ${e.message}`, 3600e3);
      return { status: 'error', rows: [] };
    }
    if (j && j.timeout) { backOff('timeout', `${method}: no answer in 9 s`, 15 * 60e3); return { status: 'timeout', rows: [] }; }
    const rows = require('../suppliers/aeSourcing').findAll(j, ['itemId', 'item_id', 'product_id', 'productId']).map((x) => ({
      id: String(x.itemId || x.item_id || x.product_id || x.productId),
      title: String(x.title || x.subject || x.product_title || ''),
      image: x.product_main_image_url || x.itemMainPic || x.item_main_pic || x.itemMainPicUrl || x.image || null,
      orders: (() => { const raw = String(x.lastest_volume ?? x.orders ?? x.volume ?? '').trim(); const n = Number(raw.replace(/[,+\s]/g, '')); return raw !== '' && Number.isSafeInteger(n) ? n : null; })(),
      via: 'image'
    })).filter((x) => ID.test(x.id));
    Object.assign(imageState, { status: 'ok', method, checked_at: now(), reason: null, off_until: 0 });
    return { status: 'ok', rows };
  }
  backOff('unknown_method', `none of ${methods.join(', ')} is available: ${lastError?.message || ''}`, 12 * 3600e3);
  imageState.method = null;
  return { status: 'unsupported', rows: [] };
}

async function byWords(query, country) {
  const r = await require('./visualSuppliers').retrieve(query, country);
  return { status: r.status, rows: r.rows || [] };
}

const cleanPhrase = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 80);
const validPhrase = (s) => s && /^[\p{L}\p{N} &'()+,./-]+$/u.test(s);

/**
 * Supplier products for a photographed product, ranked: [{ ref, title, image, match: 'exact'|'similar', … }].
 * `recognized` is what /api/search/image returned (query, alternatives, criteria). The photo is used only for this search.
 */
async function find({ image = null, recognized = {}, country, aliOnly = false, buyer = null } = {}) {
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  const query = cleanPhrase(recognized.query);
  if (!validPhrase(query)) throw httpError(400, 'Invalid product search');
  const rank = rankFor(recognized);
  const local = localMatches(recognized, country);
  if (local.some((item) => item.match === 'exact')) return { status: 'ok', query, items: local };
  const tasks = [findAliExpress(image, recognized, country, rank, aliOnly)];
  if (!aliOnly) tasks.push(withDeadline(findCJ(query, country, rank), 12000));
  const searches = await Promise.allSettled(tasks);
  const rows = searches.flatMap((result) => result.status === 'fulfilled' ? result.value.rows : []).sort(compareMatches);
  const cards = rows.map((row) => cardFor(row, country)).filter(Boolean);
  if (aliOnly && buyer?.role === 'buyer' && !adopting) {
    const best = rows.findIndex((row) => row.via === 'image' && row.tier === 'exact');
    const card = cards[best];
    if (card && !card.in_kinan) {
      card.importing = true;
      void adopt(card.ref, null, country, buyer, { automatic: true }).catch(() => {});
    }
  }
  const unique = new Map();
  for (const card of [...local, ...cards]) {
    const key = card.listing_id || card.ref;
    if (!unique.has(key) || unique.get(key).match !== 'exact') unique.set(key, card);
  }
  const items = [...unique.values()].sort((a, b) => Number(b.match === 'exact') - Number(a.match === 'exact')).slice(0, MAX_RESULTS);
  if (items.length) return { status: 'ok', query, items };
  const anyOk = searches.some((result) => result.status === 'fulfilled' && result.value.ok);
  return { status: anyOk ? 'none' : 'unavailable', items, query,
    message: anyOk ? 'We could not find a product close to your photo' : 'Search by photo is busy — try again in a moment' };
}

function rankFor(recognized) {
  const visual = require('./visual');
  const query = cleanPhrase(recognized.query);
  const criteria = visual.constraints({ ...(recognized.criteria || {}), query });
  if (!criteria.required.length && validPhrase(query)) return visual.relevance(visual.constraints({ required: [[query]], query }));
  return visual.relevance(criteria);
}

function localMatches(recognized, country) {
  if (!isMarket(country) || !validPhrase(cleanPhrase(recognized.query))) return [];
  const rank = rankFor(recognized);
  const products = require('./catalog').rankedProducts(country, (listing) => rank(listing.title)?.score || 0, MAX_RESULTS);
  return products.map((p) => ({
    listing_id: p.id, title: brandClean(p.title, 200), title_ar: p.title_ar ? brandClean(p.title_ar, 200) : null,
    image: p.images?.[0] || null, match: rank(p.title).tier, in_kinan: true, shop: p.shop?.name,
    price: p.delivered_price ?? p.min_price, currency: p.currency, price_status: 'ready'
  }));
}

const compareMatches = (a, b) => (a.tier === b.tier ? 0 : a.tier === 'exact' ? -1 : 1) || b.score - a.score || (b.orders || 0) - (a.orders || 0);

async function withDeadline(operation, ms, fallback = { ok: false, rows: [] }) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); })]);
  } finally { clearTimeout(timer); }
}

async function findCJ(query, country, rank) {
  if (!require('../../cj/client').enabled()) return { ok: false, rows: [] };
  const { items } = await require('../suppliers/cj').search({ q: query, country: supplierCode('cj', country), size: 20 });
  const rows = new Map();
  for (const { pid, title, image } of items) {
    if (!CJ_ID.test(pid) || rows.has(pid)) continue;
    const fit = rank(title);
    const photo = productImage(image, 'cj');
    if (fit && photo && brandClean(title, 200)) rows.set(pid, { id: pid, title, image: photo, ...fit, source: 'cj' });
  }
  return { ok: true, rows: [...rows.values()] };
}

async function findAliExpress(image, recognized, country, rank, fast = false) {
  if (!require('../suppliers/aliexpress').apiReady()) return { ok: false, rows: [] };
  const query = cleanPhrase(recognized.query);
  const seen = new Map();
  const add = (rows, phraseIndex) => {
    for (const row of rows) {
      const title = String(row.title || '').trim().slice(0, 200);
      if (!ID.test(String(row.id)) || !title) continue;
      const fit = rank(title);
      if (!fit) continue;
      const prev = seen.get(row.id);
      const score = fit.score + (row.via === 'image' ? 8 : 0) - phraseIndex;
      if (!prev || prev.score < score || (!prev.image && productImage(row.image))) {
        seen.set(row.id, { id: String(row.id), title, image: productImage(row.image) || prev?.image || null, orders: Number.isFinite(row.orders) ? row.orders : prev?.orders ?? null, tier: fit.tier, score: Math.max(score, prev?.score ?? -1e9), via: row.via || prev?.via || 'words' });
      }
    }
  };
  const sources = {};
  const ends = now() + 18000;
  const withinBudget = (result) => withDeadline(result, Math.max(0, ends - now()), { status: 'unavailable', rows: [] });
  // 1. the photo itself, when the account may use image search
  if (image) { const r = await withinBudget(withDeadline(byImage(image, country), 6500, { status: 'unavailable', rows: [] })); sources.image = r.status; add(r.rows, 0); }
  if (fast && [...seen.values()].some((row) => row.via === 'image' && row.tier === 'exact')) return { ok: true, rows: [...seen.values()] };
  // 2. the words; a second (and third) phrase when the first finds too few exact matches
  const phrases = [query, ...list(recognized.alternatives).map(cleanPhrase).filter(validPhrase)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  sources.words = [];
  for (const [i, phrase] of phrases.entries()) {
    if (now() >= ends) break;
    const exact = [...seen.values()].filter((x) => x.tier === 'exact').length;
    if (i > 0 && (exact >= 6 || (i > 1 && seen.size >= 8))) break;
    const r = await withinBudget(byWords(phrase, country));
    sources.words.push(r.status);
    add(r.rows, i);
  }
  return { ok: sources.image === 'ok' || sources.words.includes('ok'), rows: [...seen.values()] };
}

// ---------------- products Kinan already sells ----------------

function existingFor(id, source) {
  const kinan = require('../orders/buyforme').SYSTEM_SELLER;
  const field = source === 'cj' ? 'cj_pid' : 'ae_product_id';
  const all = db.listings.all((l) => String(l[field] || '') === id && ['active', 'pending_review'].includes(l.status));
  return all.find((l) => l.seller_id === kinan && l.status === 'active') || all.find((l) => l.status === 'active') || all.find((l) => l.seller_id === kinan) || null;
}

function existingCard(l, country) {
  if (l.status !== 'active') return { listing_id: null, price_status: 'review', reason: 'This product is being checked by Kinan' };
  try {
    const v = require('./catalog').buyerListing(l.id, country);
    if (v.availability && v.availability.available === false) return { listing_id: l.id, price_status: 'unavailable', reason: 'Not available for delivery to your country' };
    return { listing_id: l.id, price: v.min_price, currency: v.currency, price_status: 'ready', shop: v.shop?.name, image: v.images?.[0] || null, title: brandClean(v.title, 200) };
  } catch { return null; }
}

function cardFor(x, country) {
  const base = { ref: seal(x.id, x.orders, x.source), title: brandClean(x.title, 200), image: x.image ? shown(x.image) : null, match: x.tier };
  const l = existingFor(x.id, x.source);
  if (l) {
    const e = existingCard(l, country);
    if (e) return { ...base, ...e, image: e.image || base.image, title: e.title || base.title, in_kinan: true };
  }
  if (x.source === 'cj') return { ...base, price_status: 'review', reason: REVIEW };
  const q = quoteCache.get(`${x.id}|${country}`);
  if (q && q.until > now()) return { ...base, ...publicQuote(q.value), image: base.image || q.value.image || null };
  return { ...base, price_status: 'pending' };
}

// ---------------- KINAN price for a supplier product ----------------

/** A not-yet-imported product shaped like the listing the import would create, so the same pricing rules apply. */
function virtualListing(p, quote, country) {
  const landed = require('../money/landed');
  return {
    id: 'lst_visual_preview', seller_id: require('../orders/buyforme').systemSeller().id, source: 'aliexpress', fulfillment: 'direct',
    title: p.title, description: p.description, images: p.images, skus: p.skus, ae_from: quote?.from || null, currency: config.currency,
    sourcing: { gb_fee: country === 'GB' ? quote?.fee ?? null : null, eu_fee: landed.isEU(country) ? quote?.fee ?? null : null }
  };
}

/** KINAN's sale price (sale currency) of one option for `country`, or null when it cannot be trusted. */
function salePrice(vl, sku, country, fee) {
  const landed = require('../money/landed');
  if (!(Number(sku.cost_sale) > 0) || !Number.isFinite(Number(fee))) return null;
  // The shop's shipping rule must cover the real fee to this country; otherwise the price would not be reliable
  if (Number(fee) > landed.aeShip(vl, country) + 0.005) return null;
  const base = landed.priceFor(vl, sku, country); // all-inclusive: duty and tax of the shopper's country
  if (!(base > 0)) return null;
  return require('../money/charm').shopPrice(vl, { ...sku, price: base }, country, base).price;
}

/** The publishing rules every AliExpress product must meet before it can be sold (same as the sourcing robot). */
function rules(country) {
  const p = require('../suppliers/aeSourcing').prefs();
  const E = require('./eligibility');
  const days = E.enforced(country) ? Math.min(p.max_days, E.limitFor(country)) : p.max_days;
  return { min_stock: 5, min_cost: p.min_cost, max_cost: p.max_cost, max_days: days, min_orders: p.min_orders, min_photos: 3 };
}
function ruleProblem(p, orders, quote, r) {
  const buyable = p.skus.filter((s) => s.stock >= r.min_stock && s.cost_sale >= r.min_cost && s.cost_sale <= r.max_cost);
  if (!p.skus.some((s) => s.stock > 0)) return 'out_of_stock';
  if (!buyable.length) return p.skus.some((s) => s.stock >= r.min_stock) ? 'price_rule' : 'low_stock';
  if (list(p.images).length < r.min_photos) return 'photos';
  if (!(Number(orders) >= r.min_orders)) return 'demand';
  if (!quote) return 'no_shipping';
  if (!(Number(quote.days) <= r.max_days)) return 'slow_delivery';
  return null;
}
const REASONS = {
  out_of_stock: 'Out of stock', low_stock: 'Not enough stock to sell yet', price_rule: 'Outside Kinan’s price range',
  photos: 'Not enough product photos', demand: 'Not yet verified for sale on Kinan', no_shipping: 'Cannot be delivered to your country',
  slow_delivery: 'Delivery to your country takes too long', no_price: 'Price unavailable — not for sale until Kinan verifies it',
  supplier: 'Price unavailable right now — try again later'
};

const quoteCache = new Map();
function remember(key, value) {
  quoteCache.delete(key);
  if (quoteCache.size >= 600) quoteCache.delete(quoteCache.keys().next().value);
  quoteCache.set(key, { value, until: now() + QUOTE_TTL });
  return value;
}
function publicQuote(q) {
  return q.price_status === 'ready'
    ? { price: q.price, currency: config.currency, price_status: 'ready', ...(q.import_duty ? { import_duty_at_checkout: true } : {}), ...(q.days ? { days: q.days } : {}), purchasable: q.purchasable, ...(q.reason ? { reason: REASONS[q.reason] } : {}) }
    : { price_status: 'unavailable', purchasable: false, reason: REASONS[q.reason] || REASONS.no_price };
}

/** Live supplier details + shipping to `country` for one product, checked against the rules. Cached for 30 minutes. */
async function inspect(id, orders, country, { fresh = false } = {}) {
  const key = `${id}|${country}`;
  const hit = quoteCache.get(key);
  if (!fresh && hit && hit.until > now() && hit.value.product) return hit.value;
  const aes = require('../suppliers/aliexpress');
  let p;
  try { p = await aes.fetchProduct(id, supplierCode('aliexpress', country)); } catch (e) {
    return { price_status: 'unavailable', reason: /no buyable options/i.test(e.message) ? 'out_of_stock' : 'supplier', purchasable: false };
  }
  const r = rules(country);
  const inStock = p.skus.filter((s) => s.stock > 0).sort((a, b) => a.cost_sale - b.cost_sale);
  const pick = inStock.find((s) => s.stock >= r.min_stock && s.cost_sale >= r.min_cost && s.cost_sale <= r.max_cost) || inStock[0];
  let quote = null;
  if (pick && pick.ae_sku_id) {
    try { quote = await require('../suppliers/aeSourcing').freight(id, pick.ae_sku_id, supplierCode('aliexpress', country)); } catch { quote = undefined; }
  }
  const image = productImage(p.images[0]) ? shown(p.images[0]) : null;
  if (quote === undefined) return { price_status: 'unavailable', reason: 'supplier', purchasable: false, image };
  const problem = ruleProblem(p, orders, quote, r);
  const vl = virtualListing(p, quote, country);
  const price = pick && quote ? salePrice(vl, pick, country, quote.fee) : null;
  const value = {
    product: p, quote, quotedSkuId: pick?.ae_sku_id, image, rules: r, problem, import_duty: false,
    price_status: price ? 'ready' : 'unavailable', price, days: quote?.days || null,
    purchasable: Boolean(price) && !problem, reason: !price ? (problem === 'out_of_stock' || problem === 'no_shipping' ? problem : 'no_price') : problem
  };
  return remember(key, value);
}

/** Prices for result cards (at most 3 per call; the shop asks for the next ones while the first are shown). */
async function quotes(refs, country, statusOnly = false) {
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  if (!Array.isArray(refs) || !refs.length || refs.length > 3) throw httpError(400, 'Ask for 1 to 3 prices at a time');
  const out = [];
  for (const ref of refs) {
    const { id, orders, source } = open(ref);
    const l = existingFor(id, source);
    const e = l && existingCard(l, country);
    if (e) { out.push({ ref, ...e, in_kinan: true }); continue; }
    if (statusOnly) { out.push({ ref }); continue; }
    if (source === 'cj' || !require('../suppliers/aliexpress').apiReady()) {
      out.push({ ref, price_status: 'unavailable', purchasable: false, reason: source === 'cj' ? REVIEW : REASONS.supplier });
      continue;
    }
    const q = await inspect(id, orders, country);
    out.push({ ref, ...publicQuote(q), ...(q.image ? { image: q.image } : {}) });
  }
  return { quotes: out };
}

// ---------------- KINAN product page for a supplier product ----------------

function optionView(p, vl, country, fee) {
  const catalog = require('./catalog');
  const r = rules(country);
  const og = catalog.optionGroups(p.skus);
  return {
    option_groups: og ? og.groups.map((g) => ({ ...g, values: g.values.map((v) => (v.image ? { ...v, image: shown(v.image) } : v)) })) : null,
    skus: p.skus.map((s, i) => {
      const price = salePrice(vl, s, country, fee);
      const ok = Boolean(price) && s.stock >= r.min_stock && s.cost_sale >= r.min_cost && s.cost_sale <= r.max_cost;
      return {
        id: `o_${crypto.createHmac('sha256', refKey()).update(`${p.ae_product_id}|${s.ae_sku_id}`).digest('base64url').slice(0, 12)}`,
        props: og ? og.picks[i].join(' / ') : brandClean(s.props, 120), ...(og ? { pick: og.picks[i] } : {}),
        ...(s.image ? { image: shown(s.image) } : {}), price: price || null, price_status: price ? 'ready' : 'unavailable',
        in_stock: s.stock > 0, stock: Math.min(s.stock, 200), purchasable: ok
      };
    })
  };
}

async function preview(ref, country) {
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  const { id, orders, source } = open(ref);
  const l = existingFor(id, source);
  if (l && l.status === 'active') return { ref, listing_id: l.id };
  if (source === 'cj') return previewCJ(ref, id);
  if (!require('../suppliers/aliexpress').apiReady()) throw httpError(503, 'Search by photo is not available right now');
  const q = await inspect(id, orders, country);
  if (!q.product) throw httpError(q.reason === 'out_of_stock' ? 404 : 503, REASONS[q.reason] || REASONS.supplier);
  const p = q.product;
  const vl = virtualListing(p, q.quote, country);
  const opts = optionView(p, vl, country, q.quote?.fee);
  const seller = require('../orders/buyforme').systemSeller();
  const reason = l ? 'review' : q.problem || (opts.skus.some((s) => s.purchasable) ? null : 'no_price');
  return {
    ref, title: brandClean(p.title, 200), description: brandClean(p.description), images: p.images.map(productImage).filter(Boolean).map(shown),
    currency: config.currency, shop: { name: seller.shop_name || 'Kinan' }, ...opts,
    delivery: q.quote ? { min_days: q.quote.min || null, max_days: q.quote.days } : null,
    taxes_included: true,
    purchasable: !reason, ...(reason ? { reason: reason === 'review' ? 'This product is being checked by Kinan' : REASONS[reason] } : {}),
    safety: require('./gpsr').forListing({ title: p.title, description: p.description }),
    return_policy: seller.return_policy || null, preview: true
  };
}

async function previewCJ(ref, id) {
  let p;
  try { p = await require('../suppliers/cj').fetchProduct({ pid: id }); } catch { throw httpError(503, 'Search by photo is busy — try again in a moment'); }
  const image = (url) => {
    const safe = productImage(url, 'cj');
    return safe ? shown(safe) : null;
  };
  return {
    ref, title: brandClean(p.title, 200), description: brandClean(p.description),
    images: p.images.map(image).filter(Boolean), currency: config.currency, shop: { name: 'Kinan' },
    skus: p.skus.map((sku, index) => ({
      id: `o_${index}`, props: brandClean(sku.props, 120), image: image(sku.image),
      stock: 0, in_stock: false, price_status: 'unavailable', purchasable: false
    })),
    reason: REVIEW, purchasable: false, preview: true, review_required: true
  };
}

// ---------------- "Add to cart" on a new product: import through the review gate ----------------

const adoptions = new Map();
let adopting = false;
function adoptLimit(userId) {
  const t = now(); let a = adoptions.get(userId);
  if (!a || t - a.t > 3600e3) { a = { n: 0, t }; adoptions.set(userId, a); }
  if (++a.n > 8) throw httpError(429, 'Too many new products at once — try again later');
  if (adoptions.size > 5000) for (const [k, v] of adoptions) if (t - v.t > 3600e3) adoptions.delete(k);
}

function cartItem(listingId, country, optionId, chosen) {
  const catalog = require('./catalog');
  const v = catalog.buyerListing(listingId, country);
  if (v.availability && v.availability.available === false) return null;
  const l = db.listings.get(listingId);
  const real = chosen && l.skus.find((s) => s.ae_sku_id === chosen.ae_sku_id);
  const pub = real && require('./publicIds').skuPub(l.id, real.mp_sku_id);
  const s = v.skus.find((x) => x.mp_sku_id === pub) || (v.skus.length === 1 ? v.skus[0] : null);
  if (!s || !s.in_stock) return null;
  return { listing_id: v.id, mp_sku_id: s.mp_sku_id, title: v.title, shop_id: v.shop?.id, direct: true, props: v.skus.length > 1 ? s.props : '', price: s.price, currency: v.currency, image: s.image || v.images[0] || null };
}

async function adopt(ref, optionId, country, user, { automatic = false } = {}) {
  if (!user || user.role !== 'buyer') throw httpError(401, 'Sign in to add this product to your cart');
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  const { id, orders, source } = open(ref);
  const existing = existingFor(id, source);
  if (existing) {
    if (existing.status !== 'active') return { state: 'pending_review', message: 'This product is being checked by Kinan' };
    return { state: 'active', listing_id: existing.id, item: cartItem(existing.id, country, optionId, null) };
  }
  if (source === 'cj') throw httpError(409, REVIEW);
  if (!require('../suppliers/aliexpress').apiReady()) throw httpError(503, 'Search by photo is not available right now');
  adoptLimit(user.id);
  if (adopting) throw httpError(429, 'Kinan is checking another product — try again in a moment');
  adopting = true;
  try {
    // 1. fresh stock, shipping and price; the current publishing rules
    const q = await inspect(id, orders, country, { fresh: true });
    if (!q.product) throw httpError(409, REASONS[q.reason] || REASONS.supplier);
    if (q.problem) throw httpError(409, REASONS[q.problem]);
    const p = q.product;
    const vl = virtualListing(p, q.quote, country);
    const opts = optionView(p, vl, country, q.quote.fee);
    const idx = opts.skus.findIndex((s) => s.id === optionId);
    const chosen = idx >= 0 ? p.skus[idx] : null;
    if (optionId && (!chosen || !opts.skus[idx].purchasable)) throw httpError(409, 'This option cannot be bought right now — choose another');
    if (!opts.skus.some((s) => s.purchasable)) throw httpError(409, REASONS.no_price);
    // 2. import into Kinan's shop: pending review, priced by Kinan's rules
    const aes = require('../suppliers/aliexpress');
    const kinan = require('../orders/buyforme').systemSeller();
    let l;
    try { l = await aes.publish(kinan, { link: id }); } catch (e) { throw httpError(409, 'This product cannot be added right now — try again later'); }
    const r = q.rules;
    const keep = l.skus.filter((s) => (!automatic || s.ae_sku_id === q.quotedSkuId) && s.stock >= r.min_stock && s.cost_sale >= r.min_cost && s.cost_sale <= r.max_cost);
    if (!keep.length) { db.listings.remove(l.id); throw httpError(409, 'Stock or price changed — try again'); }
    const landed = require('../money/landed');
    const sourcing = {
      source: 'aliexpress', via: 'photo_search', orders, from: q.quote.from || null, at: now(), cost: Math.min(...keep.map((s) => s.cost_sale)),
      gb_days: country === 'GB' ? q.quote.days : null, gb_min: country === 'GB' ? q.quote.min || null : null, gb_fee: country === 'GB' ? q.quote.fee : null,
      eu_days: landed.isEU(country) ? q.quote.days : null, eu_min: landed.isEU(country) ? q.quote.min || null : null, eu_fee: landed.isEU(country) ? q.quote.fee : null,
      delivery_by_country: { [country]: { min: q.quote.min || null, days: q.quote.days, fee: q.quote.fee } }
    };
    l = db.listings.update(l.id, (x) => ({ ...x, title: brandClean(x.title, 200) || x.title, description: brandClean(x.description), status: 'pending_review', review: { state: 'pending', submitted_at: now(), via: 'photo_search' }, ae_from: q.quote.from || null, sourcing,
      skus: keep.map((s) => ({ ...s, price: landed.priceFor({ ...x, sourcing, fulfillment: 'direct', source: 'aliexpress' }, s) })) }));
    // 3. the product review gate: the same AI review as the sourcing robot; when it cannot decide, the admin queue
    const src = require('../suppliers/sourcing');
    const dept = Object.keys(src.DEPARTMENTS)[0];
    const item = { kw: brandClean(p.title, 60), dept, group: Object.keys(src.DEPARTMENTS[dept].groups)[0] };
    const d = await src.curate(db.listings.get(l.id), item);
    if (!d || d.error) {
      console.log(`[visual] ${l.id} waits for admin review (AI ${d ? 'unavailable' : 'off'})`);
      return { state: 'pending_review', message: 'This product is being checked by Kinan' };
    }
    const reason = src.reviewRejection(l.id, d, src.prefs().min_quality);
    require('./localProductReview').recordFull('aliexpress', id, l, d, reason);
    if (reason) { db.listings.remove(l.id); return { state: 'rejected', message: 'Kinan cannot sell this product' }; }
    const D = src.DEPARTMENTS;
    const [dp, grp] = /:/.test(d.section || '') && D[d.section.split(':')[0]]?.groups[d.section.split(':')[1]] ? d.section.split(':') : [D[d.department] ? d.department : item.dept, item.group];
    const sec = D[dp].groups[grp] ? grp : Object.keys(D[dp].groups)[0];
    db.listings.update(l.id, (x) => ({
      ...x, status: 'active', review: { state: 'approved', decided_at: now(), decided_by: 'ai', via: 'photo_search' }, collections: [dp], collection_group: sec, category: D[dp].category, ae_auto: true, auto_added_at: now(),
      ...(list(d.keywords).length ? { keywords: list(d.keywords).slice(0, 12) } : {}),
      sourcing: { ...x.sourcing, dept: dp, group: sec, ai: 'ok', quality: Number(d.quality) || null, reason: String(d.reason || '').slice(0, 200) }
    }));
    if (db.listings.get(l.id).status !== 'active') return { state: 'pending_review', message: 'This product is being checked by Kinan' };
    landed.repriceKinan({ ids: [l.id] });
    // 4. the delivery answer becomes this option's eligibility record for the shopper's country
    try {
      const E = require('./eligibility'); const kept = db.listings.get(l.id);
      const life = E.config().ttl_days;
      for (const s of kept.skus) {
        E.writeRecord(l.id, country, s.mp_sku_id, 'ae_direct', { state: 'eligible', reason: 'verified', supplier: 'aliexpress', origin: q.quote.from || null, method: q.quote.method || null, min_days: Number(q.quote.min) || Number(q.quote.days), max_days: Number(q.quote.days), fee: q.quote.fee ?? null, currency: String(config.currency || 'usd').toUpperCase(), verified_at: now(), expires_at: now() + life.eligible * 86400e3, attempts: 0, next_retry_at: now() + (life.eligible - 1) * 86400e3, last_error: null });
      }
    } catch (e) { console.warn('[visual] eligibility', e.message); }
    require('../ai/translate').translateListing(l.id).catch(() => {});
    quoteCache.delete(`${id}|${country}`);
    console.log(`[visual] ${l.id} added from a photo search (approved by AI)`);
    return { state: 'active', listing_id: l.id, item: cartItem(l.id, country, optionId, chosen) };
  } finally { adopting = false; }
}

/** For the admin dashboard: what the AliExpress account can do for camera search. */
function capability() {
  const aes = require('../suppliers/aliexpress');
  return {
    connected: aes.apiReady(), words_search: 'aliexpress.ds.text.search', image_search: { methods: IMAGE_METHODS(), max_image_kb: IMAGE_MAX_BYTES / 1024, ...imageState, enabled: process.env.AE_IMAGE_SEARCH !== '0' },
    product_details: 'aliexpress.ds.product.get', shipping: 'aliexpress.ds.freight.query'
  };
}

module.exports = { find, localMatches, quotes, preview, adopt, capability, seal, open, brandClean, productImage, _reset() { quoteCache.clear(); adoptions.clear(); adopting = false; Object.assign(imageState, { status: 'untested', method: null, checked_at: null, off_until: 0, reason: null }); } };
