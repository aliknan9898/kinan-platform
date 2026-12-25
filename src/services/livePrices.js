// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Live prices only (Admin → Shipping). When switched on, nothing is sold on a guess:
 *  - `live_only`       supplier cost, stock and shipping (CJ, Banggood, AliExpress, Taobao) must have been confirmed by the
 *                      supplier in the last 10 minutes; without an answer the order is refused instead of using a fixed amount.
 *  - `live_warehouse`  shipping from the China warehouse must be a carrier's live rate, never the zone or country price.
 * Both are off until an admin switches them on: they stop sales whenever the source does not answer.
 */
const { httpError } = require('../auth');

const FRESH_MS = 10 * 60e3;
const ALERT_EVERY = 10 * 60e3;
// Read for every variant of a catalogue scan, so kept until a setting changes
let cache = { v: null, only: false, warehouse: false };
function flags() {
  const v = require('../db').version('settings');
  if (v !== cache.v) { const s = require('./shipping').settings(); cache = { v, only: s.live_only === true, warehouse: s.live_warehouse === true }; }
  return cache;
}
const on = () => flags().only;
const warehouseOn = () => flags().warehouse;
/** How long a supplier's shipping answer may be reused. Background checks keep the long life: every question costs API points. */
const cacheMs = (normal, background = false) => (on() && !background ? Math.min(FRESH_MS, normal) : normal);

const NAMES = { cj: 'CJdropshipping', banggood: 'Banggood', aliexpress: 'AliExpress', taobao: 'the supplier', warehouse: 'the China warehouse carrier' };
const alerts = new Map(); // source → last alert
function refuse(source, title = null) {
  try {
    const t = Date.now();
    if (t - (alerts.get(source) ?? -Infinity) >= ALERT_EVERY) {
      alerts.set(source, t);
      console.warn(`[live-prices] refused: no live price from ${source}`);
      require('./adminNotifications').notify({ type: 'system', priority: 'warning', title: 'No live price', message: `Customers cannot order some items: ${NAMES[source] || source} gave no live price.`, action_url: '/admin#section/shipping', key: `live_prices:${source}` });
    }
  } catch (e) { console.error('[live-prices] alert failed', e.message); }
  const what = title ? `“${String(title).slice(0, 60)}”` : source === 'warehouse' ? 'shipping from our China warehouse' : 'these items';
  return Object.assign(httpError(409, `We cannot get the live price for ${what} right now. Please try again in a few minutes.`), { code: 'LIVE_PRICE_UNAVAILABLE' });
}

/** Ask the supplier again although the last check is recent: it had failed. */
const retry = (l) => Boolean(on() && l.sync_error);

/** The supplier confirmed this product's cost and stock just now. Typed-in products have no supplier to ask. */
function assertProduct(l) {
  if (!on() || !(l.cj_pid || l.bg_pid || l.ae_product_id || l.mp_id || l.taobao_item_id)) return;
  if (l.sync_error || Date.now() - (l.last_synced_at || 0) > FRESH_MS) throw refuse(l.source === 'cj' || l.source === 'banggood' || l.source === 'aliexpress' ? l.source : 'taobao', l.title);
}

/** A CJ or Banggood shipping quote that is (partly) a fixed estimate is not a price. */
function assertShipping(source, quote) {
  if (!on() || !quote || !quote.estimated) return;
  if (quote.no_method) throw Object.assign(httpError(409, 'The supplier has no delivery to this country for some items'), { code: 'NO_DELIVERY_METHOD' });
  throw refuse(source);
}

/** AliExpress shipping is inside the product price, so it is asked again before the price is checked against the real cost. */
async function refreshAliExpress(l, sku, cc) {
  if (!on() || l.source !== 'aliexpress' || l.fulfillment !== 'direct' || !l.ae_product_id || !sku?.ae_sku_id || !cc) return;
  const E = require('./eligibility');
  const fresh = (r) => r && !r.last_error && Date.now() - (r.verified_at || 0) <= FRESH_MS;
  if (!fresh(E.recordOf(l.id, cc, sku.mp_sku_id, 'ae_direct'))) await E.verifyOne(l, sku, cc);
  const r = E.recordOf(l.id, cc, sku.mp_sku_id, 'ae_direct');
  if (!fresh(r)) throw refuse('aliexpress', l.title);
  if (r.state === 'unavailable') throw Object.assign(httpError(409, 'The supplier has no delivery to this country for some items'), { code: 'NO_DELIVERY_METHOD' });
  // landed.aeShip must be able to use this answer; otherwise the price would rest on an older estimate
  if (liveFee(r, require('./landed').originOf(l, sku)) === null) throw refuse('aliexpress', l.title);
}
/** The shipping price in an AliExpress answer for one option, or null when it cannot be used. The option itself names its warehouse, so an answer without one is for that option. */
function liveFee(r, origin) {
  const currency = String(require('../config').config.currency).toUpperCase();
  return r && r.state === 'eligible' && r.expires_at > Date.now() && r.currency === currency && (!r.origin || r.origin === origin) && typeof r.fee === 'number' && Number.isFinite(r.fee) && r.fee >= 0 ? r.fee : null;
}

/** Warehouse shipping: `quote` after the carrier was asked. Direct items have nothing to pay here. */
function assertWarehouse(quote, address = {}) {
  if (!warehouseOn() || !(quote.fee > 0) || quote.carrier === 'SFC') return quote;
  // The carrier prices by postcode. Before the customer typed one nothing is wrong, so no alert
  if (!String(address.postal_code || '').trim()) throw Object.assign(httpError(409, 'Enter your address with its postcode to see the shipping price'), { code: 'ADDRESS_NEEDED' });
  throw refuse('warehouse');
}

module.exports = { FRESH_MS, on, warehouseOn, cacheMs, retry, liveFee, assertProduct, assertShipping, refreshAliExpress, assertWarehouse };
