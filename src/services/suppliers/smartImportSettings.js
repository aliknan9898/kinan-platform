'use strict';
const db = require('../../db');
const { httpError } = require('../../auth');
const { SUPPLIERS, DEFAULTS, review, listingSource, gateEnabled } = require('./smartImportPolicy');

const { config } = require('../../config');
const { isMarket } = require('../../countries');
const { photoUrl } = require('../catalog/catalog');
const { rules } = require('../money/landed');
const { SYSTEM_SELLER } = require('../orders/buyforme');
const eligibility = require('../catalog/eligibility');

const thresholds = {
  minSales: { min: 0, max: 100000000, integer: true },
  maxShippingDays: { min: 1, max: 90, integer: true },
  minMargin: { min: 0, max: 1 }
};
const flags = ['externalAI', 'autoPublish'];
const statuses = ['active', 'pending_review', 'rejected', 'paused', 'unavailable', 'private', 'draft'];

function validateSource(source) {
  if (!SUPPLIERS.includes(source)) throw httpError(404, 'Unknown supplier');
  return source;
}

function validateBody(input, allowed) {
  if (!input || Object.getPrototypeOf(input) !== Object.prototype ||
      !Object.keys(input).length || Object.keys(input).some((field) => !allowed.includes(field))) {
    throw httpError(400, 'Invalid request fields');
  }
}

function get(source) {
  const saved = db.settings.get('smart_import_v2_' + validateSource(source))?.policy || {};
  const policy = { ...DEFAULTS };
  for (const [name, rule] of Object.entries(thresholds)) {
    if (validNumber(saved[name], rule)) policy[name] = saved[name];
  }
  return policy;
}

function validNumber(value, { min, max, integer }) {
  return Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isInteger(value));
}

async function save(source, input) {
  const policy = get(source);
  validateBody(input, [...Object.keys(thresholds), ...flags]);
  for (const [name, rule] of Object.entries(thresholds)) {
    if (!Object.hasOwn(input, name)) continue;
    if (!validNumber(input[name], rule)) throw httpError(400, 'Invalid ' + name);
    policy[name] = input[name];
  }
  for (const flag of flags) {
    if (!Object.hasOwn(input, flag)) continue;
    if (typeof input[flag] !== 'boolean') throw httpError(400, 'Invalid feature flag');
    if (input[flag]) throw httpError(403, 'Not enabled during staged integration');
  }
  const id = 'smart_import_v2_' + source;
  if (db.settings.get(id)) db.settings.update(id, { policy }); else db.settings.insert({ id, policy });
  await db.flush();
  return policy;
}

function evaluate(source, input) {
  const policy = get(source);
  validateBody(input, ['listingId']);
  if (typeof input.listingId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(input.listingId)) {
    throw httpError(400, 'Invalid listingId');
  }
  const listing = db.listings.get(input.listingId);
  if (!listing || listingSource(listing) !== source) throw httpError(404, 'Listing not found for supplier');
  // Shipping, margin, and review evidence require trusted per-SKU pipelines in later phases.
  return review({
    source, id: listing.id, title: listing.title, sales: listing.cj_listed,
    images: [...(listing.images || []), ...(listing.own_images || [])]
  }, policy);
}

const amount = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;

function productSummary(l, country, fees) {
  const skus = Array.isArray(l.skus) ? l.skus.filter((sku) => amount(sku?.price) > 0) : [];
  const available = skus.filter((sku) => sku.stock > 0);
  const sku = (available.length ? available : skus).reduce((best, item) => !best || item.price < best.price ? item : best, null);
  const own = Array.isArray(l.own_images) ? l.own_images[0] : null;
  const external = [Array.isArray(l.images) ? l.images[0] : null, sku?.image].find((url) => typeof url === 'string' && /^https:\/\//i.test(url));
  const image = typeof own === 'string' && /^data:image\//i.test(own) ? photoUrl(l, 0, own) : external || null;
  const stored = sku && ['cj', 'aliexpress'].includes(l.source) ? eligibility.variantState(l, sku, country) : null;
  const so = l.sourcing || {};
  const legacy = country === 'GB' ? { fee: so.gb_fee, days: so.gb_days, min: so.gb_min }
    : country === 'DE' ? { fee: so.eu_fee, days: so.eu_days, min: so.eu_min } : null;
  const cj = l.cj_ship?.[country];
  const quote = ['eligible', 'over_limit'].includes(stored?.state) ? { fee: stored.fee, days: stored.max_days, min: stored.min_days }
    : stored?.state === 'unavailable' || stored?.reason === 'expired' ? null
    : l.source === 'cj' ? (cj?.vid && cj.vid === sku?.cj_vid && !cj.none && !cj.estimated ? { fee: cj.fee, days: cj.max, min: cj.min } : null)
    : (so.delivery_by_country ? so.delivery_by_country[country] : legacy);
  const shipping = amount(quote?.fee);
  const days = amount(quote?.days);
  const cost = amount(sku?.cost_sale) ?? (amount(sku?.cost_cny) > 0 && config.cnyRate > 0 ? Math.round(sku.cost_cny / config.cnyRate * 100) / 100 : null);
  const price = sku?.price ?? null;
  // Direct shipping is included in AliExpress item pricing. CJ and Banggood charge it separately at checkout.
  const separateShipping = ['cj', 'banggood'].includes(l.source);
  const profit = l.seller_id === SYSTEM_SELLER && l.fulfillment === 'direct' && ['aliexpress', 'cj', 'banggood'].includes(l.source) &&
    price !== null && cost > 0 && shipping !== null
    ? Math.round(((price + (separateShipping ? shipping : 0)) * (1 - fees.card_fee_pct / 100) - cost - shipping - fees.card_fee_fixed) * 100) / 100 : null;
  return { id: l.id, title: l.title, titleAr: l.title_ar || null, status: l.status, image, price, cost, shipping, profit,
    delivery: days > 0 && days < 99 ? { min: amount(quote.min) > 0 && quote.min <= days ? quote.min : days, max: days } : null };
}

function products(source, query) {
  validateSource(source);
  for (const name of query.keys()) {
    if (!['page', 'status', 'q', 'country'].includes(name) || query.getAll(name).length !== 1) throw httpError(400, 'Invalid filter');
  }
  const page = query.get('page') ?? '1';
  const status = query.get('status') ?? '';
  const country = query.get('country') ?? 'GB';
  const q = (query.get('q') ?? '').trim().toLowerCase();
  if (!/^[1-9]\d{0,5}$/.test(page) || (status && !statuses.includes(status)) || q.length > 100 || !isMarket(country)) {
    throw httpError(400, 'Invalid filter');
  }
  const size = 25;
  const start = (Number(page) - 1) * size;
  const matches = db.listings.peek((l) => listingSource(l) === source && (!status || status === l.status) &&
    (!q || [l.id, l.title, l.title_ar].some((value) => String(value || '').toLowerCase().includes(q))));
  matches.sort((a, b) => b.created_at - a.created_at || a.id.localeCompare(b.id));
  const fees = rules();
  return {
    country, currency: config.currency,
    items: matches.slice(start, start + size).map((listing) => productSummary(listing, country, fees)),
    total: matches.length, page: Number(page), size
  };
}

function list() {
  const counts = new Map(SUPPLIERS.map((source) => [source, { total: 0, published: 0, pending: 0, rejected: 0 }]));
  for (const listing of db.listings.peek()) {
    const count = counts.get(listingSource(listing));
    if (!count) continue;
    count.total++;
    if (listing.status === 'active') count.published++;
    if (listing.status === 'pending_review') count.pending++;
    if (listing.status === 'rejected') count.rejected++;
  }
  return SUPPLIERS.map((source) => ({ source, policy: get(source), counts: counts.get(source), gateEnabled: gateEnabled() }));
}

module.exports = { get, save, evaluate, products, list };
