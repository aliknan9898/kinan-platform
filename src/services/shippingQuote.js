// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Delivered price of a cart to a country. */
const db = require('../db');
const shipping = require('./shipping');
const cjs = require('./cj');
const { httpError } = require('../auth');

/** Delivered price of a cart to a country (public). Shared by the website route and the app's /api/v1 estimate. */
const shippingQuote = async (b) => {
  const items = require('./publicIds').itemsIn(Array.isArray(b.items) ? b.items.slice(0, 100).filter((x) => x && typeof x === 'object') : []);
  if (require('../countries').countryCode(b.country_code || b.country) === 'LY') throw httpError(400, 'Choose a delivery country');
  const { sfc_service: _internal, ...q } = await shipping.checkoutQuote(items, b); // the carrier service code stays internal
  const cc = q.country_code || require('../countries').countryCode(b.country_code || b.country);
  const pricing = require('./routePricing');
  const rules = pricing.load();
  let hasRoutePrice = false;
  let subtotal = 0;
  const extra = [];
  const consolidateLines = [];
  const deliveryLines = [];
  const customsLines = []; // one per item, for the same rule as the order page (importSummary.js)
  for (const [index, it] of items.entries()) {
    const l = db.listings.get(it?.listing_id);
    const sku = l?.skus?.find((s) => s.mp_sku_id === it.mp_sku_id);
    if (!sku || !['active', 'private'].includes(l.status)) { extra.push(it); customsLines.push(null); continue; }
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    const picked = pricing.select(l, sku, cc, qty);
    const priced = l.status === 'active' ? pricing.priceFor(l, picked, cc, rules) : null;
    if (l.status === 'active' && !priced && pricing.routeFor(l, picked, cc, rules)) throw httpError(409, 'The delivered price is awaiting verification.');
    subtotal += (priced?.price ?? require('./charm').shopPrice(l, picked, cc, require('./deals').priceOf(l, picked, cc)).price) * qty;
    if (!priced) consolidateLines.push({ listing: l, sku: picked, qty });
    deliveryLines.push({ index, listing: l, sku: picked, routePriced: Boolean(priced) });
    if (priced) hasRoutePrice = true; else extra.push(it);
    customsLines.push({ listing_id: l.id, seller_id: l.seller_id, from_kinan: l.from_kinan, direct: l.fulfillment === 'direct', route_pricing: priced, cost_sale: picked.cost_sale });
  }
  const c = await cjs.quote(extra, cc);
  const g = await require('./banggood').quote(extra, cc);
  const live = require('./livePrices'); live.assertShipping('cj', c); live.assertShipping('banggood', g);
  const groups = new Map();
  const eligibility = require('./eligibility');
  for (const { index, listing, sku, routePriced } of deliveryLines) {
    const direct = listing.fulfillment === 'direct';
    let key = direct ? index : 'warehouse';
    let days = direct ? null : q.days;
    if (direct && !routePriced && listing.source === 'cj') {
      const warehouse = listing.cj_from || 'CN';
      key = `cj:${warehouse}`;
      days = c?.days_by_warehouse?.[warehouse] || null;
    } else if (direct && !routePriced && listing.source === 'banggood') {
      days = g?.methods.find((method) => method.listing_id === listing.id && method.mp_sku_id === sku.mp_sku_id)?.days || null;
    } else if (direct && cc && eligibility.enforced(cc)) {
      const estimate = eligibility.variantState(listing, sku, cc);
      if (estimate.state === 'eligible' && Number(estimate.max_days) > 0) {
        const min = Number(estimate.min_days) || Number(estimate.max_days);
        const max = Number(estimate.max_days);
        days = min === max ? String(max) : `${min}–${max}`;
      }
    }
    if (!groups.has(key)) groups.set(key, { kind: direct ? 'direct' : 'warehouse', days, line_indexes: [] });
    groups.get(key).line_indexes.push(index);
  }
  const deliveryOut = { delivery_groups: [...groups.values()] };
  const bundle = hasRoutePrice ? { amount: 0 } : require('./together').forItems(items);
  const landed = require('./landed');
  const imp0 = landed.importCharges(extra, cc);
  // Kinan's own products: duty and tax are in the price; the cart is grouped into the parcels it ships in (consolidation)
  const cons = landed.consolidate(consolidateLines, cc);
  const imp = { ...imp0, fee: Math.round(((imp0.fee || 0) + Math.max(0, cons.adjustment)) * 100) / 100 };
  const pricedOut = hasRoutePrice ? { pricing_subtotal: Math.round(subtotal * 100) / 100 } : {};
  // what the price includes, for the customer: import duty, customs handling fees (EU €2 per line …) and VAT / tax
  const incl = cons.parcels.reduce((a, x) => ({ duty: a.duty + (x.duty || 0), handling: a.handling + (x.handling || 0), tax: a.tax + (x.tax || 0) }), { duty: 0, handling: 0, tax: 0 });
  const r2 = (v) => Math.round(v * 100) / 100;
  // "Nothing more to pay on delivery" is about the whole cart: one item that customs may charge for takes the promise away
  const { coverage, coverOf } = require('./importSummary');
  const known = coverage({ lines: customsLines.filter(Boolean), consolidation: cons, import_detail: imp0 });
  const covered = customsLines.map((x) => (x ? known.shift() : null));
  const importOut = { import_cover: coverOf(covered), import_not_covered: covered.flatMap((x, i) => (x === true ? [] : [i])) };
  const consOut = consolidateLines.some((x) => landed.isOwn(x.listing)) ? { ...(importOut.import_cover === 'all' ? { taxes_included: true } : {}), ...(cons.adjustment < 0 ? { consolidation_saving: -cons.adjustment } : {}), parcels: cons.parcels.length, tax_status: cons.tax_status, included: { duty: r2(incl.duty), handling: r2(incl.handling), tax: r2(incl.tax) } } : {};
  const impOut = imp.fee ? { import_fee: imp.fee, import: imp } : {};
  if (!c && !g) return { ...q, ...pricedOut, ...consOut, ...importOut, ...deliveryOut, fee: Math.round((q.fee + imp.fee) * 100) / 100, ...(imp.fee ? { note: undefined } : {}), ...impOut, ...(bundle.amount ? { bundle_discount: bundle.amount } : {}) };
  const fe = cjs.freeEu(extra, c);
  const extraFee = (c?.fee || 0) - fe.free + (g?.fee || 0) + imp.fee;
  return { ...q, ...pricedOut, ...consOut, ...importOut, ...deliveryOut, fee: Math.round((q.fee + extraFee) * 100) / 100, free_shipping: fe, ...(c ? { cj: c } : {}), ...(g ? { banggood: g } : {}), ...impOut, days: q.fee ? q.days : c?.days || g?.days || q.days, note: extraFee ? undefined : q.note, ...(bundle.amount ? { bundle_discount: bundle.amount } : {}) };
};

module.exports = { shippingQuote };
