// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Product categories and international shipping prices.
 * A country can have its own price, or no delivery from the China warehouse at all (settings `countries`); the rest use their zone.
 * Shipping is charged only for items that go through the China warehouse (AliExpress items ship
 * direct with the supplier's shipping). Price = zone rate for the first 0.5 kg + rate per extra 0.5 kg.
 * After the parcel is weighed at dispatch, the difference is settled with the customer's wallet.
 */
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');
const { countryCode, isPublicMarket } = require('../countries');

const money = (n) => Math.round(Number(n) * 100) / 100;

const CATEGORIES = [
  ['women', 'Women’s fashion', 'أزياء نسائية'], ['men', 'Men’s fashion', 'أزياء رجالية'], ['kids', 'Kids & baby', 'أطفال ورضّع'],
  ['shoes_bags', 'Shoes & bags', 'أحذية وحقائب'], ['beauty', 'Beauty & care', 'جمال وعناية'], ['home', 'Home & kitchen', 'المنزل والمطبخ'],
  ['electronics', 'Electronics', 'إلكترونيات'], ['phone', 'Phone accessories', 'إكسسوارات الهاتف'], ['sports', 'Sports & outdoors', 'رياضة وخارج المنزل'],
  ['toys', 'Toys & games', 'ألعاب'], ['car', 'Car accessories', 'إكسسوارات السيارات'], ['other', 'Other', 'أخرى']
];
const CATEGORY_IDS = new Set(CATEGORIES.map(([id]) => id));
const cleanCategory = (c) => (CATEGORY_IDS.has(c) ? c : 'other');

const ZONES = [
  ['gulf', 'Gulf', ['SA', 'AE', 'KW', 'QA', 'BH', 'OM']],
  ['levant', 'Levant', ['JO', 'LB', 'PS']],
  ['africa', 'North Africa', ['EG', 'TN', 'DZ', 'MA', 'MR']],
  ['europe', 'Europe & Turkey', ['TR', 'MT', 'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'SE', 'NO', 'DK', 'AT', 'CH', 'IE', 'PL', 'GR', 'CY']],
  ['other', 'Rest of the world', []]
];
const zoneOf = (code) => (ZONES.find(([, , cs]) => cs.includes(code)) || ZONES[ZONES.length - 1])[0];

const DEFAULTS = {
  mode: 'weight', // 'weight' | 'flat'
  flat: Number(config.shippingFlat || 8),
  default_item_kg: 0.5,
  rates: { gulf: { first: 8, extra: 3 }, levant: { first: 10, extra: 4 }, africa: { first: 11, extra: 4 }, europe: { first: 9, extra: 3.5 }, other: { first: 14, extra: 5 } },
  countries: {}, // { SA: { first, extra, days } } or { JO: { blocked: true } }; a country not listed uses its zone
  live_only: false, // refuse instead of guessing when a supplier gives no live price (livePrices.js)
  live_warehouse: false, // refuse the zone and country prices: only a carrier's live rate from the China warehouse
  settle_tolerance: 0.5, // differences smaller than this are ignored
  days: { gulf: '7–12', levant: '9–15', africa: '10–18', europe: '8–14', other: '12–20' }
};
const SID = 'set_shipping';

function settings() {
  const s = db.settings.get(SID);
  return { ...DEFAULTS, ...(s || {}), rates: { ...DEFAULTS.rates, ...(s?.rates || {}) }, days: { ...DEFAULTS.days, ...(s?.days || {}) } };
}

/** The whole list of country prices, checked. An empty price is an error, never free delivery. */
function cleanCountries(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw httpError(400, 'Invalid country prices');
  const out = {};
  for (const [key, v] of Object.entries(raw)) {
    const cc = String(key).toUpperCase();
    if (!isPublicMarket(cc)) throw httpError(400, `${cc} is not a delivery country`);
    if (v?.blocked === true) { out[cc] = { blocked: true }; continue; }
    const price = (n) => (typeof n === 'number' && Number.isFinite(n) && n > 0 && n < 1000 ? money(n) : null);
    const first = price(v?.first); const extra = price(v?.extra);
    if (first === null || extra === null) throw httpError(400, `Enter both prices for ${cc}, above 0`);
    out[cc] = { first, extra, days: String(v.days ?? '').trim().slice(0, 20) };
  }
  return out;
}
/** The country's own rule, or null when it uses its zone. */
const countryRule = (code, s = settings()) => (code && Object.prototype.hasOwnProperty.call(s.countries, code) ? s.countries[code] : null);
/** No parcel can leave the China warehouse for this country. */
let blockedAt = null; let blockedSet = new Set(); // read for every variant of a catalogue scan, so kept until settings change
function blocked(code) {
  const v = db.version('settings');
  if (v !== blockedAt) { blockedSet = new Set(Object.entries(settings().countries).filter(([, r]) => r.blocked === true).map(([c]) => c)); blockedAt = v; }
  return blockedSet.has(code);
}
const daysFor = (code, s = settings()) => countryRule(code, s)?.days || s.days[zoneOf(code)];
function assertShips(code) {
  if (blocked(code)) throw Object.assign(httpError(409, 'Items from our China warehouse cannot be delivered to this country'), { code: 'DESTINATION_UNAVAILABLE' });
}

/** A typed amount: 0 is allowed, an empty field is an error (it would mean free delivery). */
function amount(v, name) {
  const n = ['number', 'string'].includes(typeof v) && String(v).trim() !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0) throw httpError(400, `Invalid ${name}`);
  return money(n);
}
function saveSettings(b = {}) {
  const cur = settings();
  if (b.mode !== undefined && !['flat', 'weight'].includes(b.mode)) throw httpError(400, 'Invalid price mode');
  const next = { mode: b.mode ?? cur.mode, flat: b.flat === undefined ? cur.flat : amount(b.flat, 'flat price'), default_item_kg: Number(b.default_item_kg ?? cur.default_item_kg), settle_tolerance: b.settle_tolerance === undefined ? cur.settle_tolerance : amount(b.settle_tolerance, 'difference to ignore'), live_only: b.live_only === undefined ? cur.live_only : b.live_only === true, live_warehouse: b.live_warehouse === undefined ? cur.live_warehouse : b.live_warehouse === true, rates: {}, days: {}, countries: b.countries === undefined ? cur.countries : cleanCountries(b.countries) };
  if (!(next.flat >= 0) || !(next.default_item_kg > 0 && next.default_item_kg < 50)) throw httpError(400, 'Invalid values');
  for (const [z] of ZONES) {
    const r = (b.rates || {})[z] || cur.rates[z];
    next.rates[z] = { first: amount(r.first, `rate for ${z}`), extra: amount(r.extra, `rate for ${z}`) };
    next.days[z] = String((b.days || {})[z] ?? cur.days[z]).slice(0, 20);
  }
  const saved = db.settings.get(SID) ? db.settings.update(SID, next) : db.settings.insert({ id: SID, ...next });
  require('./eligibility').changed(); // a blocked country changes what can be bought there
  return saved;
}

/** The price list a country has right now. Kept on the order, so a later change never bills or refunds an earlier customer. */
function tariffFor(code, s = settings()) {
  if (s.mode === 'flat') return { mode: 'flat', first: money(s.flat), extra: 0 };
  const own = countryRule(code, s);
  const { first, extra } = own && !own.blocked ? own : s.rates[zoneOf(code)];
  return { mode: 'weight', first, extra };
}

/** Price for a weight (kg) to a country. Works for a blocked country too: orders placed before the block are still settled. */
function priceFor(weightKg, code, r = tariffFor(code)) {
  const zone = zoneOf(code);
  if (r.mode === 'flat') return { fee: money(r.first), zone, chargeable_kg: null };
  const kg = Math.max(0.5, Math.ceil(Math.round((Number(weightKg) || 0) * 1000) / 500) * 0.5); // whole grams: 3.5000000000000004 kg is 3.5
  return { fee: money(r.first + ((kg - 0.5) / 0.5) * r.extra), zone, chargeable_kg: kg };
}

/** Quote for cart lines [{ listing_id, qty }] — only warehouse items count. */
function quote(items = [], country) {
  const code = countryCode(country) || null;
  const s = settings();
  let weight = 0; let warehouseItems = 0; let directItems = 0;
  for (const it of items) {
    const l = db.listings.get(it.listing_id); const q = Math.max(1, Math.floor(Number(it.qty) || 1));
    if (!l) continue;
    if (l.fulfillment === 'direct') { directItems += q; continue; }
    warehouseItems += q;
    weight += (Number(l.weight_kg) > 0 ? Number(l.weight_kg) : s.default_item_kg) * q;
  }
  const zone = zoneOf(code);
  if (!warehouseItems) return { fee: 0, weight_kg: 0, zone, country_code: code, direct_items: directItems, days: null, note: 'Shipping is included for items that ship directly from the supplier' };
  assertShips(code);
  const p = priceFor(weight, code);
  return { fee: p.fee, weight_kg: Math.round(weight * 100) / 100, chargeable_kg: p.chargeable_kg, zone, country_code: code, direct_items: directItems, days: daysFor(code, s), mode: s.mode };
}

/**
 * What the customer paid for the parcel from our warehouse, or null when its weight changes nothing for them: carrier
 * prices (SFC), flat prices, eBay orders and free replacements. `shipping_fee` alone is wrong for this: it also holds
 * the suppliers' own shipping (CJ, Banggood) and the import duty.
 */
function warehousePaid(o) {
  const q = o.shipping_quote || {};
  if (o.shipping_carrier === 'SFC' || o.channel === 'ebay' || o.replacement_of || (q.tariff || settings()).mode === 'flat') return null;
  if (Number.isFinite(q.warehouse_fee)) return q.warehouse_fee;
  // Placed before the warehouse part was recorded. With an approved delivered price the parts cannot be told apart.
  const supplier = (Number(o.cj_shipping?.fee) || 0) + (Number(o.bg_shipping?.fee) || 0);
  if (!(o.shipping_fee >= 0) || (supplier && (o.lines || []).some((l) => l.route_pricing))) return null;
  return Math.max(0, money(o.shipping_fee - supplier + (Number(o.free_shipping?.amount) || 0) - (Number(o.import_fee) || 0)));
}
/** The warehouse price of a real weight, on the order's own price list. */
const actualFee = (order, grams) => priceFor(grams / 1000, order.shipping_address?.country_code, order.shipping_quote?.tariff).fee;

/** Shipping money already given back for this order. A box shared by several orders is one wallet entry: each order keeps its own part. */
function shippingCredited(o) {
  if (Number.isFinite(o.shipping_settled?.credited)) return o.shipping_settled.credited;
  return money(db.wallet.all((w) => w.order_id === o.id && w.kind === 'shipping_refund').reduce((a, w) => a + w.amount, 0));
}
/**
 * The most that can still be given back for an order, in the sale currency: everything the customer paid for it, less returns
 * (also ones being refunded), shipping credits, store credit and card refunds made in Stripe. `exceptReturn`: the return being decided.
 */
function refundable(o, { exceptReturn = null } = {}) {
  const sum = (rows, k) => rows.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  const returns = db.returns.all((x) => x.order_id === o.id && x.id !== exceptReturn && ['refunded', 'refunding'].includes(x.status));
  const card = returns.filter((x) => x.refund_to === 'card'); const other = returns.filter((x) => x.refund_to !== 'card');
  const stripeBack = (Number(o.card_refunded) || 0) / 100 / (Number(o.charge?.rate) || 1); // includes the card returns above
  const given = sum(other, 'refund_amount') + Math.max(sum(card, 'refund_amount'), stripeBack) + shippingCredited(o) + sum(db.wallet.all((w) => w.order_id === o.id && w.kind === 'store_credit'), 'amount');
  const paid = (Number(o.total) || 0) + (o.wallet_debited ? Number(o.wallet_applied) || 0 : 0) + (Number(o.shipping_due_paid) || 0);
  return Math.max(0, money(paid - given));
}
/** One shipping credit per order, ever: the entry's own ID makes a repeat harmless. */
function creditOnce(order, amount, reason) {
  const id = `wal_ship_${order.id}`;
  if (amount > 0 && !db.wallet.get(id)) require('./shop').walletEntry(order.buyer_id, amount, reason, { id, order_id: order.id, kind: 'shipping_refund' });
}

/**
 * After dispatch: compare the real weight with what the customer paid for.
 * Overpaid → credit the wallet now. Underpaid → record `shipping_due` the customer can pay from the order page.
 */
function settleAfterWeighing(order, actualWeightG) {
  const s = settings();
  const paid = warehousePaid(order);
  if (paid === null || !(actualWeightG > 0) || order.shipping_settled) return null;
  const actual = actualFee(order, actualWeightG);
  const diff = money(actual - paid);
  const rec = { actual_weight_kg: Math.round(actualWeightG) / 1000, actual_fee: actual, diff, at: Date.now() };
  if (Math.abs(diff) < s.settle_tolerance) { db.orders.update(order.id, { shipping_settled: { ...rec, result: 'within_tolerance' } }); return rec; }
  if (diff < 0) {
    const credit = Math.min(-diff, refundable(order));
    creditOnce(order, credit, `Shipping refund — your parcel weighed less (order ${order.id.slice(-8).toUpperCase()})`);
    db.orders.update(order.id, { shipping_settled: { ...rec, result: 'credited', credited: credit } });
  } else {
    db.orders.update(order.id, { shipping_due: diff, shipping_settled: { ...rec, result: 'due' } });
  }
  return rec;
}

/** Customer pays an extra-shipping amount from their wallet. */
function payShippingDue(order, buyer) {
  if (!order.shipping_due) throw httpError(409, 'Nothing to pay');
  const shop = require('./shop');
  if (shop.walletOf(buyer.id).balance < order.shipping_due) throw httpError(409, 'Your wallet balance is not enough — top it up or contact Kinan');
  shop.walletEntry(buyer.id, -order.shipping_due, `Extra shipping for order ${order.id.slice(-8).toUpperCase()}`, { order_id: order.id, kind: 'shipping_due' });
  return db.orders.update(order.id, { shipping_due: 0, shipping_due_paid: money((order.shipping_due_paid || 0) + order.shipping_due) });
}

// Why a warehouse quote used the zone price instead of SFC. Fixed texts only: no carrier message, address or credential.
const SFC_REASONS = {
  not_configured: 'settings are missing or invalid', no_exchange_rate: 'there is no CNY exchange rate', missing_dimensions: 'a product has no weight or dimensions',
  busy: 'too many requests at once', timeout: 'SFC did not answer in time', network_error: 'SFC could not be reached', http_error: 'SFC answered with an HTTP error',
  api_error: 'SFC refused the request (check the credentials)', service_unavailable: 'the configured service is not offered for this parcel', bad_rate: 'SFC returned an unusable price'
};
const SFC_CONNECTION = ['not_configured', 'timeout', 'network_error', 'http_error', 'api_error'];
const SFC_ALERT_EVERY = 10 * 60e3;
const sfcAlerts = new Map(); // reason → last alert
let sfcHealthy = false;
/** The customer keeps the zone price, but the team sees that SFC was not used (log + admin bell, limited per reason). */
function noteSfc(r, now = Date.now()) {
  try {
    const feed = require('./adminNotifications');
    if (r.ok) {
      if (sfcHealthy) return;
      sfcHealthy = true;
      for (const k of SFC_CONNECTION) { sfcAlerts.delete(k); feed.resolve(`sfc_rates:${k}`); }
      return;
    }
    if (SFC_CONNECTION.includes(r.reason)) sfcHealthy = false;
    if (now - (sfcAlerts.get(r.reason) ?? -Infinity) < SFC_ALERT_EVERY) return;
    sfcAlerts.set(r.reason, now);
    const detail = r.missing ? `: ${r.missing.join(', ')}` : r.listing_id ? `: ${r.listing_id}` : '';
    const why = `${SFC_REASONS[r.reason] || 'unknown reason'}${detail}`;
    console.warn(`[sfc] live rate not used, zone price applied: ${why}`);
    feed.notify({ type: 'system', priority: 'warning', title: 'SFC live shipping rate not used', message: `Customers see the zone price because ${why}.`, action_url: '/admin#section/system-health', key: `sfc_rates:${r.reason}` });
  } catch (e) { console.error('[sfc] alert failed', e.message); }
}

async function checkoutQuote(items, address) {
  const fallback = quote(items, address.country_code || address.country);
  const quoted = await require('./carriers/sfcRates').liveQuote(items, address, fallback, {
    env: process.env, lookup: id => db.listings.get(id), cnyRate: config.cnyRate, onResult: noteSfc
  });
  return require('./livePrices').assertWarehouse(quoted);
}

module.exports = { checkoutQuote, CATEGORIES, cleanCategory, ZONES, zoneOf, settings, saveSettings, tariffFor, priceFor, warehousePaid, refundable, creditOnce, actualFee, blocked, daysFor, assertShips, quote, settleAfterWeighing, payShippingDue };
