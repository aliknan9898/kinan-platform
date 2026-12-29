// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * How much of a discount code supplier-shipped products (AliExpress, CJ, Banggood) in a cart can carry. Prices keep a small net margin, so a 10% or 50%
 * code would sell them under what they cost Kinan (supplier, shipping, duty, tax and card fees). The part of a discount
 * that falls on them stops at their break-even; the part on every other product is unchanged. CJ and Banggood delivery is
 * charged apart, so it is not part of the cost here.
 */
const db = require('../db');

const isSupplier = (l) => Boolean(l) && l.fulfillment === 'direct';

/**
 * lines: [{ listing, sku, price (one unit, sale currency), qty }] going to `cc`.
 * Returns { subtotal, room }: what the supplier-shipped lines sell for, and the largest discount they can take.
 */
function supplierRoom(lines, cc = null) {
  const landed = require('./landed');
  const direct = lines.filter((x) => isSupplier(x.listing) && x.sku && Number(x.sku.cost_sale) > 0);
  let subtotal = 0; let room = 0; const own = [];
  for (const x of direct) {
    const value = x.price * x.qty; subtotal += value;
    if (cc && landed.isOwn(x.listing)) { own.push(x); continue; }
    // A seller's copy of a Kinan-catalogue product: the seller is paid in full, so Kinan only has its own share to give
    const income = x.listing.from_kinan ? Math.min(x.price, require('./kinanCatalog').lineCost(x.listing, x.sku)) : x.price;
    room += Math.max(0, income - landed.breakEven(x.listing, x.sku, cc)) * x.qty;
  }
  if (own.length) {
    // Break-even of the parcels the cart really ships in (landed.consolidate): one per AliExpress product,
    // CJ or Banggood warehouse, and the
    // consolidation saving is already taken off what the customer pays
    const parcels = new Map();
    for (const x of own) {
      const origin = landed.originOf(x.listing, x.sku); const key = landed.parcelKey(x.listing, x.sku);
      if (!parcels.has(key)) parcels.set(key, { origin, units: [] });
      parcels.get(key).units.push({ cost: landed.unitCost(x.listing, x.sku, cc), qty: x.qty, line: x.listing.id });
    }
    let floor = 0; let first = true;
    for (const { origin, units } of parcels.values()) { floor += landed.parcelPrice(units, cc, 0, { fixed: first, origin }).price; first = false; }
    const paid = own.reduce((a, x) => a + x.price * x.qty, 0) + landed.consolidate(own, cc).adjustment;
    room += Math.max(0, paid - floor);
  }
  return { subtotal, room: Math.floor(room * 100 + 1e-6) / 100 };
}

/** `discount` spread over the cart by value, with the supplier-shipped part cut to what those products can carry. */
function limit(discount, subtotal, lines, cc) {
  const direct = supplierRoom(lines, cc);
  if (!(direct.subtotal > 0) || !(subtotal > 0)) return discount;
  const share = discount * Math.min(1, direct.subtotal / subtotal);
  return share <= direct.room ? discount : Math.max(0, discount - share + direct.room);
}

/** The lines of a cart as checkout prices them (the warehouse copy and the price for this country and currency). */
function linesOf(items, cc = null, currency = '') {
  const out = [];
  for (const it of require('./publicIds').itemsIn((Array.isArray(items) ? items : []).slice(0, 100).filter((x) => x && typeof x === 'object'))) {
    const listing = db.listings.get(it.listing_id);
    const chosen = listing?.skus?.find((s) => s.mp_sku_id === it.mp_sku_id);
    if (!chosen || !isSupplier(listing)) continue;
    const qty = Math.min(999, Math.max(1, Math.floor(Number(it.qty) || 1)));
    const sku = require('./routePricing').select(listing, chosen, cc, qty);
    out.push({ listing, sku, qty, price: require('./charm').shopPrice(listing, sku, cc, require('./deals').priceOf(listing, sku, cc), currency).price });
  }
  return out;
}

module.exports = { supplierRoom, limit, linesOf };
