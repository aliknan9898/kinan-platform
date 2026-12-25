// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const db = require('../../db');
const { config } = require('../../config');
const { call } = require('../../taobao/client');
const { tokenFor } = require('../../taobao/sellerAuth');
const { itemIdFromInput, productRef } = require('../../taobao/link');
const API = require('../../taobao/apis');
const { httpError } = require('../../auth');
const aliexpress = require('../suppliers/aliexpress');

const LINK_ERRORS = {
  NO_URL: 'No link or product ID found.', BAD_URL: 'Invalid link.',
  NOT_TAOBAO: 'The link is not from Taobao or Tmall.', NO_ITEM_ID: 'No product ID found in the link.',
  GOOFISH: 'Goofish items are not supported.', TAOTE: 'Taote items are not supported.',
  SHORT_LINK_UNRESOLVED: 'Could not resolve the short link. Use the full product link.'
};
const API_ERRORS = [
  [/未查到淘宝商品/, 'The product was deleted or delisted.'],
  [/不能通过分销方式售卖/, 'This Taobao merchant does not allow distribution sales.'],
  [/淘特/, 'Taote items are not supported.'],
  [/不是供销平台签约商品/, 'The product is not part of the Distribution Platform catalog.']
];

const pick = (o, ...k) => { for (const x of k) if (o && o[x] !== undefined && o[x] !== null) return o[x]; return undefined; };
const arr = (v) => Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { const j = JSON.parse(v); return Array.isArray(j) ? j : v.split(','); } catch { return v.split(','); } })().filter(Boolean) : [];
const money = (n) => Math.round(Number(n) * 100) / 100;
/** Distribution Platform prices are integers in fen (18800 = ¥188.00); decimal strings are already yuan. */
const toYuan = (v) => (/^\d+$/.test(String(v).trim()) ? money(Number(v) / 100) : money(v));
/** [{prop_name:"color", value_name:"blue"}, …] → "color: blue / size: 1" */
function propsLabel(p) {
  if (!p) return '';
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch { return p; } }
  if (Array.isArray(p)) return p.map((x) => (x && typeof x === 'object' ? [x.prop_name || x.name, x.value_name || x.value].filter(Boolean).join(': ') : String(x))).join(' / ');
  if (typeof p === 'object') return Object.entries(p).map(([k, v]) => `${k}: ${v}`).join(' / ');
  return String(p);
}

/** WITHOUT_MATERIAL = full Taobao pool: no pictures/description by compliance rules. */
function normalizeProduct(r, taobaoItemId) {
  const d = r.data || r.result || r;
  const itemType = pick(d, 'item_type', 'itemType') || 'HAVE_MATERIAL';
  const withMaterial = itemType !== 'WITHOUT_MATERIAL';
  return {
    taobao_item_id: String(taobaoItemId),
    mi_id: real(pick(d, 'mi_id')) || null, // TaoWorld product ID, valid for 90 days
    mp_id: String(pick(d, 'mp_id', 'mpId', 'item_id', 'itemId') ?? ''),
    title: pick(d, 'title', 'item_title', 'name') || '',
    item_type: itemType,
    with_material: withMaterial,
    images: withMaterial ? arr(pick(d, 'pic_urls', 'picUrls', 'images')) : [],
    description: withMaterial ? (pick(d, 'description', 'desc') || '') : '',
    begin_amount: withMaterial ? Number(pick(d, 'begin_amount') ?? 1) : 1,
    source_shop: pick(d, 'shop_name', 'seller_nick'),
    skus: arr(pick(d, 'sku_list', 'skuList', 'skus')).map((s) => ({
      // /product/get returns "mp_skuId" (see the HTTP request sample on open.taobao.global)
      mp_sku_id: String(pick(s, 'mp_skuId', 'mp_sku_id', 'mpSkuId', 'sku_id', 'skuId') ?? ''),
      props: propsLabel(pick(s, 'properties', 'props', 'properties_name')),
      cost_cny: toYuan(pick(s, 'promotion_price', 'price', 'sale_price') ?? pick(d, 'promotion_price', 'price') ?? 0),
      image: withMaterial ? pick(s, 'pic_url') : undefined, // never keep Taobao photos for WITHOUT_MATERIAL
      stock: Number(pick(s, 'quantity', 'stock', 'inventory') ?? 0) // >200 shown as 200
    })).filter((s) => s.mp_sku_id)
  };
}

/** Taobao's samples write missing values as "null" or "-". */
const real = (v) => (v === undefined || v === null || ['', 'null', '-'].includes(String(v)) ? '' : String(v));

const NOT_SOLD = 'This product cannot be bought through the Distribution Platform.';
/**
 * ref: { item_url } | { mi_id } | { tao_password }. Without one, a link is built from the ID; Taobao may refuse it.
 * Options that the platform cannot sell have no mpSkuId and are left out: an order for them would fail.
 */
async function fetchProduct(sellerId, taobaoItemId, ref) {
  const accessToken = await tokenFor(sellerId);
  try {
    const named = ref || { item_url: `https://item.taobao.com/item.htm?id=${taobaoItemId}` };
    const r = await call(API.ITEM_GET, { item_resource: 'taobao', ...named }, { accessToken });
    const d = r.data;
    if (real(r.biz_error_code) || !d) throw new Error(real(r.biz_error_msg) || real(r.biz_error_code) || 'Taobao returned no product');

    const miId = real(d.mi_id) || named.mi_id;
    const c = await call(API.BATCH_CHECK, { param: [miId ? { miId } : named.item_url ? { itemUrl: named.item_url } : { taoPassword: named.tao_password }] }, { accessToken });
    const mp = arr(c.data?.mpProducts)[0];
    if (!mp) { const why = arr(c.data?.noMpReasonList)[0]?.reason; throw Object.assign(new Error(why || NOT_SOLD), why ? {} : { status: 422 }); }
    const mpSku = new Map(arr(mp.skuDTOList).map((x) => [String(x.skuId), String(x.mpSkuId)]));
    const skus = arr(d.sku_list).filter((x) => mpSku.has(String(x.sku_id))).map((x) => ({ ...x, mp_sku_id: mpSku.get(String(x.sku_id)) }));
    if (!skus.length) throw httpError(422, NOT_SOLD);

    const prod = normalizeProduct({ data: { ...d, description: real(d.description), mp_id: mp.mpId, sku_list: skus } }, taobaoItemId);
    // What the next price and stock check will use. A Tao password can expire, so mi_id is preferred to it.
    prod.taobao_ref = ref?.item_url ? { item_url: ref.item_url } : prod.mi_id ? { mi_id: prod.mi_id } : ref || null;
    return prod;
  } catch (e) {
    const msg = `${e.message} ${JSON.stringify(e.raw || {})}`;
    for (const [re, ar] of API_ERRORS) if (re.test(msg)) throw httpError(422, ar);
    throw e;
  }
}

function defaultPrice(costCny, markupPct) {
  return money((costCny / config.cnyRate) * (1 + markupPct / 100));
}

/** Seller pastes a link → preview (not saved). */
async function preview(seller, link) {
  const p = await itemIdFromInput(link);
  if (!p.ok) throw httpError(400, LINK_ERRORS[p.reason] || 'Unsupported link');
  const prod = await fetchProduct(seller.id, p.itemId, productRef(link));
  const markup = Number(seller.default_markup_pct ?? 30);
  prod.skus = prod.skus.map((s) => ({ ...s, suggested_price: defaultPrice(s.cost_cny, markup) }));
  return prod;
}

/**
 * Seller publishes a listing with their own sale prices.
 * own_images: optional HTTPS URLs of photos the SELLER owns (required to show images for WITHOUT_MATERIAL items).
 */
async function publish(seller, { link, prices = {}, title, description, own_images = [], images_rights_confirmed = false, category, keywords }) {
  if (seller.status !== 'active') throw httpError(403, 'Seller account is awaiting admin approval');
  const p = await itemIdFromInput(link);
  if (!p.ok) throw httpError(400, LINK_ERRORS[p.reason] || 'Unsupported link');
  const prod = await fetchProduct(seller.id, p.itemId, productRef(link));

  const ownImgs = arr(own_images).map(String).filter((u) => /^https:\/\//.test(u)).slice(0, 10);
  if (ownImgs.length && !images_rights_confirmed) throw httpError(400, 'Confirm that you own the rights to the uploaded photos');

  const skus = prod.skus.map((s) => {
    const price = prices[s.mp_sku_id] !== undefined ? money(prices[s.mp_sku_id]) : defaultPrice(s.cost_cny, Number(seller.default_markup_pct ?? 30));
    if (!(price > 0)) throw httpError(400, `Invalid price for variant ${s.props || s.mp_sku_id}`);
    return { ...s, price };
  });

  const existing = db.listings.find((l) => l.seller_id === seller.id && l.taobao_item_id === prod.taobao_item_id);
  const newTitle = String(title || prod.title || `#${prod.taobao_item_id}`).slice(0, 200);
  // Admin approval: a NEW listing, or a change to what buyers see (title / photos), goes back to review.
  // Price changes on an approved listing do not need re-approval.
  // Seller's own description (plain text) replaces Taobao's; never keep Taobao text for WITHOUT_MATERIAL items
  const newDesc = description !== undefined && description !== null && String(description).trim()
    ? String(description).replace(/<[^>]*>/g, '').slice(0, 5000) : (existing?.custom_description ? existing.description : prod.description);
  const customDesc = Boolean(description !== undefined && description !== null && String(description).trim()) || Boolean(existing?.custom_description && (description === undefined || description === null));
  const keepApproval = existing && existing.review?.state === 'approved'
    && existing.title === newTitle && JSON.stringify(existing.own_images || []) === JSON.stringify(ownImgs)
    && (existing.description || '') === (newDesc || '');
  const doc = {
    category: require('../shipping/shipping').cleanCategory(category ?? existing?.category),
    seller_id: seller.id,
    taobao_item_id: prod.taobao_item_id, mp_id: prod.mp_id, item_type: prod.item_type, taobao_ref: prod.taobao_ref || existing?.taobao_ref || null,
    title: newTitle,
    // Never copy Taobao material for WITHOUT_MATERIAL items; only seller-owned images then
    images: prod.with_material ? prod.images : [],
    own_images: ownImgs,
    description: newDesc,
    custom_description: customDesc,
    keywords: keywords !== undefined ? require('../ai/ai').cleanKeywords(keywords) : existing?.keywords || [],
    begin_amount: prod.begin_amount,
    currency: config.currency,
    skus, last_synced_at: Date.now(),
    ...(keepApproval
      ? { status: existing.status === 'unavailable' ? 'active' : existing.status }
      : { status: 'pending_review', review: { state: 'pending', submitted_at: Date.now() } })
  };
  return existing ? db.listings.update(existing.id, doc) : db.listings.insert(doc);
}

/**
 * Manual listing (PDF Phase 1): the seller types the product in by hand — no Taobao API needed.
 * Kinan's team buys it on Taobao by hand from `source_link` when an order comes in.
 * images: data URLs (JPEG/PNG/WebP) the seller uploads, resized in the browser.
 */
const IMG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
function publishManual(seller, b = {}, listingId = null) {
  if (seller.status !== 'active') throw httpError(403, 'Seller account is awaiting admin approval');
  const existing = listingId ? db.listings.get(listingId) : null;
  if (listingId && (!existing || existing.seller_id !== seller.id || !['manual', 'aliexpress'].includes(existing.source))) throw httpError(404, 'Product not found');
  // Where the item comes from decides how it ships: Taobao → our China warehouse, AliExpress → straight to the customer
  const fromAE = b.source === 'aliexpress' || (b.source === undefined && existing?.source === 'aliexpress') || (b.source === undefined && aliexpress.isAliExpressLink(b.source_link));
  const title = String(b.title || '').trim().slice(0, 200);
  if (title.length < 3) throw httpError(400, 'Enter a product title');
  const description = String(b.description || '').replace(/<[^>]*>/g, '').trim().slice(0, 5000);
  const sourceLink = String(b.source_link || '').trim().slice(0, 500);
  const images = (Array.isArray(b.images) ? b.images : []).map(String);
  if (!images.length) throw httpError(400, 'Add at least one photo');
  if (images.length > 6) throw httpError(400, 'Up to 6 photos');
  for (const im of images) {
    if ((existing?.images || []).includes(im)) continue; // imported AliExpress photo kept as is
    if (!IMG_RE.test(im) && !/^https:\/\/[^\s"'<>]{8,500}$/.test(im)) throw httpError(400, 'Photos must be JPEG, PNG or WebP');
    if (im.length > 400 * 1024) throw httpError(400, 'A photo is too large — use a smaller image');
  }
  const variants = arr(b.variants).slice(0, 30);
  if (!variants.length) throw httpError(400, 'Add at least one option with a price');
  const old = new Map((existing?.skus || []).map((s) => [s.props, s]));
  const skus = variants.map((v, i) => {
    const props = String(v.name || '').trim().slice(0, 80);
    const price = money(v.price);
    const stock = Math.max(0, Math.min(99999, Math.floor(Number(v.stock ?? 99))));
    const cost = v.cost_cny === '' || v.cost_cny === null || v.cost_cny === undefined ? null : money(v.cost_cny);
    if (!(price > 0)) throw httpError(400, `Enter a price for ${props || `option ${i + 1}`}`);
    if (cost !== null && !(cost >= 0)) throw httpError(400, 'Invalid Taobao cost');
    if (variants.length > 1 && !props) throw httpError(400, 'Give every option a name (e.g. size or colour)');
    const prev = old.get(props) || {};
    return fromAE
      ? { ...prev, mp_sku_id: prev.mp_sku_id || `M${Date.now().toString(36)}${i}`, props, price, stock, cost_cny: null, cost_sale: cost === null ? (prev.cost_sale ?? null) : cost }
      : { mp_sku_id: prev.mp_sku_id || `M${Date.now().toString(36)}${i}`, props, price, stock, cost_cny: cost };
  });
  const dimensions = {};
  const axes = ['length_cm', 'width_cm', 'height_cm'];
  if (axes.some(k => Object.hasOwn(b, k))) {
    for (const k of axes) {
      const value = b[k];
      dimensions[k] = value == null || value === '' ? null : Number(value);
      if (dimensions[k] !== null && (!['number', 'string'].includes(typeof value) ||
          !(dimensions[k] > 0 && dimensions[k] <= 1000))) throw httpError(400, 'Invalid parcel dimensions');
    }
    const supplied = axes.filter(k => dimensions[k] !== null);
    if (supplied.length && supplied.length !== axes.length) throw httpError(400, 'Enter all three parcel dimensions');
  }
  const weight = b.weight_kg === '' || b.weight_kg === undefined || b.weight_kg === null ? null : Number(b.weight_kg);
  if (weight !== null && !(weight > 0 && weight < 100)) throw httpError(400, 'Invalid weight');
  const keepApproval = existing && existing.review?.state === 'approved' && existing.title === title
    && (existing.description || '') === description && (b.title_ar === undefined || String(b.title_ar || '').trim() === (existing.ar_manual ? existing.title_ar : '')) && (b.description_ar === undefined || String(b.description_ar || '').trim() === (existing.ar_manual ? existing.description_ar || '' : '')) && JSON.stringify([...(existing.images || []), ...(existing.own_images || [])].sort()) === JSON.stringify([...images].sort());
  const doc = {
    category: require('../shipping/shipping').cleanCategory(b.category ?? existing?.category),
    seller_id: seller.id, source: fromAE ? 'aliexpress' : 'manual', fulfillment: fromAE ? 'direct' : 'warehouse', source_link: sourceLink,
    ae_product_id: fromAE ? (aliexpress.productIdFromLink(sourceLink) || existing?.ae_product_id || null) : null,
    taobao_item_id: null, mp_id: null, item_type: fromAE ? 'ALIEXPRESS' : 'MANUAL',
    title, description, custom_description: true, keywords: b.keywords !== undefined ? require('../ai/ai').cleanKeywords(b.keywords) : existing?.keywords || [], images: existing?.source === 'aliexpress' && fromAE ? (existing.images || []).filter((u) => images.includes(u)) : [], own_images: images.filter((u) => !(existing?.images || []).includes(u)), weight_kg: weight, ...dimensions,
    begin_amount: 1, currency: config.currency, skus, last_synced_at: Date.now(),
    ...(keepApproval ? { status: existing.status } : { status: 'pending_review', review: { state: 'pending', submitted_at: Date.now() } }),
    ...require('../ai/translate').manualPatch(b, existing)
  };
  return existing ? db.listings.update(existing.id, doc) : db.listings.insert(doc);
}

/** Re-sync cost & stock from Taobao (procurement mode gets no product messages → poll). */
/**
 * After a price sync: find options now selling below cost. Kinan-bought items (AliExpress) are paused
 * so Kinan never loses money on them; Taobao-API items (paid by the seller) are flagged for the seller.
 */
function checkMargins(l) {
  if (!l) return l;
  const landed = require('../money/landed');
  // Kinan's own supplier products follow the supplier's price: always the 20%-net price (see landed.js)
  if (l.fulfillment === 'direct' && l.seller_id === require('../orders/buyforme').systemSeller().id && !l.from_kinan) { landed.repriceKinan({ ids: [l.id] }); l = db.listings.get(l.id); }
  // what one unit really costs: supplier price + AliExpress shipping + card fees for supplier-shipped products
  const costOf = (s) => (l.fulfillment === 'direct' && Number(s.cost_sale) > 0 ? (landed.unitCost(l, s) + 0.35) / 0.96 : s.cost_sale !== undefined && s.cost_sale !== null ? s.cost_sale : s.cost_cny ? s.cost_cny / config.cnyRate : null);
  const losing = l.skus.filter((s) => {
    const cost = costOf(s);
    return cost !== null && s.stock > 0 && s.price < cost;
  }).map((s) => ({ mp_sku_id: s.mp_sku_id, props: s.props, price: s.price, cost: Math.round(costOf(s) * 100) / 100 }));
  const before = l.price_alert?.skus?.length || 0;
  if (!losing.length) return before ? db.listings.update(l.id, { price_alert: null }) : l;
  const pause = ['aliexpress', 'cj', 'banggood'].includes(l.source) && l.status === 'active';
  const out = db.listings.update(l.id, { price_alert: { at: Date.now(), skus: losing, paused: pause || Boolean(l.price_alert?.paused) }, ...(pause ? { status: 'paused' } : {}) });
  if (!before) require('../../notify').priceAlert(out, losing, pause);
  return out;
}

async function resync(listingId) {
  const l = db.listings.get(listingId);
  if (!l) throw httpError(404, 'Product not found');
  if (l.source === 'manual') return l; // typed in by hand: nothing to fetch from Taobao
  if (l.source === 'aliexpress') return checkMargins(await aliexpress.resync(l));
  if (l.source === 'cj') return checkMargins(await require('../suppliers/cj').resync(l));
  if (l.source === 'banggood') return checkMargins(await require('../suppliers/banggood').resync(l));
  try {
    const prod = await fetchProduct(l.seller_id, l.taobao_item_id, l.taobao_ref);
    const bySku = new Map(prod.skus.map((s) => [s.mp_sku_id, s]));
    const skus = l.skus.map((s) => {
      const fresh = bySku.get(s.mp_sku_id);
      return fresh ? { ...s, cost_cny: fresh.cost_cny, stock: fresh.stock } : { ...s, stock: 0 };
    });
    return checkMargins(db.listings.update(l.id, { skus, taobao_ref: prod.taobao_ref || l.taobao_ref || null, last_synced_at: Date.now(), sync_error: null, status: l.status === 'unavailable' && l.review?.state === 'approved' ? 'active' : l.status }));
  } catch (e) {
    const unavailable = e.status === 422 && Boolean(l.taobao_ref); // a refused hand-built link does not mean the product is gone
    return db.listings.update(l.id, { sync_error: e.message, status: unavailable ? 'unavailable' : l.status, last_synced_at: Date.now() });
  }
}

let resyncing = false; // with a large catalogue one pass can take longer than the hour between two
async function resyncStale(maxAgeMs = 6 * 3600e3) {
  if (resyncing) return;
  resyncing = true;
  try { await resyncDue(maxAgeMs); } finally { resyncing = false; }
}
async function resyncDue(maxAgeMs) {
  const due = db.listings.peek((x) => !['manual', 'cj', 'banggood'].includes(x.source) && ['active', 'pending_review'].includes(x.status) && Date.now() - Math.max(x.last_synced_at || 0, x.sync_tried_at || 0) > maxAgeMs).map((x) => x.id);
  for (const id of due) {
    await resync(id);
  }
}

// Uploaded photos are stored as data URLs; buyers get short cacheable links instead (see /img routes).
const crypto = require('crypto');
const ver = (str) => crypto.createHash('sha1').update(str).digest('hex').slice(0, 8);
function photoUrl(l, i, u) { return /^data:/.test(u) ? `/img/l/${l.id}/${i}?v=${ver(u)}` : u; }
/** The shop's own logo; the Kinan store shows the KINAN logo until it uploads one. */
function logoUrl(seller) { return seller?.logo ? (/^data:/.test(seller.logo) ? `/img/s/${seller.id}?v=${ver(seller.logo)}` : seller.logo) : seller?.official ? '/assets/logo-main.png' : null; }
/** The product page gallery: the product photos, then each option's own photo (so choosing a colour can show it). */
function galleryOf(l) { const g = visibleImages(l); for (const s of l.skus || []) if (s.image && !g.includes(s.image) && g.length < 24) g.push(s.image); return g; }
function visibleImages(l) { const own = l.own_images || []; return [...own.map((u, i) => photoUrl(l, i, u)), ...(l.images || [])]; }
/** Decode a stored photo for the /img routes. */
function imageData(kind, id, n) {
  let u = null;
  // Not for unreviewed or rejected uploads
  if (kind === 'l') { const l = db.listings.get(id); if (l && ['active', 'paused', 'unavailable', 'private'].includes(l.status)) u = (l.own_images || [])[Number(n) || 0]; }
  if (kind === 's') u = db.sellers.get(id)?.logo;
  if (kind === 'c') { const seller = db.sellers.get(id); if (seller?.status === 'active' && !seller.system) u = seller.cover; }
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(u || '');
  return m ? { type: m[1], body: Buffer.from(m[2], 'base64') } : null;
}

/** Buyer catalog: only active listings of active sellers. Cost is never exposed to buyers. */
let browseIndex;
const newest = (l) => l.review?.decided_at || l.created_at;

function publicListings() {
  const version = `${db.version('listings')}|${db.version('sellers')}`;
  if (browseIndex?.version === version) return browseIndex;
  const sellers = new Map(db.sellers.peek((s) => s.status === 'active').map((s) => [s.id, s]));
  const { hideOriginal } = require('./kinanCatalog');
  const listings = db.listings.peek((l) => l.status === 'active' && sellers.has(l.seller_id) && !hideOriginal(l));
  browseIndex = { version, sellers, listings, newestFirst: [...listings].sort((a, b) => newest(b) - newest(a)) };
  return browseIndex;
}

function availableView(country) {
  if (!country) return (listing) => listing;
  const market = require('./eligibility').marketView(country);
  if (market) return market;
  const cj = require('../suppliers/cj');
  return (listing) => cj.noDelivery(listing, country) ? null : listing;
}

/** Rank lightweight eligible listings before building public product views. */
function rankedProducts(country, score, limit) {
  const { listings, sellers } = publicListings();
  const project = availableView(country);
  const matches = [];
  for (const listing of listings) {
    const points = score(listing);
    if (!points) continue;
    const visible = project(listing);
    if (visible) matches.push({ listing: visible, points });
  }
  return matches.sort((a, b) => b.points - a.points || newest(b.listing) - newest(a.listing))
    .slice(0, limit).map(({ listing }) => toBuyerView(listing, sellers.get(listing.seller_id), country));
}

/** Category counts use the same visibility rules as browse, without building product or shipping views. */
function categoryCounts(country) {
  const project = availableView(country);
  const counts = Object.create(null);
  for (const listing of publicListings().listings) {
    if (!project(listing)) continue;
    const category = listing.category || 'other';
    counts[category] = (counts[category] || 0) + 1;
  }
  return counts;
}

function browse({ q = '', seller_id, category, collection, group, sort = 'new', min_price, max_price, limit = 40, offset = 0, country, view, ids } = {}) {
  const source = publicListings();
  const activeSellers = source.sellers;
  const priceQuery = min_price || max_price || sort === 'price_asc' || sort === 'price_desc';
  const needle = String(q).toLowerCase().trim();
  const lo = Number(min_price) || 0; const hi = Number(max_price) || Infinity;
  const ccx = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  const project = availableView(ccx);
  const only = ids ? new Set(ids) : null; // many(): just these products, same visibility rules
  const listings = (priceQuery ? source.listings : source.newestFirst).filter((l) => (!only || only.has(l.id)) && (!seller_id || l.seller_id === seller_id)
    && (!category || (l.category || 'other') === category)
    && (!collection || (l.collections || []).includes(collection)) && (!group || l.collection_group === group || l.sourcing?.group === group)
    && (!needle || l.title.toLowerCase().includes(needle) || (l.title_ar || '').includes(needle) || (l.keywords || []).some((k) => k.includes(needle) || needle.includes(k)) || (activeSellers.get(l.seller_id).shop_name || '').toLowerCase().includes(needle)))
    .map(project).filter(Boolean);
  const start = Number(offset) || 0;
  const count = limit === 100000 ? listings.length : Math.min(Number(limit) || 40, 100);
  // Most storefront requests sort by recency without a price filter. Sort lightweight
  // listing records first, then construct expensive buyer views for the requested page only.
  // Price sorts and filters compute prices first and build full views only for the page.
  let page; let total;
  // EU and UK customers: products that ship from inside their customs area first (cheaper — no import duty or EU
  // handling fee — and faster), newest first within each group
  if (!priceQuery && !only && ccx && (ccx === 'GB' || require('../money/landed').isEU(ccx)) && (sort === 'new' || !sort)) {
    const near = []; const far = [];
    for (const l of listings) (shipsLocal(l, ccx) ? near : far).push(l);
    listings.length = 0; listings.push(...near, ...far);
  }
  if (!priceQuery) {
    total = listings.length;
    page = listings.slice(start, start + count).map((l) => toBuyerView(l, activeSellers.get(l.seller_id), ccx));
  } else {
    const { visibleSkus } = require('../shipping/shipsFrom');
    const priceOf = (listing, sku) => buyerPrice(listing, sku, ccx).price;
    const items = listings.map((listing) => ({
      listing,
      listed_at: newest(listing),
      min_price: Math.min(...visibleSkus(listing).map((sku) => priceOf(listing, sku)))
    }))
      .filter((p) => p.min_price >= lo && p.min_price <= hi);
    const order = { price_asc: (a, b) => a.min_price - b.min_price, price_desc: (a, b) => b.min_price - a.min_price, new: (a, b) => b.listed_at - a.listed_at }[sort] || ((a, b) => b.listed_at - a.listed_at);
    items.sort(order);
    total = items.length;
    page = items.slice(start, start + (limit === 100000 ? items.length : count))
      .map(({ listing, min_price }) => ({
        ...toBuyerView(listing, activeSellers.get(listing.seller_id), ccx),
        min_price
      }));
  }
  // With the customer's country: the price of one piece delivered to them (shipping included)
  const cc = ccx;
  if (cc) {
    const shipping = require('../shipping/shipping'); const cj = require('../suppliers/cj');
    for (const p of page) {
      const cheapest = p.skus.find((s) => s.price === p.min_price);
      if (cheapest?.landed_price) { p.ship_fee = 0; p.delivered_price = p.min_price; continue; }
      const l = db.listings.get(p.id); let fee = null;
      try {
        if (l.source === 'cj') fee = cj.cachedFee(l, cc);
        else if (l.source === 'banggood') fee = require('../suppliers/banggood').cachedFee(l, cc);
        else { const cheapest = [...l.skus].sort((a, b) => a.price - b.price)[0]; fee = shipping.quote([{ listing_id: l.id, mp_sku_id: cheapest?.mp_sku_id, qty: 1 }], cc).fee; }
      } catch { fee = null; }
      if (fee !== null && fee !== undefined) {
        p.ship_fee = Math.round(fee * 100) / 100;
        p.delivered_price = Math.round((p.min_price + fee) * 100) / 100;
        if (p.deal) {
          p.was_min_price = Math.round((p.was_min_price + fee) * 100) / 100;
          setDisplayDeal(p, p.deal, p.was_min_price, p.delivered_price);
        }
      }
      else if (['cj', 'banggood'].includes(l.source)) p.ship_pending = true;
    }
    if (limit !== 100000) withEta(page, cc); // many() adds it to the few products it returns
  }
  return { total, items: view === 'card' ? page.map(cardView) : page };
}

/**
 * Delivery time on product cards ("Delivery 5–9 days"): the same estimate as the product page (delivery()), in days
 * after dispatch, for the shopper's country. `eta: [min, max]`; `eta_known` when it was measured, not a default.
 */
function withEta(items, cc) {
  if (!cc) return items;
  for (const p of items) {
    try {
      const d = delivery(p.id, cc);
      if (d.min_days > 0 && d.max_days > 0) { p.eta = [d.min_days, d.max_days]; if (d.known) p.eta_known = true; }
    } catch { /* no estimate: the card shows none */ }
  }
  return items;
}

/** Only what a product card in a grid shows (view=card): a fraction of the full product, so lists load fast. */
const CARD_FIELDS = ['id', 'title', 'title_ar', 'currency', 'shop', 'listed_at', 'category', 'min_price', 'delivered_price', 'ship_fee', 'ship_pending', 'ship_extra', 'ships_from', 'rating', 'reviews', 'deal', 'was_min_price', 'no_delivery', 'eta', 'eta_known'];
function cardView(p) {
  const out = {}; for (const k of CARD_FIELDS) if (p[k] !== undefined) out[k] = p[k];
  out.images = (p.images || []).slice(0, 1);
  return out;
}

/**
 * Options grouped like big marketplaces: "Color" → [Red, Blue], "Size" → [S, M, L].
 * Works for every source: CJ (stored names), Taobao ("Color: Red / Size: M"), AliExpress and manual ("Red / M").
 * Returns null when the options cannot be split the same way for every variant (then the shop shows a simple list).
 */
function optionGroups(skus) {
  const parts = skus.map((s) => {
    if (Array.isArray(s.opts) && s.opts.length) return s.opts.map((o) => ({ name: String(o.name || '').trim(), value: String(o.value || '').trim() }));
    let raw = s.props;
    if (raw && typeof raw === 'string' && /^[[{]/.test(raw.trim())) { try { raw = propsLabel(raw); } catch { /* keep */ } }
    const txt = String(raw || '').trim();
    if (!txt) return [];
    return txt.split(/\s*[\/;|]\s*/).filter(Boolean).map((x) => { const m = x.match(/^([^:：]{1,30})[:：]\s*(.+)$/); return m ? { name: m[1].trim(), value: m[2].trim() } : { name: '', value: x.trim() }; });
  });
  const n = parts[0]?.length || 0;
  if (skus.length < 2 || !n || n > 4 || parts.some((p) => p.length !== n || p.some((x) => !x.value))) return null;
  const groups = [];
  for (let i = 0; i < n; i++) {
    const name = parts.find((p) => p[i].name)?.[i].name || (n === 1 ? 'Option' : ['Color', 'Size', 'Style', 'Type'][i]);
    const values = [];
    for (const [k, p] of parts.entries()) {
      if (!values.some((v) => v.value === p[i].value)) values.push({ value: p[i].value, ...(skus[k].image ? { image: skus[k].image } : {}) });
    }
    groups.push({ name, values });
  }
  // Only one group keeps pictures: the one whose values each have their own photo (usually the colour, wherever it is)
  const picsOf = (i, v) => new Set(skus.filter((x, k) => parts[k][i].value === v && x.image).map((x) => x.image));
  const picGroup = groups.findIndex((g, i) => g.values.every((v) => picsOf(i, v.value).size <= 1) && new Set(g.values.map((v) => [...picsOf(i, v.value)][0]).filter(Boolean)).size >= 2);
  const keep = picGroup >= 0 ? picGroup : (new Set(groups[0].values.map((v) => v.image)).size >= 2 ? 0 : -1);
  groups.forEach((g, i) => { if (i !== keep) g.values.forEach((v) => delete v.image); });
  if (keep >= 0) for (const v of groups[keep].values) v.image = skus.find((x, k) => parts[k][keep].value === v.value && x.image)?.image || v.image;
  return { groups, picks: parts.map((p) => p.map((x) => x.value)) };
}

/** Customers see Kinan's copy of supplier photos once it exists (services/catalog/media.js); unchanged while that is off. */
function toBuyerView(l, seller, country = null) {
  const v = toBuyerViewRaw(l, seller, country);
  const media = require('./media');
  if (!media.enabled()) return v;
  const h = media.hosted;
  return {
    ...v, images: (v.images || []).map(h), skus: (v.skus || []).map((s) => (s.image ? { ...s, image: h(s.image) } : s)),
    option_groups: v.option_groups ? v.option_groups.map((g) => ({ ...g, values: g.values.map((x) => (x.image ? { ...x, image: h(x.image) } : x)) })) : v.option_groups
  };
}
function productOnlyPrice(l, s, country) {
  const landed = require('../money/landed');
  if (country || !landed.isOwn(l) || !(Number(s.cost_sale) > 0) || !landed.aeShip(l, null)) return null;
  return landed.priceFor(l, s, null, { productOnly: true });
}
function buyerPrice(l, s, country, deal = null) {
  const itemPrice = productOnlyPrice(l, s, country);
  if (itemPrice !== null) {
    const deals = require('./deals');
    const base = deals.listOf(l, s);
    const dealPrice = deals.priceOf(l, s);
    const discount = base > 0 ? Math.max(0, base - dealPrice) : 0;
    const floor = require('../money/landed').minPrice(l, s, null, { productOnly: true });
    const price = Math.round(Math.max(floor, itemPrice - discount) * 100) / 100;
    return { price, ...(deal && itemPrice > price ? { was: itemPrice } : {}) };
  }
  const pricing = require('../shipping/routePricing');
  const selected = pricing.select(l, s, country);
  const priced = pricing.priceFor(l, selected, country);
  // approved delivered prices (shipping included) keep their verified figure; every other price is charm-priced
  if (priced) return { price: priced.price, landed_price: true };
  // Kinan's own supplier products: the all-inclusive price for this country (duty and tax included, landed.js), for the
  // warehouse copy that really ships to this customer (an EU warehouse for an EU address: no EU import duty) — the same
  // copy and price the cart and the order use
  const own = country && require('../money/landed').isOwn(l);
  const charm = require('../money/charm');
  const deals = require('./deals');
  const price = charm.shopPrice(l, selected, country, deals.priceOf(l, selected, country)).price;
  const was = deal ? charm.shopPrice(l, selected, country, deals.listOf(l, selected, country)).price : 0;
  const each2 = own ? multiBuy(l, selected, country, price) : null;
  return { price, ...(was > price ? { was } : {}), ...(own ? { taxes_included: true } : {}), ...(each2 ? { each2 } : {}) };
}

/**
 * Kinan's own products: import charges and fees are paid once per product line, whatever the quantity, so 2 or more
 * of the same item cost less each. The price each from 2 pieces (what the cart charges after its consolidation saving),
 * or null when it saves under 3%.
 */
function multiBuy(l, s, country, price) {
  if (!(Number(s.cost_sale) > 0) || !(Number(s.stock) >= 2) || !(price > 0)) return null;
  const landed = require('../money/landed');
  const cost = landed.unitCost(l, s, country); const origin = landed.originOf(l, s);
  const one = landed.parcelPrice([{ cost, qty: 1, line: l.id }], country, undefined, { origin }).price;
  const two = landed.parcelPrice([{ cost, qty: 2, line: l.id }], country, undefined, { origin }).price;
  const save = (2 * one - two) / 2;
  if (!(save > 0) || save / price < 0.03) return null;
  return Math.round((price - save) * 100) / 100;
}

/** Where a Kinan direct product ships from, against the customer's customs area: true = from inside it (no import duty). */
function shipsLocal(l, cc) {
  if (!l || l.fulfillment !== 'direct') return true; // sellers' own and warehouse products are not ranked by origin
  const SF = require('../shipping/shipsFrom'); const landed = require('../money/landed');
  const local = (o) => { o = String(o || '').toUpperCase(); return o === cc || (landed.isEU(cc) && landed.isEU(o)); };
  if (SF.applies(l)) return (l.skus || []).some((s) => s.stock > 0 && local(SF.originOfSku(s)));
  return local(landed.originOf(l));
}

function setDisplayDeal(view, deal, was, price) {
  const discount = was > price && price > 0 ? Math.floor((was - price) / was * 100 + 1e-8) : 0;
  if (deal && discount > 0) {
    view.deal = { ...deal, pct: discount };
    view.was_min_price = was;
  } else {
    delete view.deal;
    delete view.was_min_price;
  }
}

function toBuyerViewRaw(l, seller, country) {
  const deal = require('./deals').dealFor(l);
  const variants = require('../shipping/shipsFrom').visibleSkus(l);
  const prices = variants.map((sku) => buyerPrice(l, sku, country, deal));
  const cheapest = prices.reduce((best, entry) => entry.price < best.price ? entry : best, { price: Infinity });
  const view = {
    id: l.id, title: l.title, images: galleryOf(l), description: l.description, title_ar: l.title_ar || '', description_ar: l.description_ar || '',
    currency: l.currency, shop: seller ? { id: seller.id, name: seller.shop_name, logo: logoUrl(seller) } : null,
    listed_at: l.review?.decided_at || l.created_at, fulfillment: l.fulfillment || 'warehouse', ...(['cj', 'banggood'].includes(l.source) ? { ship_extra: true } : {}), category: l.category || 'other', ...((l.collections || []).length ? { collections: l.collections } : {}), ...(l.cj_from && l.cj_from !== 'CN' ? { ships_from: l.cj_from } : {}),
    // the real delivery time found when the product was checked (to the UK and to the EU): [fastest, slowest] days
    ...(() => { const so = l.sourcing || {}; if (so.delivery_by_country) return { ship_days_exact: true, ship_days: Object.fromEntries(Object.entries(so.delivery_by_country).map(([country, quote]) => [country, [quote.min || null, quote.days]])) }; const d = {}; if (so.gb_days) d.GB = [so.gb_min || null, so.gb_days]; if (so.eu_days) d.EU = [so.eu_min || null, so.eu_days]; return Object.keys(d).length ? { ship_days: d } : {}; })(),
    min_price: cheapest.price, ...require('../storefront/growth').ratingFor(l.id),
    // DDP badge on product cards: only when this country's price really includes duty and VAT (landed.js)
    ...(cheapest.taxes_included ? { taxes_included: true } : {}),
    ...(() => { const no = l.source === 'cj' ? require('../suppliers/cj').noDeliveryList(l) : []; return no.length ? { no_delivery: no } : {}; })(),
    // AliExpress "Ships From" is hidden: one option per colour/size, Kinan picks the warehouse for each address
    ...(() => { const og = optionGroups(variants); return {
      option_groups: og ? og.groups : null,
      skus: variants.map((s, i) => ({ mp_sku_id: require('./publicIds').skuPub(l.id, s.mp_sku_id), props: og ? og.picks[i].join(' / ') : s.props, ...(og ? { pick: og.picks[i] } : {}), ...(s.image ? { image: s.image } : {}), ...prices[i], in_stock: s.stock > 0, stock: Math.min(s.stock, 200) }))
    }; })()
  };
  setDisplayDeal(view, deal, cheapest.was, cheapest.price);
  return view;
}

function photoInspectionAvailable(listing) {
  if (listing.fulfillment === 'direct') return false;
  if (['taobao', '1688'].includes(String(listing.source || '').toLowerCase()) || listing.taobao_item_id) return true;
  try {
    const host = new URL(listing.source_link).hostname.toLowerCase();
    return ['taobao.com', '1688.com'].some((domain) => host === domain || host.endsWith('.' + domain));
  } catch { return false; }
}

function buyerListing(id, country = null) {
  const l = db.listings.get(id);
  const s = l && db.sellers.get(l.seller_id);
  if (!l || !['active', 'private'].includes(l.status) || !s || s.status !== 'active' || require('./kinanCatalog').hideOriginal(l)) throw httpError(404, 'Product not available');
  const extra = { photo_inspection_available: photoInspectionAvailable(l), return_policy: s.return_policy || null, safety: require('./gpsr').forListing(l) };
  const E = require('./eligibility');
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  if (!cc || !E.enforced(cc)) return { ...toBuyerView(l, s, cc), ...extra };
  // Enforced market: only the variants that can be delivered there. A direct link to a product that cannot be delivered
  // still opens, with the reason and no purchasable variant (the shop offers to change the country).
  const m = E.forMarket(l, cc);
  if (m) return { ...toBuyerView(m, s, cc), ...extra, availability: { country: cc, available: true } };
  const view = toBuyerView(l, s);
  return { ...view, ...extra, skus: [], option_groups: null, availability: { country: cc, available: false, reason: E.reasonFor(l, cc) || 'unavailable' } };
}

/** Admin moderation. Only approved listings can ever become visible to buyers. */
function approve(listingId, adminUser) {
  const l = db.listings.get(listingId);
  if (!l) throw httpError(404, 'Product not found');
  if (l.status !== 'pending_review' && l.review?.state !== 'rejected') throw httpError(409, 'Product is not awaiting review');
  const { gateEnabled, listingSource, SUPPLIERS } = require('../suppliers/smartImportPolicy');
  if (gateEnabled() && SUPPLIERS.includes(listingSource(l))) {
    throw httpError(409, 'Smart Import V2 publication is disabled');
  }
  const out = db.listings.update(l.id, { status: 'active', review: { ...l.review, state: 'approved', reason: null, decided_at: Date.now(), decided_by: adminUser.id } });
  require('../ai/translate').translateListing(out.id).catch((err) => console.warn('[translate]', err.message));
  require('../../notify').listingDecision(out, true);
  return out;
}

function reject(listingId, reason, adminUser) {
  const l = db.listings.get(listingId);
  if (!l) throw httpError(404, 'Product not found');
  const why = String(reason || '').trim().slice(0, 300);
  if (!why) throw httpError(400, 'Enter a rejection reason so the seller knows what to fix');
  const out = db.listings.update(l.id, { status: 'rejected', review: { ...l.review, state: 'rejected', reason: why, decided_at: Date.now(), decided_by: adminUser.id } });
  require('../../notify').listingDecision(out, false, why);
  return out;
}

/** Seller may pause/resume only listings the admin already approved. */
function sellerSetStatus(l, status) {
  if (!['active', 'paused'].includes(status)) throw httpError(400, 'Invalid status');
  if (l.review?.state !== 'approved') {
    throw httpError(409, l.review?.state === 'rejected' ? `Product was rejected: ${l.review.reason}` : 'Product is awaiting admin approval');
  }
  if (l.status === 'unavailable') throw httpError(409, 'The product is currently unavailable on Taobao');
  return status;
}

/** Live products in the order of `ids` (recently viewed). */
function many(ids, country = null) {
  const want = [...new Set(String(ids || '').split(',').map((x) => x.trim()).filter((x) => /^[\w-]{3,40}$/.test(x)))].slice(0, 30);
  if (!want.length) return { items: [] };
  // Only the wanted products are priced and shipped (was: the whole catalogue, seconds with thousands of products)
  const all = new Map(browse({ ids: want, limit: 100000, country: country || undefined }).items.map((p) => [p.id, p]));
  return { items: withEta(want.map((id) => all.get(id)).filter(Boolean), /^[A-Z]{2}$/.test(String(country || '')) ? country : null) };
}

/**
 * When a product would arrive, like big marketplaces show it ("Arrives Thu 20 – Mon 24 Nov"): working days to dispatch,
 * then the delivery time to the shopper's country. Dates are worked out in the shop's time zone (Malta).
 */
const DISPATCH_DAYS = () => Math.max(0, Number(process.env.DISPATCH_DAYS ?? 1));
/** Delivery days measured when a supplier-direct product was checked (to the UK, and to the EU for EU countries). */
const EU_MEMBERS = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']);
function measuredDays(l, cc) {
  const so = l.sourcing || {};
  const exact = so.delivery_by_country?.[cc];
  const [lo, hi, basis] = so.delivery_by_country ? [exact?.min, exact?.days, cc] : cc === 'GB' ? [so.gb_min, so.gb_days, 'GB'] : EU_MEMBERS.has(cc) ? [so.eu_min, so.eu_days, 'EU'] : [];
  const max = Number(hi); if (!(max > 0 && max < 99)) return null;
  const min = Number(lo) > 0 && Number(lo) <= max ? Number(lo) : max; // no measured fastest time: show the measured time only
  return { min, max, known: true, basis };
}

function delivery(id, country, now = Date.now()) {
  const l = db.listings.get(id);
  if (!l) throw httpError(404, 'Product not found');
  const cc = /^[A-Z]{2}$/.test(String(country || '')) ? country : null;
  if (!cc) return { country: null };
  let d;
  const E = require('./eligibility');
  if (E.enforced(cc) && ['cj', 'aliexpress'].includes(l.source)) {
    const ok = E.eligibleSkus(l, cc) || [];
    const recs = ok.map((s) => E.variantState(l, s, cc)).filter((r) => Number(r.max_days) > 0).sort((a, b) => a.max_days - b.max_days);
    if (!recs.length) return { country: cc, none: true, reason: E.reasonFor(l, cc) || 'unavailable' };
    d = { min: Number(recs[0].min_days) || recs[0].max_days, max: recs[0].max_days, known: true };
  } else if (l.source === 'cj') {
    const cj = require('../suppliers/cj');
    if (cj.noDelivery(l, cc)) return { country: cc, none: true };
    d = cj.deliveryDays(l, cc);
  } else if (l.fulfillment === 'direct' && measuredDays(l, cc)) d = measuredDays(l, cc);
  else if (l.fulfillment === 'direct') d = { min: 10, max: 20, known: false };
  else if (require('../shipping/shipping').blocked(cc)) return { country: cc, none: true, reason: 'unavailable' };
  else d = { min: 8, max: 18, known: false }; // via Kinan's warehouse in China
  // Skip Sundays for dispatch (warehouses do not ship then)
  let start = now; let left = DISPATCH_DAYS();
  while (left > 0) { start += 86400e3; if (new Date(start).getUTCDay() !== 0) left--; }
  const from = start + d.min * 86400e3; const to = start + d.max * 86400e3;
  const xmas = (() => { const y = new Date(now).getUTCFullYear(); const eve = Date.UTC(y, 11, 24, 23, 0); return now < eve ? eve : null; })();
  return {
    country: cc, min_days: d.min, max_days: d.max, from, to, known: Boolean(d.known), ...(d.basis ? { basis: d.basis } : {}),
    ...(xmas ? { christmas: { before: to <= xmas, order_by: xmas - (d.max + DISPATCH_DAYS() + 1) * 86400e3 } } : {})
  };
}
/** Products like this one: same section/collection first, then shared title words and keywords, same category. */
function similar(id, limit = 12, country = null) {
  const l = db.listings.get(id);
  const E = require('./eligibility');
  const cc = /^[A-Z]{2}$/.test(String(country || '')) && E.enforced(country) ? country : null;
  if (!l) return { items: [] };
  const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !['the', 'and', 'for', 'with', 'set', 'pcs', 'new'].includes(w)));
  const mine = words(`${l.title} ${(l.keywords || []).join(' ')}`);
  // Score the raw records of the visible catalogue (same rule as browse(): active product of an active shop), then build
  // buyer views only for the few shown. Building a view for every product made each product page wait ~150 ms.
  const { sellers: activeSellers, listings } = publicListings();
  const newest = (x) => x.review?.decided_at || x.created_at;
  const out = [];
  for (const raw of listings) {
    if (raw.id === id) continue;
    const o = cc ? E.forMarket(raw, cc) : raw;
    if (!o) continue;
    let sc = 0;
    if (l.collection_group && o.collection_group === l.collection_group && (o.collections || []).some((c) => (l.collections || []).includes(c))) sc += 4;
    else if ((o.collections || []).some((c) => (l.collections || []).includes(c))) sc += 1;
    if ((o.category || 'other') === (l.category || 'other')) sc += 1;
    for (const w of words(`${o.title} ${(o.keywords || []).join(' ')}`)) if (mine.has(w)) sc += 2;
    if (sc >= 3) out.push({ o, sc, at: newest(o) });
  }
  return { items: withEta(out.sort((a, b) => b.sc - a.sc || b.at - a.at).slice(0, limit).map((x) => toBuyerView(x.o, activeSellers.get(x.o.seller_id), country)), cc) };
}

module.exports = { __publicListings: publicListings, photoInspectionAvailable, delivery, many, similar, categoryCounts,
  rankedProducts, optionGroups, checkMargins, photoUrl, imageData, logoUrl, publishManual, toYuan, propsLabel, approve, reject, sellerSetStatus, preview, publish, resync, resyncStale, browse, buyerListing, normalizeProduct, defaultPrice };
