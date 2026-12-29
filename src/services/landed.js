// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Landed cost and Kinan's prices. Every product Kinan sells itself that ships straight from a supplier (AliExpress, CJ,
 * Banggood) has an ALL-INCLUSIVE price for the customer's country: Kinan keeps a net margin of what the customer pays
 * (AliExpress 10%, CJ and Banggood 5%) after every cost:
 *   • the supplier's price (cost_sale) and, for AliExpress, the supplier's shipping (AliExpress charges it apart)
 *   • import duty and consumption tax (VAT / GST / sales tax) of the destination, and per-line / per-parcel customs fees
 *     (taxes.js — one profile per country: EU €3 per item line ≤ €150, UK VAT with the £135 duty relief, US duty, …)
 *   • card + currency-conversion fees (PAYMENT_FEE_PCT of the price + PAYMENT_FEE_FIXED per order)
 *
 *   price = (costs + fixed duties and fees) ÷ ((1 − duty %) ÷ (1 + tax %) − card fee % − margin)
 *
 * Duty is worked out on the customs value (the price without tax), tax on the whole price, so both are covered.
 * A product page shows the price of one unit sent on its own. At checkout the cart is grouped into the parcels it really
 * ships in (consolidate): fees counted once per parcel, EU duty once per item line, the card's fixed fee once per order,
 * and value thresholds per parcel — what that saves goes back to the customer, what it adds (a threshold crossed) is shown.
 *
 * Without a destination (stored option prices, eBay, partner catalogue) the price has no import taxes: the destination
 * adds its own. Sellers' own products are priced by the seller and keep the old EU import charge at checkout.
 *
 * Settings (Render → Environment): AE_NET_MARGIN_PCT (10, AliExpress), KINAN_NET_MARGIN_PCT (5, CJ and Banggood), PAYMENT_FEE_PCT (4 = card ~2.5% + conversion ~1.5%),
 * PAYMENT_FEE_FIXED (0.35), EU_DUTY_EUR (3), EU_IMPORT_HANDLING (2.55, sellers' AliExpress parcels), AE_DEFAULT_SHIP (2.5).
 */
const db = require('../db');

const money = (v) => Math.round(Number(v) * 100) / 100;
const list = (v) => (Array.isArray(v) ? v : []);
const env = (k, d) => { const v = Number(process.env[k]); return Number.isFinite(v) && process.env[k] !== '' && process.env[k] != null ? v : d; };
const MARGIN = () => Math.min(60, Math.max(0, env('KINAN_NET_MARGIN_PCT', 5))) / 100;
const AE_MARGIN = () => Math.min(60, Math.max(0, env('AE_NET_MARGIN_PCT', 10))) / 100;
const FEE_PCT = () => Math.min(15, Math.max(0, env('PAYMENT_FEE_PCT', 4))) / 100;
const FEE_FIXED = () => Math.max(0, env('PAYMENT_FEE_FIXED', 0.35));
const DUTY_EUR = () => Math.max(0, env('EU_DUTY_EUR', 3));
const HANDLING = () => Math.max(0, env('EU_IMPORT_HANDLING', 2.55));
const AE_SHIP = () => Math.max(0, env('AE_DEFAULT_SHIP', 2.5));

// EU VAT (standard rates) — VAT is due on the €3 duty too
const VAT = { AT: 20, BE: 21, BG: 20, HR: 25, CY: 19, CZ: 21, DK: 25, EE: 24, FI: 25.5, FR: 20, DE: 19, GR: 24, HU: 27, IE: 23, IT: 22, LV: 21, LT: 21, LU: 17, MT: 18, NL: 21, PL: 23, PT: 23, RO: 21, SK: 23, SI: 22, ES: 21, SE: 25 };
const isEU = (cc) => Object.prototype.hasOwnProperty.call(VAT, String(cc || '').toUpperCase());

/** Euro → sale currency (USD) with today's rate (fallback 1.08). */
function eurToSale(eur) {
  try { const r = require('./fx').chargeRate('EUR'); if (r > 0) return eur / r; } catch { /* no rate yet */ }
  return eur * 1.08;
}

const supplierOf = (l) => (['cj', 'banggood'].includes(l.source) ? l.source : 'aliexpress');
/** Where the parcel leaves from (2-letter country): the option's warehouse if it has one, else the product's. */
function originOf(l, s = null) {
  const w = s ? require('./shipsFrom').originOfSku(s) : null; if (w) return w;
  if (l.source === 'cj') return String(l.cj_from || 'CN').toUpperCase();
  if (l.source === 'banggood') return String(l.bg_warehouse || 'CN').toUpperCase().slice(0, 2);
  return String(l.ae_from || l.sourcing?.from || 'CN').toUpperCase() || 'CN';
}
const isDirect = (l) => l && l.fulfillment === 'direct';

/** AliExpress shipping Kinan pays for one unit (charged by AliExpress apart from the price); the dearer of UK / EU when the country is not known. */
function aeShip(l, cc, sku = null) {
  if (!isDirect(l) || supplierOf(l) !== 'aliexpress') return 0;
  if (cc && sku && l.source === 'aliexpress') {
    const eligibility = require('./eligibility');
    const quote = eligibility.recordOf(l.id, cc, sku.mp_sku_id, 'ae_direct');
    const fee = quote?.fee;
    if (quote?.state === 'eligible' && quote.expires_at > Date.now()
        && quote.origin === originOf(l, sku)
        && quote.currency === String(require('../config').config.currency).toUpperCase()
        && typeof fee === 'number' && Number.isFinite(fee) && fee >= 0) return fee;
  }
  const so = l.sourcing || {};
  const gb = Number.isFinite(Number(so.gb_fee)) && so.gb_fee !== null ? Number(so.gb_fee) : null;
  const eu = Number.isFinite(Number(so.eu_fee)) && so.eu_fee !== null ? Number(so.eu_fee) : null;
  if (cc === 'GB' && gb !== null) return gb;
  if (cc && isEU(cc) && eu !== null) return eu;
  const known = [gb, eu].filter((x) => x !== null);
  return known.length ? Math.max(...known) : AE_SHIP();
}

/** What one unit costs Kinan before card fees (supplier price + AliExpress shipping). */
function unitCost(l, s, cc = null) { return money((Number(s.cost_sale) || 0) + aeShip(l, cc, s)); }

/** Kinan's own supplier-shipped product (all-inclusive prices); sellers price their own products. */
function isOwn(l) {
  if (!isDirect(l) || l.from_kinan) return false;
  try { return l.seller_id === require('./buyforme').systemSeller().id; } catch { return l.seller_id === 'sel_kinan'; }
}

/** Kinan's net margin on a product: AliExpress has its own; sellers' own products (they set the price) keep the general one. */
function marginOf(l) { return isDirect(l) && supplierOf(l) === 'aliexpress' && (l.from_kinan || isOwn(l)) ? AE_MARGIN() : MARGIN(); }

const TAXES = () => require('./taxes');
const sameCustoms = (a, b) => { a = String(a || '').toUpperCase(); b = String(b || '').toUpperCase(); return Boolean(a) && (a === b || (isEU(a) && isEU(b))); };
/**
 * The price a parcel to `cc` must reach so that, after duty, tax, fees and card fees, Kinan keeps `margin` of it.
 * units: [{ cost (one unit, sale currency), qty, line (item line key) }]. `fixed`: add the card's fixed fee (once per order).
 * Returns { price, duty, tax, fees, value, mode } — mode: 'flat' (EU €3 per line), 'ad_valorem', 'free' (under the threshold).
 */
function parcelPrice(units, cc, margin = MARGIN(), { fixed = true, origin = 'CN' } = {}) {
  let p = TAXES().profile(cc);
  // shipped from inside the destination's customs area (an EU warehouse to an EU address, UK to UK…): tax only, no customs
  if (sameCustoms(origin, cc)) p = { ...p, duty: 0, duty_free_upto: Infinity, flat_line: 0, fee_line: 0, fee_parcel: 0 };
  const lines = new Set(units.map((u) => u.line)).size;
  const goods = units.reduce((a, u) => a + (Number(u.cost) || 0) * (Number(u.qty) || 1), 0);
  const fees = p.fee_parcel + p.fee_line * lines + (fixed ? FEE_FIXED() : 0);
  const v = p.vat / 100;
  const k = (d) => Math.max(0.2, (1 - d) / (1 + v) - FEE_PCT() - margin);
  const done = (price, duty, mode) => ({ price, value: price / (1 + v), duty, tax: price * v / (1 + v), fees, mode, profile: p });
  if (p.flat_line > 0) {
    const flat = p.flat_line * lines;
    const price = (goods + fees + flat) / k(0);
    if (price / (1 + v) <= p.flat_line_upto + 1e-9) return done(price, flat, 'flat');
  } else {
    const price = (goods + fees) / k(0);
    if (price / (1 + v) <= p.duty_free_upto + 1e-9) return done(price, 0, 'free');
  }
  const price = (goods + fees) / k(p.duty / 100);
  return done(price, price / (1 + v) * p.duty / 100, 'ad_valorem');
}

/**
 * The lowest price that keeps the net margin after every cost (one unit on its own order). With a destination and
 * Kinan's own product: all-inclusive (duty, tax and customs fees of that country included).
 */
function minPrice(l, s, cc = null, { productOnly = false } = {}) {
  const cost = productOnly ? Number(s.cost_sale) || 0 : unitCost(l, s, cc);
  if (!(cost > 0)) return 0;
  if (cc && isOwn(l)) return money(parcelPrice([{ cost, qty: 1, line: l.id }], cc, marginOf(l), { origin: originOf(l, s) }).price);
  return money((cost + FEE_FIXED()) / Math.max(0.2, 1 - marginOf(l) - FEE_PCT()));
}
/** Kinan's shop price: the margin price, ending in .99 (never under it). */
function priceFor(l, s, cc = null, options) {
  const p = minPrice(l, s, cc, options);
  if (!p) return Number(s.price) || 0;
  let c = Math.ceil(p) - 0.01; if (c + 1e-9 < p) c += 1;
  return money(c);
}

/** The lowest price that loses nothing on one unit (no margin; duty and tax included for Kinan's own products): the checkout guard's line. */
function breakEven(l, s, cc = null) {
  const cost = unitCost(l, s, cc);
  if (!(cost > 0)) return 0;
  if (cc && isOwn(l)) return parcelPrice([{ cost, qty: 1, line: l.id }], cc, 0, { origin: originOf(l, s) }).price;
  return (cost + FEE_FIXED()) / (1 - FEE_PCT());
}

/** Net Kinan keeps on one line (price × qty) for a destination, after supplier, shipping, card fees and (own products) duty and tax. */
function netOf(l, s, price, qty = 1, cc = null) {
  const gross = price * qty;
  if (cc && isOwn(l)) {
    const p = TAXES().profile(cc); const tax = gross * p.vat / (100 + p.vat);
    const duty = parcelPrice([{ cost: unitCost(l, s, cc), qty, line: l.id }], cc, marginOf(l), { fixed: false, origin: originOf(l, s) });
    return money(gross * (1 - FEE_PCT()) - tax - duty.duty - duty.fees - unitCost(l, s, cc) * qty);
  }
  return money(gross * (1 - FEE_PCT()) - unitCost(l, s, cc) * qty);
}

/** The parcel a line ships in: one per AliExpress product (different AliExpress stores ship apart), one per CJ / Banggood warehouse. */
function parcelKey(l, s) {
  const sup = supplierOf(l);
  return sup === 'aliexpress' ? `ae:${l.id}:${originOf(l, s)}` : `${sup}:${originOf(l, s)}`;
}

/**
 * Consolidation for a cart of Kinan's own products going to `cc`: the lines grouped into the parcels they ship in, and
 * the difference between what those parcels really cost (fees once per parcel, EU duty once per item line, card fixed fee
 * once per order, thresholds per parcel) and what the one-unit prices assumed.
 * lines: [{ listing, sku, qty }]. Returns { adjustment (negative = the customer saves), parcels: [...] }.
 */
function consolidate(lines, cc) {
  cc = String(cc || '').toUpperCase();
  const own = lines.filter((x) => x.listing && x.sku && isOwn(x.listing) && Number(x.sku.cost_sale) > 0);
  if (!cc || !own.length) return { adjustment: 0, parcels: [] };
  let single = 0;
  const groups = new Map();
  for (const x of own) {
    const cost = unitCost(x.listing, x.sku, cc); const qty = Math.max(1, Math.floor(Number(x.qty) || 1));
    const origin = originOf(x.listing, x.sku);
    single += parcelPrice([{ cost, qty: 1, line: x.listing.id }], cc, marginOf(x.listing), { origin }).price * qty;
    const key = parcelKey(x.listing, x.sku);
    if (!groups.has(key)) groups.set(key, { origin, margin: marginOf(x.listing), units: [] }) /* a parcel has one supplier, so one margin */;
    groups.get(key).units.push({ cost, qty, line: x.listing.id });
  }
  let real = 0; let first = true; const parcels = [];
  for (const [key, { origin, margin, units }] of groups) {
    const r = parcelPrice(units, cc, margin, { fixed: first, origin }); first = false;
    real += r.price;
    const nLines = new Set(units.map((u) => u.line)).size;
    parcels.push({ key: key.split(':')[0], items: units.reduce((a, u) => a + u.qty, 0), lines: nLines, mode: r.mode, duty: money(r.duty), tax: money(r.tax), fees: money(r.fees),
      handling: money((Number(r.profile.fee_parcel) || 0) + (Number(r.profile.fee_line) || 0) * nLines) });
  }
  return { adjustment: money(real - single), parcels, tax_status: TAXES().profile(cc).status };
}

/**
 * EU import charges for sellers' supplier-shipped products in a cart going to `cc` (Kinan's own products include them in
 * the price): €3 duty + VAT on it for every product line that ships from outside the EU, and AliExpress's handling fee
 * once per AliExpress parcel. Charged at cost (plus the card fee on it).
 */
function importCharges(items, cc) {
  cc = String(cc || '').toUpperCase();
  if (!isEU(cc)) return { fee: 0, lines: 0 };
  const lines = new Set(); const aeParcels = new Set();
  for (const it of items) {
    const l = db.listings.get(it.listing_id);
    if (!isDirect(l) || isOwn(l)) continue; // Kinan's own products: duty and tax are in the price (consolidate)
    let s = null;
    if (it.mp_sku_id !== undefined) { s = list(l.skus).find((x) => x.mp_sku_id === it.mp_sku_id) || list(l.skus).find((x) => x.mp_sku_id === require('./publicIds').skuIn(l, it.mp_sku_id)) || null; }
    if (s) s = require('./shipsFrom').pick(l, s, cc, Number(it.qty) || 1);
    else if (require('./shipsFrom').applies(l)) s = require('./shipsFrom').pick(l, require('./shipsFrom').visibleSkus(l)[0], cc, Number(it.qty) || 1);
    if (isEU(originOf(l, s))) continue;
    lines.add(`${l.id}`);
    if (supplierOf(l) === 'aliexpress') aeParcels.add(l.seller_id); // one AliExpress order per shop
  }
  if (!lines.size) return { fee: 0, lines: 0 };
  const duty = eurToSale(DUTY_EUR() * (1 + VAT[cc] / 100)) * lines.size;
  const handling = HANDLING() * aeParcels.size;
  return { fee: money((duty + handling) / (1 - FEE_PCT())), lines: lines.size, duty: money(duty), handling: money(handling), vat_pct: VAT[cc] };
}

/**
 * Before taking a customer's money: lines whose price does not cover their real cost to this country.
 * Kinan's own products are repriced on the spot; sellers' products are refused (the seller sets the price).
 * Warehouse items count when Kinan pays the supplier (bought by hand, or with Kinan's Taobao account) and the cost is known.
 * International shipping is charged apart and is not part of this check.
 */
function guard(lines, cc) {
  const kinan = require('./buyforme').systemSeller().id;
  const out = [];
  const kinanBuysTaobao = require('../taobao/sellerAuth').platformConnected();
  const units = lines.reduce((a, x) => a + (Number(x.qty) || 1), 0);
  for (const ln of lines) {
    const l = db.listings.get(ln.listing_id); if (!l) continue;
    if (!ln.direct) {
      const { cnyRate } = require('../config').config;
      if (!(ln.manual || kinanBuysTaobao) || !(Number(ln.cost_cny) > 0) || !(cnyRate > 0)) continue;
      // the card's fixed fee is paid once per order, so it is shared by all units
      const need = (Number(ln.cost_cny) / cnyRate + FEE_FIXED() / units) / (1 - FEE_PCT());
      // never "own": repriceKinan only knows supplier-shipped products
      if (ln.price + 1e-9 < need) out.push({ line: ln, listing: l, need: Math.ceil(need * 100 - 1e-9) / 100, own: false });
      continue;
    }
    const s = list(l.skus).find((x) => x.mp_sku_id === ln.mp_sku_id); if (!s || !(Number(s.cost_sale) > 0)) continue;
    if (ln.seller_cost != null && l.from_kinan) continue; // a Kinan-catalogue copy: the seller pays the Kinan price
    const need = breakEven(l, s, cc);
    if (ln.price + 1e-9 >= need) continue;
    out.push({ line: ln, listing: l, sku: s, need: money(need), own: l.seller_id === kinan });
  }
  return out;
}

/** Reprice Kinan's own supplier products (all, or the given ids) to the margin price. Returns how many changed. */
function repriceKinan({ ids = null, dry = false } = {}) {
  const kinan = require('./buyforme').systemSeller().id;
  let changed = 0; let up = 0; let down = 0; const samples = [];
  for (const l of db.listings.peek((x) => x.seller_id === kinan && isDirect(x) && (!ids || ids.includes(x.id)))) {
    let touched = false;
    // every warehouse copy of an option ("Ships From") gets the price of the dearest copy that can ship: the margin holds
    // whichever ships. A sold-out copy keeps an old cost and is never sent, so it does not count while another has stock.
    const SF = require('./shipsFrom'); const groupMax = new Map();
    if (SF.applies(l)) for (const [k, sibs] of SF.groups(l)) {
      const priced = sibs.filter((x) => Number(x.cost_sale) > 0); const stocked = priced.filter((x) => Number(x.stock) > 0);
      groupMax.set(k, Math.max(...(stocked.length ? stocked : priced).map((x) => priceFor(l, x)), 0));
    }
    const skus = list(l.skus).map((s) => {
      if (!(Number(s.cost_sale) > 0)) return s;
      const p = groupMax.size ? (groupMax.get(SF.split(s).props) || priceFor(l, s)) : priceFor(l, s);
      if (Math.abs(p - (Number(s.price) || 0)) < 0.01) return s;
      touched = true; if (p > s.price) up++; else down++;
      if (samples.length < 8) samples.push({ id: l.id, title: String(l.title).slice(0, 50), was: s.price, now: p, cost: s.cost_sale, ship: aeShip(l) });
      return { ...s, price: p };
    });
    if (touched) { changed++; if (!dry) db.listings.update(l.id, { skus, priced_at: Date.now(), price_rule: `net ${Math.round(marginOf(l) * 100)}% (taxes added per country)` }); }
  }
  return { changed, sku_up: up, sku_down: down, samples, rule: rules() };
}

/** Kinan's live AliExpress products whose recorded costs deserve a look, for the log (the database takes no outside connections). */
function costCheck(top = 8) {
  const SF = require('./shipsFrom'); const out = { products: 0, paid_shipping: 0, tax_in_cost: 0, tax_unknown: 0, warehouse_gap: 0 }; const rows = [];
  for (const l of db.listings.peek((x) => x.status === 'active' && x.source === 'aliexpress' && isOwn(x))) {
    const skus = list(l.skus).filter((s) => Number(s.stock) > 0 && Number(s.cost_sale) > 0); if (!skus.length) continue;
    const ship = aeShip(l); const costs = skus.map((s) => Number(s.cost_sale)); const low = Math.min(...costs);
    const gap = SF.applies(l) ? Math.max(1, ...[...SF.groups(l).values()].map((g) => g.filter((s) => skus.includes(s)).map((s) => Number(s.cost_sale))).filter((c) => c.length > 1).map((c) => Math.max(...c) / Math.min(...c))) : 1;
    out.products++; if (ship > 0) out.paid_shipping++;
    if (skus.some((s) => s.cost_tax_included === true)) out.tax_in_cost++; else if (skus.some((s) => s.cost_tax_included === undefined)) out.tax_unknown++;
    if (gap >= 1.5) out.warehouse_gap++;
    rows.push({ id: l.id, cost: low, ship, gap: Math.round(gap * 10) / 10, price: Math.min(...skus.map((s) => Number(s.price) || 0)), score: Math.max(ship / low, gap - 1) });
  }
  return { ...out, look_at: rows.filter((r) => r.score >= 0.5).sort((a, b) => b.score - a.score).slice(0, top).map(({ score, ...r }) => r) };
}

function rules() {
  return { net_margin_pct: Math.round(MARGIN() * 100), ae_net_margin_pct: Math.round(AE_MARGIN() * 100), card_fee_pct: Math.round(FEE_PCT() * 1000) / 10, card_fee_fixed: FEE_FIXED(), eu_duty_eur: DUTY_EUR(), eu_handling_per_ae_parcel: HANDLING(), ae_default_ship: AE_SHIP() };
}

module.exports = { minPrice, priceFor, breakEven, unitCost, aeShip, netOf, importCharges, guard, repriceKinan, costCheck, rules, isEU, originOf, VAT, isOwn, marginOf, parcelKey, parcelPrice, consolidate };
