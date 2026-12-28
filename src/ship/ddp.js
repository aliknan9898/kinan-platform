// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Delivered Duty Paid (DDP) estimates: the import duty, tax and customs fees Kinan pays when an offer is DDP. For Kinan Ship,
 * the terms of each offer are decided in ./terms.js; an estimate is never proof of a DDP service. `ddpAllowed` is the older
 * rule, still used by the partner API.
 *
 * Duty and tax come from the destination's profile in services/taxes.js (the same table the shop uses for its
 * all-inclusive prices; admins can override any country). Customs value = goods + shipping (CIF); tax is charged on
 * goods + shipping + duty. EU consignments up to €150 pay the flat duty per item line instead of the ad valorem duty.
 * These are ESTIMATES for ordinary consumer goods: the real charge depends on the HS code and the customs officer.
 * `status` says how reliable the destination's figures are ('verified', 'override' or 'estimated').
 *
 * ddpAllowed: an offer may be sold as DDP when one of these holds:
 *   - no customs border (same country, or EU to EU);
 *   - the carrier bills duties and taxes to the sender (`ddp: true` on the offer: DHL Express, FedEx, UPS …);
 *   - the tax is paid at sale through a scheme Kinan is registered for: EU IOSS (EU_IOSS_NUMBER, goods ≤ €150) or
 *     UK VAT on low-value imports (UK_VAT_NUMBER, goods ≤ £135). Then any carrier, postal ones included, delivers DDP.
 * Anything else is left out: the receiver could be asked to pay on delivery.
 */
const { profile, toSale, hasRate, isEU } = require('../services/taxes');

/** EUR per USD at today's rate (taxes.js converts every amount to USD). */
const eurPerUsd = () => 1 / toSale(1, 'EUR');
const toEur = (usd) => usd * eurPerUsd();
const cents = (eur) => Math.max(0, Math.ceil(Math.round(eur * 10000) / 100));
const customsExpected = (a, b) => a !== b && !(isEU(a) && isEU(b));

/**
 * Converts an amount to whole EUR cents (rounded up, so a converted cost is never understated).
 * Throws NO_RATE for a missing currency or one without an exchange rate: it is never read as US dollars.
 */
function toEurMinor(amount, currency) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const c = String(currency || '').toUpperCase();
  if (c === 'EUR') return Math.round(n * 100);
  if (!hasRate(c)) throw Object.assign(new Error(`no exchange rate for ${/^[A-Z]{3}$/.test(c) ? c : 'an unnamed currency'}`), { code: 'NO_RATE' });
  return cents(toEur(toSale(n, c)));
}
const warned = new Set();
/** The same for one offer in a list: without an exchange rate it is 0, and offers without a price are left out while the others stay. */
function offerEurMinor(amount, currency) {
  try { return toEurMinor(amount, currency); } catch (e) {
    if (e.code !== 'NO_RATE') throw e;
    if (!warned.has(e.message)) { warned.add(e.message); console.warn(`[ship] offers left out: ${e.message}`); }
    return 0;
  }
}

/** The prepaid-tax scheme that makes every carrier DDP on this route, or null. */
function prepaidScheme(to, goodsEur, env = process.env) {
  const cc = String(to || '').toUpperCase();
  if (isEU(cc) && goodsEur <= 150 && /^IM\d{10}$/i.test(String(env.EU_IOSS_NUMBER || '').trim())) return 'IOSS';
  if (cc === 'GB' && toSale(goodsEur, 'EUR') <= toSale(135, 'GBP') && String(env.UK_VAT_NUMBER || '').trim()) return 'UK_VAT';
  return null;
}

/**
 * Duty, tax and fees in EUR cents for one shipment.
 * shipment: parseShipment() output (from, to, parcels, goods{ value, items }); shippingMinor: the shipping price in cents.
 */
function estimate(shipment, shippingMinor) {
  const from = shipment.from.country; const to = shipment.to.country;
  if (!customsExpected(from, to)) return { duty_minor: 0, tax_minor: 0, fees_minor: 0, total_minor: 0, status: 'none' };
  const p = profile(to);
  const goods = Number(shipment.goods.value) || 0;
  const items = shipment.goods.items || 1;
  const parcels = shipment.parcels.length || 1;
  const ship = shippingMinor / 100;
  const cif = goods + ship;
  let duty;
  if (isEU(to) && goods <= toEur(p.flat_line_upto)) duty = toEur(p.flat_line) * items;
  else duty = goods > toEur(p.duty_free_upto) ? cif * (p.duty / 100) : 0;
  const tax = (cif + duty) * (p.vat / 100);
  const fees = toEur(p.fee_line) * items + toEur(p.fee_parcel) * parcels;
  const out = { duty_minor: cents(duty), tax_minor: cents(tax), fees_minor: cents(fees), status: p.status };
  out.total_minor = out.duty_minor + out.tax_minor + out.fees_minor;
  return out;
}

/** Whether an offer can be sold as DDP on this shipment (see the rules at the top). */
function ddpAllowed(offer, shipment, env = process.env) {
  if (!customsExpected(shipment.from.country, shipment.to.country)) return true;
  return Boolean(offer.ddp) || Boolean(prepaidScheme(shipment.to.country, Number(shipment.goods.value) || 0, env));
}

module.exports = { estimate, ddpAllowed, prepaidScheme, toEurMinor, offerEurMinor, customsExpected };
