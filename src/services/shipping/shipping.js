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
const db = require('../../db');
const { config } = require('../../config');
const { httpError } = require('../../auth');
const { countryCode, isPublicMarket } = require('../../countries');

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

function saveSettings(b = {}) {
  const cur = settings();
  const next = { mode: b.mode === 'flat' ? 'flat' : 'weight', flat: money(b.flat ?? cur.flat), default_item_kg: Number(b.default_item_kg ?? cur.default_item_kg), settle_tolerance: money(b.settle_tolerance ?? cur.settle_tolerance), live_only: b.live_only === undefined ? cur.live_only : b.live_only === true, live_warehouse: b.live_warehouse === undefined ? cur.live_warehouse : b.live_warehouse === true, rates: {}, days: {}, countries: b.countries === undefined ? cur.countries : cleanCountries(b.countries) };
  if (!(next.flat >= 0) || !(next.default_item_kg > 0 && next.default_item_kg < 50)) throw httpError(400, 'Invalid values');
  for (const [z] of ZONES) {
    const r = (b.rates || {})[z] || cur.rates[z];
    const first = money(r.first); const extra = money(r.extra);
    if (!(first >= 0 && extra >= 0)) throw httpError(400, `Invalid rate for ${z}`);
    next.rates[z] = { first, extra };
    next.days[z] = String((b.days || {})[z] ?? cur.days[z]).slice(0, 20);
  }
  const saved = db.settings.get(SID) ? db.settings.update(SID, next) : db.settings.insert({ id: SID, ...next });
  require('../catalog/eligibility').changed(); // a blocked country changes what can be bought there
  return saved;
}

/** Price for a weight (kg) to a country. Works for a blocked country too: orders placed before the block are still settled. */
function priceFor(weightKg, code) {
  const s = settings();
  const zone = zoneOf(code);
  if (s.mode === 'flat') return { fee: money(s.flat), zone, chargeable_kg: null };
  const kg = Math.max(0.5, Math.ceil((Number(weightKg) || 0) / 0.5) * 0.5);
  const own = countryRule(code, s);
  const r = own && !own.blocked ? own : s.rates[zone];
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
 * After dispatch: compare the real weight with what the customer paid for.
 * Overpaid → credit the wallet now. Underpaid → record `shipping_due` the customer can pay from the order page.
 */
function settleAfterWeighing(order, actualWeightG) {
  const s = settings();
  if (order.shipping_carrier === 'SFC' || s.mode !== 'weight' || !actualWeightG || !(order.shipping_fee >= 0) || order.shipping_settled) return null;
  const actual = priceFor(actualWeightG / 1000, order.shipping_address?.country_code).fee;
  const diff = money(actual - order.shipping_fee);
  const shop = require('../storefront/shop');
  const rec = { actual_weight_kg: Math.round(actualWeightG) / 1000, actual_fee: actual, diff, at: Date.now() };
  if (Math.abs(diff) < s.settle_tolerance) { db.orders.update(order.id, { shipping_settled: { ...rec, result: 'within_tolerance' } }); return rec; }
  if (diff < 0) {
    shop.walletEntry(order.buyer_id, -diff, `Shipping refund — your parcel weighed less (order ${order.id.slice(-8).toUpperCase()})`, { order_id: order.id, kind: 'shipping_refund' });
    db.orders.update(order.id, { shipping_settled: { ...rec, result: 'credited' } });
  } else {
    db.orders.update(order.id, { shipping_due: diff, shipping_settled: { ...rec, result: 'due' } });
  }
  return rec;
}

/** Customer pays an extra-shipping amount from their wallet. */
function payShippingDue(order, buyer) {
  if (!order.shipping_due) throw httpError(409, 'Nothing to pay');
  const shop = require('../storefront/shop');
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
    const feed = require('../admin/adminNotifications');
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
  return require('../suppliers/livePrices').assertWarehouse(quoted);
}

module.exports = { checkoutQuote, CATEGORIES, cleanCategory, ZONES, zoneOf, settings, saveSettings, priceFor, blocked, daysFor, assertShips, quote, settleAfterWeighing, payShippingDue };
