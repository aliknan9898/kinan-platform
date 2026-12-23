// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Charm prices: every product price the customer sees and pays ends in .99 or .89, in the customer's own currency.
 *
 * Rules (one unit, in the currency the customer pays in):
 *  1. Round DOWN to the nearest price ending in .99 or .89 (20.40 → 19.99, 20.95 → 20.89, 7.00 → 6.99).
 *  2. A price just above a round number drops under it (20.99 → 19.99, 10.89 → 9.99, 100.99 → 99.99), but only when
 *     that costs at most CHARM_MAX_DROP_PCT (10%) of the price. Round numbers: 5s under 10, 10s under 100, 50s above.
 *  3. Never under the break-even price (supplier + shipping + card fees; for Kinan's own products, never under the
 *     all-inclusive 5%-net price of the customer's country, see landed.js). When the
 *     rounded-down price would lose, the next .89 / .99 above the break-even is used instead (a few cents up at most).
 *  4. Prices under 1, and products already priced under their break-even (the checkout guard handles those), are left as they are.
 *
 * The price is worked out in the customer's currency and handed back in the sale currency with 6 decimals, so
 * price × rate shows exactly x.99 / x.89 and the card charge (see orders.chargeFor) is exactly what was shown.
 * Off switch: CHARM_PRICES=0.
 */
const db = require('../db');
const { config } = require('../config');

const ON = () => process.env.CHARM_PRICES !== '0';
const MAX_DROP = () => { const v = Number(process.env.CHARM_MAX_DROP_PCT); return (Number.isFinite(v) && process.env.CHARM_MAX_DROP_PCT !== '' && process.env.CHARM_MAX_DROP_PCT != null ? Math.min(30, Math.max(0, v)) : 10) / 100; };
const cents = (v) => Math.round(v * 100) / 100;
const ENDINGS = [0.99, 0.89];
const endsWell = (v) => ENDINGS.some((e) => Math.abs(cents(v - Math.floor(v + 1e-9)) - e) < 0.001);

/** The largest .99 / .89 price that is not above p. */
function roundDown(p) {
  const n = Math.floor(p + 1e-9);
  if (p + 1e-9 >= n + 0.99) return cents(n + 0.99);
  if (p + 1e-9 >= n + 0.89) return cents(n + 0.89);
  return cents(n - 0.01);
}
/** The smallest .89 / .99 price that is not under f. */
function roundUp(f) {
  const n = Math.floor(f + 1e-9);
  for (const c of [n - 0.01, n + 0.89, n + 0.99, n + 1.89]) if (c + 1e-9 >= f) return cents(c);
  return cents(n + 1.89);
}
const stepFor = (p) => (p < 10 ? 5 : p < 100 ? 10 : 50);

/** The charm price for p (one currency), never under `floor`. */
function charm(p, floor = 0) {
  p = Number(p); floor = Math.max(0, Number(floor) || 0);
  if (!(p >= 1) || p + 1e-9 < floor) return p;
  let c = roundDown(p);
  // with no known cost to protect, a big cut on a cheap item goes to the nearest ending instead (1.50 → 1.89, not 0.99)
  if (!floor && (p - c) / p > MAX_DROP() + 1e-9) { const up = roundUp(p); if (up - p < p - c) c = up; }
  // just above a round number (20.xx, 10.xx, 100.xx …): under it if the saving is small
  const step = stepFor(c); const T = Math.floor(c / step) * step;
  if (T > 0 && c < T + 1 && c >= T) {
    const under = cents(T - 0.01);
    if (under + 1e-9 >= floor && (p - under) / p <= MAX_DROP() + 1e-9) c = under;
  }
  if (c + 1e-9 < floor) c = roundUp(floor);
  return c;
}

/** Break-even for one unit in the sale currency: what selling at this price must at least cover. */
function floorOf(l, s, cc) {
  const landed = require('./landed');
  if (l.fulfillment === 'direct' && Number(s.cost_sale) > 0) {
    if (l.from_kinan) { try { return require('./kinanCatalog').lineCost(l, s); } catch { return 0; } }
    // Kinan's own products never round below the all-inclusive margin price (5% net, duty and tax of `cc` included)
    if (cc && landed.isOwn(l)) return landed.minPrice(l, s, cc);
    return landed.breakEven(l, s, cc || null);
  }
  const cost = s.cost_sale !== undefined && s.cost_sale !== null && Number(s.cost_sale) > 0 ? Number(s.cost_sale) : Number(s.cost_cny) > 0 ? Number(s.cost_cny) / config.cnyRate : 0;
  return cost > 0 ? cost / 0.96 : 0; // + card fees
}

/** The currency and rate a customer in `cc` pays with (rate 1 = the sale currency). */
function currencyOf(cc, chosen) {
  const fx = require('./fx'); const base = config.currency.toUpperCase();
  const pick = String(chosen || '').toUpperCase();
  const cur = ['USD', 'EUR', 'GBP'].includes(pick) && (pick === base || fx.chargeRate(pick)) ? pick : (cc ? fx.currencyFor(cc) : base);
  const rate = cur === base ? 1 : fx.chargeRate(cur);
  return rate ? { cur, rate } : { cur: base, rate: 1 };
}

/**
 * The shop price of one unit: `base` (sale currency) charm-priced in the customer's currency.
 * Returns { price (sale currency, 6 decimals), local, cur }.
 */
function shopPrice(l, s, cc, base, chosen) {
  base = Number(base);
  const { cur, rate } = currencyOf(cc, chosen);
  if (!ON() || !(base > 0)) return { price: base, local: cents(base * rate), cur };
  const local = charm(cents(base * rate), floorOf(l, s, cc) * rate);
  if (Math.abs(local - cents(base * rate)) < 0.001) return { price: base, local, cur };
  return { price: Math.round((local / rate) * 1e6) / 1e6, local, cur };
}

module.exports = { charm, shopPrice, floorOf, currencyOf, endsWell, ON };
