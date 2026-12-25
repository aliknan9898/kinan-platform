// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Volumetric weight, KINAN branded repackaging (VAS) and the checkout DDP shipping estimator.

   calculateChargeableWeight   volumetricKg = L×W×H / divisor; chargeableKg = ceil(max(actual, volumetric) / step) × step.
                               Computed in whole grams (BigInt): in floating point the same formula returns values such as
                               0.15000000000000002 kg (217 of the 600 steps up to 30 kg), which would then leak into prices.
   optimizeRepackaging         strips 22% supplier packaging volume, picks the cheapest KINAN carton/mailer that fits
                               (10% protective-wrap buffer, rotation allowed), adds 0.18 kg tare and the branded inserts,
                               and prices it on the rate card.
   estimateCheckoutShipping    the same, from cart lines, so checkout can charge DDP shipping up front.
   Packaging stock             checked when a box is packed (consolidation.packGroup), decremented when it is dispatched
                               (consumePackagingOnDispatch); low stock raises an admin alert after the commit.

   NOT wired into checkout or the warehouse screens yet (owner approval required). */
'use strict';
const { scaled, fixed, volumetricGrams, chargeableGrams, quotePackage } = require('../../erp/calc');

const CARTON_SKUS = ['PKG-KINAN-BAG-M', 'PKG-KINAN-BOX-S', 'PKG-KINAN-BOX-L'];
const INSERT_SKUS = { card: 'PKG-KINAN-CARD', sticker: 'PKG-KINAN-STICKER' };
const DEFAULTS = Object.freeze({
  divisor: 8000, stepKg: 0.05, stripRatio: 0.78, wrapBuffer: 0.10, tareKg: 0.18, warehouseCode: 'SFC-Y7422'
});
const fail = (code, message, status = 400, details) => Object.assign(new Error(message), { code, status, ...(details ? { details } : {}) });
let log = console;
function setLogger(l) { log = l || console; }

// ---------------------------------------------------------------------------------------------------------------
// 1. Chargeable weight
// ---------------------------------------------------------------------------------------------------------------

function calculateChargeableWeight({ lengthCm, widthCm, heightCm, actualWeightKg, divisor = DEFAULTS.divisor, stepKg = DEFAULTS.stepKg }) {
  const stepMg = scaled(stepKg, 6, 'stepKg');
  if (stepMg <= 0n || stepMg % 1000n !== 0n) throw fail('ERP_BAD_STEP', 'stepKg must be a positive multiple of 0.001 kg');
  const stepG = stepMg / 1000n;
  const actualG = scaled(actualWeightKg, 3, 'actualWeightKg');
  const volG = volumetricGrams(lengthCm, widthCm, heightCm, divisor);   // rounded UP to the gram
  const chargeG = chargeableGrams(actualG, volG, stepKg);
  return {
    volumetricKg: Number(fixed(volG, 3)),
    actualKg: Number(fixed(actualG, 3)),
    chargeableKg: Number(fixed(chargeG, 3)),
    billedBy: volG > actualG ? 'VOLUMETRIC' : 'ACTUAL',
    divisor: Number(divisor), stepKg: Number(fixed(stepG, 3))
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Branded repackaging optimizer
// ---------------------------------------------------------------------------------------------------------------

const sortDesc = (d) => [...d].sort((a, b) => b - a);
const EPS = 1e-9;

/** Normalise cart / parcel items: [{ lengthCm, widthCm, heightCm, weightKg, qty }]. */
function normaliseItems(items) {
  if (!Array.isArray(items) || !items.length) throw fail('ERP_BAD_INPUT', 'at least one item is required');
  return items.map((it, i) => {
    const d = [it.lengthCm, it.widthCm, it.heightCm].map(Number);
    const w = Number(it.weightKg ?? it.actualWeightKg);
    const qty = it.qty === undefined ? 1 : Number(it.qty);
    if (d.some((x) => !(x > 0)) || !(w > 0) || !Number.isInteger(qty) || qty < 1) {
      throw fail('ERP_ITEM_DIMENSIONS_MISSING', `item ${i + 1}${it.listing_id ? ` (${it.listing_id})` : ''} needs length, width, height (cm), weight (kg) and a whole qty`, 422);
    }
    return { ...it, dims: d, weightKg: w, qty };
  });
}

/**
 * Which carton holds these items? Pure. A carton fits when:
 *   - every item, after stripping supplier packaging (each side × ∛stripRatio) and adding the wrap buffer (× 1.10),
 *     fits inside the carton in some orientation (sorted sides compared);
 *   - the stripped volume of everything × 1.10 fits in the carton volume;
 *   - items + tare do not exceed the carton's max weight.
 */
function cartonFit(items, carton, o) {
  const c = sortDesc([carton.l_cm, carton.w_cm, carton.h_cm].map(Number));
  if (c.some((x) => !(x > 0))) return { fits: false, reason: 'flat item, not a carton' };
  const side = Math.cbrt(o.stripRatio) * (1 + o.wrapBuffer);
  for (const it of items) {
    const s = sortDesc(it.dims.map((x) => x * side));
    if (s.some((x, i) => x > c[i] + EPS)) return { fits: false, reason: `an item (${it.dims.join('×')} cm) does not fit` };
  }
  const strippedCm3 = items.reduce((a, it) => a + it.dims[0] * it.dims[1] * it.dims[2] * o.stripRatio * it.qty, 0);
  if (strippedCm3 * (1 + o.wrapBuffer) > c[0] * c[1] * c[2] + EPS) return { fits: false, reason: 'not enough volume' };
  const kg = items.reduce((a, it) => a + it.weightKg * it.qty, 0) + o.tareKg;
  if (kg > Number(carton.max_weight_kg) + EPS) return { fits: false, reason: `too heavy (${kg.toFixed(3)} kg > ${carton.max_weight_kg} kg)` };
  return { fits: true, strippedCm3 };
}

/**
 * Choose the cheapest KINAN carton/mailer for the items and price the whole box. Pure.
 *   items      supplier-packed items [{ lengthCm, widthCm, heightCm, weightKg, qty }]
 *   catalog    packaging_materials_inventory rows (cartons and inserts)
 *   rateCard   shipping_rate_cards row
 *   options    { parcelCount (inbound supplier parcels, default 1), includeCard = true, includeSticker = true,
 *                fxUsdToGbp, stripRatio, wrapBuffer, tareKg }
 * Cost (USD) = base_fee + chargeableKg × per_kg_rate + repack fee (+ box fee when 2+ parcels) + branded packaging.
 */
function optimizeRepackaging(items, { catalog, rateCard, ...options } = {}) {
  const o = { ...DEFAULTS, parcelCount: 1, includeCard: true, includeSticker: true, ...options };
  const list = normaliseItems(items);
  if (!rateCard) throw fail('ERP_NO_RATE_CARD', 'no rate card');
  const bySku = new Map((catalog || []).map((r) => [r.sku, r]));
  const inserts = [o.includeCard && INSERT_SKUS.card, o.includeSticker && INSERT_SKUS.sticker].filter(Boolean).map((sku) => {
    const r = bySku.get(sku);
    if (!r) throw fail('ERP_PACKAGING_UNKNOWN', `${sku} is not in the packaging catalogue (disable it or add it)`, 409);
    return { sku, qty: 1, unit_cost_usd: r.unit_cost_usd, role: 'INSERT' };
  });
  const insertCost = inserts.reduce((a, x) => a + scaled(x.unit_cost_usd, 4), 0n);
  const itemsKg = list.reduce((a, it) => a + scaled(it.weightKg, 3) * BigInt(it.qty), 0n);
  const actualKg = fixed(itemsKg + scaled(o.tareKg, 3), 3);

  const rejected = []; const options_ = [];
  for (const sku of CARTON_SKUS) {
    const carton = bySku.get(sku);
    if (!carton) { rejected.push({ sku, reason: 'not in catalogue' }); continue; }
    const fit = cartonFit(list, carton, o);
    if (!fit.fits) { rejected.push({ sku, reason: fit.reason }); continue; }
    const q = quotePackage({ card: rateCard, dims: { l: carton.l_cm, w: carton.w_cm, h: carton.h_cm }, actualWeightKg: actualKg,
      parcelCount: o.parcelCount, packagingCostUsd: fixed(scaled(carton.unit_cost_usd, 4) + insertCost, 4), fxUsdToGbp: o.fxUsdToGbp ?? '1' });
    options_.push({ carton, q, cm3: Number(carton.l_cm) * Number(carton.w_cm) * Number(carton.h_cm), strippedCm3: fit.strippedCm3 });
  }
  if (!options_.length) throw fail('ERP_NO_CARTON_FITS', 'no KINAN carton fits these items: split the shipment or pack by hand', 422, { rejected });
  options_.sort((a, b) => Number(scaled(a.q.total_usd, 4) - scaled(b.q.total_usd, 4)) || a.cm3 - b.cm3);
  const best = options_[0];
  const w = calculateChargeableWeight({ lengthCm: best.carton.l_cm, widthCm: best.carton.w_cm, heightCm: best.carton.h_cm, actualWeightKg: actualKg, divisor: rateCard.volumetric_divisor, stepKg: rateCard.weight_step_kg });
  return {
    carton_sku: best.carton.sku,
    carton_dims_cm: { l: Number(best.carton.l_cm), w: Number(best.carton.w_cm), h: Number(best.carton.h_cm) },
    materials: [{ sku: best.carton.sku, qty: 1, unit_cost_usd: fixed(scaled(best.carton.unit_cost_usd, 4), 4), role: 'CARTON' },
      ...inserts.map((x) => ({ ...x, unit_cost_usd: fixed(scaled(x.unit_cost_usd, 4), 4) }))],
    stripped_volume_cm3: Math.round(best.strippedCm3),
    actual_weight_kg: w.actualKg, volumetric_weight_kg: w.volumetricKg, chargeable_weight_kg: w.chargeableKg, billed_by: w.billedBy,
    cost_usd: {
      shipping: best.q.shipping_cost_usd,                     // base_fee + chargeable × per_kg
      repack: best.q.repack_total_fee_usd,                    // repack per parcel (+ consolidation box fee)
      branded_packaging: best.q.packaging_cost_usd,           // carton + card + sticker
      total: best.q.total_usd
    },
    ...(o.fxUsdToGbp ? { total_gbp: best.q.total_logistics_cost_gbp, fx_usd_to_gbp: best.q.fx_usd_to_gbp } : {}),
    alternatives: options_.slice(1).map((x) => ({ carton_sku: x.carton.sku, total_usd: x.q.total_usd })),
    rejected
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Checkout estimator
// ---------------------------------------------------------------------------------------------------------------

/** Dimensions of a cart line: explicit on the line, else the listing's SKU, else the listing (length_cm, width_cm, height_cm, weight_kg). */
function itemFromCart(line, getListing) {
  if (line.lengthCm && line.widthCm && line.heightCm && (line.weightKg || line.actualWeightKg)) return line;
  const l = line.listing_id && getListing ? getListing(line.listing_id) : null;
  const sku = l?.skus?.find((s) => s.mp_sku_id === line.mp_sku_id) || {};
  const pick = (k) => sku[k] ?? l?.[k];
  return { ...line, lengthCm: pick('length_cm'), widthCm: pick('width_cm'), heightCm: pick('height_cm'), weightKg: pick('weight_kg') };
}

/**
 * Pure core of the estimator: price the cart on every active rate card for the destination and keep the cheapest.
 * Throws ERP_ITEM_DIMENSIONS_MISSING (with the lines) when any item lacks size or weight, so checkout falls back to
 * its current shipping quote instead of under-charging.
 */
function estimateFromData(cartItems, destinationCountry, { catalog, rateCards, fxUsdToGbp, getListing, parcelCount, includeCard = true, includeSticker = true }) {
  const country = String(destinationCountry || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw fail('ERP_BAD_INPUT', 'destinationCountry must be an ISO country code');
  const items = (cartItems || []).map((x) => itemFromCart(x, getListing));
  const missing = items.filter((it) => ![it.lengthCm, it.widthCm, it.heightCm, it.weightKg ?? it.actualWeightKg].every((v) => Number(v) > 0));
  if (missing.length) throw fail('ERP_ITEM_DIMENSIONS_MISSING', `${missing.length} cart item(s) have no size or weight`, 422, { lines: missing.map((m) => m.listing_id || null) });
  const cards = (rateCards || []).filter((c) => c.active !== false && c.destination_country === country);
  if (!cards.length) throw fail('ERP_NO_RATE_CARD', `no active rate card for ${country}`, 409);
  // Default parcel count: one supplier parcel per seller (or per line when no seller is given).
  const parcels = parcelCount ?? new Set(items.map((it, i) => it.seller_id || `line${i}`)).size;
  const quotes = []; const errors = [];
  for (const card of cards) {
    try { quotes.push({ card, r: optimizeRepackaging(items, { catalog, rateCard: card, parcelCount: parcels, fxUsdToGbp, includeCard, includeSticker }) }); } catch (e) { errors.push({ carrier: card.carrier_code, service: card.service_code, code: e.code, message: e.message }); }
  }
  if (!quotes.length) throw fail(errors[0]?.code || 'ERP_NO_CARTON_FITS', errors[0]?.message || 'cannot pack this cart', 422, { errors });
  quotes.sort((a, b) => Number(scaled(a.r.cost_usd.total, 4) - scaled(b.r.cost_usd.total, 4)));
  const { card, r } = quotes[0];
  return {
    destination_country: country, carrier_code: card.carrier_code, service_code: card.service_code, parcel_count: parcels,
    shipping_usd: r.cost_usd.total, shipping_gbp: r.total_gbp ?? null, ddp: true,
    package: { carton_sku: r.carton_sku, actual_weight_kg: r.actual_weight_kg, volumetric_weight_kg: r.volumetric_weight_kg, chargeable_weight_kg: r.chargeable_weight_kg, billed_by: r.billed_by },
    breakdown_usd: r.cost_usd,
    other_services: quotes.slice(1).map((x) => ({ carrier_code: x.card.carrier_code, service_code: x.card.service_code, shipping_usd: x.r.cost_usd.total })),
    unavailable: errors
  };
}

/**
 * estimateCheckoutShipping(cartItems, destinationCountry[, options]) → DDP shipping for kinan.shop checkout.
 * Reads the active rate cards and the KINAN packaging catalogue from PostgreSQL (ERP_ENABLED=1); options may supply
 * them instead (tests, previews). fxUsdToGbp gives the GBP price; otherwise the USD price only.
 */
async function estimateCheckoutShipping(cartItems, destinationCountry, options = {}) {
  let { catalog, rateCards } = options;
  if (!catalog || !rateCards) {
    const erp = require('../../erp/pg');
    ({ catalog, rateCards } = await erp.tx(async (c) => ({
      catalog: catalog || await loadPackagingCatalog(c, options.warehouseCode),
      rateCards: rateCards || (await c.query('SELECT * FROM shipping_rate_cards WHERE active AND destination_country = $1', [String(destinationCountry || '').toUpperCase()])).rows
    })));
  }
  const getListing = options.getListing || ((id) => require('../../db').listings.get(id));
  return estimateFromData(cartItems, destinationCountry, { ...options, catalog, rateCards, getListing });
}

// ---------------------------------------------------------------------------------------------------------------
// 4. Packaging stock: checked at pack time, decremented at dispatch, admin alert on low stock
// ---------------------------------------------------------------------------------------------------------------

/** KINAN packaging catalogue at a warehouse, with the quantity already promised to packed-but-not-dispatched boxes. */
async function loadPackagingCatalog(client, warehouseCode = DEFAULTS.warehouseCode) {
  const { rows } = await client.query(
    `SELECT i.*, COALESCE(p.pending, 0)::int AS pending_qty, (i.stock_qty - COALESCE(p.pending, 0))::int AS available_qty
       FROM packaging_materials_inventory i
       LEFT JOIN (SELECT sku, warehouse_code, SUM(qty) AS pending FROM outbound_package_materials WHERE consumed_at IS NULL GROUP BY 1, 2) p
              ON p.sku = i.sku AND p.warehouse_code = i.warehouse_code
      WHERE i.warehouse_code = $1 AND i.sku LIKE 'PKG-KINAN-%'`, [warehouseCode]);
  return rows;
}

/**
 * At pack time: lock the carton and inserts, check availability (stock − already promised), and return the bill of
 * materials. A missing or out-of-stock carton blocks packing; a missing insert (card/sticker) is skipped with a warning.
 */
async function reservePackaging(client, { cartonSku, warehouseCode = DEFAULTS.warehouseCode, actualWeightKg, includeCard = true, includeSticker = true }) {
  const skus = [cartonSku, includeCard && INSERT_SKUS.card, includeSticker && INSERT_SKUS.sticker].filter(Boolean);
  const { rows } = await client.query(
    `SELECT i.*, i.stock_qty - COALESCE((SELECT SUM(qty) FROM outbound_package_materials m
                                          WHERE m.sku = i.sku AND m.warehouse_code = i.warehouse_code AND m.consumed_at IS NULL), 0) AS available_qty
       FROM packaging_materials_inventory i WHERE i.warehouse_code = $1 AND i.sku = ANY($2) FOR UPDATE`, [warehouseCode, skus]);
  const bySku = new Map(rows.map((r) => [r.sku, r]));
  const carton = bySku.get(cartonSku);
  if (!carton) throw fail('ERP_PACKAGING_UNKNOWN', `packaging ${cartonSku} is not stocked at ${warehouseCode}`, 409);
  if (Number(carton.available_qty) < 1) throw fail('ERP_PACKAGING_OUT_OF_STOCK', `${cartonSku} is out of stock at ${warehouseCode}`, 409);
  if (scaled(actualWeightKg, 3) > scaled(carton.max_weight_kg, 3)) throw fail('ERP_PACKAGING_TOO_SMALL', `${cartonSku} holds at most ${carton.max_weight_kg} kg`, 409);
  const materials = [{ sku: cartonSku, qty: 1, unit_cost_usd: carton.unit_cost_usd, role: 'CARTON' }];
  const warnings = [];
  for (const sku of skus.slice(1)) {
    const r = bySku.get(sku);
    if (!r || Number(r.available_qty) < 1) { warnings.push(`${sku} ${r ? 'is out of stock' : 'is not stocked'} at ${warehouseCode}: box packed without it`); continue; }
    materials.push({ sku, qty: 1, unit_cost_usd: r.unit_cost_usd, role: 'INSERT' });
  }
  for (const w of warnings) log.warn(`[packaging] ${w}`);
  return { materials, warnings, packaging_cost_usd: fixed(materials.reduce((a, m) => a + scaled(m.unit_cost_usd, 4) * BigInt(m.qty), 0n), 4) };
}

/** Store the bill of materials of a packed box. */
async function recordPackageMaterials(client, packageId, warehouseCode, materials) {
  for (const m of materials) {
    await client.query(
      `INSERT INTO outbound_package_materials (package_id, sku, warehouse_code, qty, unit_cost_usd, role) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (package_id, sku) DO NOTHING`, [packageId, m.sku, warehouseCode, m.qty, String(m.unit_cost_usd), m.role]);
  }
}

/**
 * At dispatch (inside the same transaction): decrement stock for every material of the box, once.
 * The box has physically left, so dispatch is never blocked by the stock record: a shortfall is clamped at 0,
 * stored in short_qty and raised as a critical alert (the stock count needs correcting).
 * Returns the alerts; send them AFTER the commit (sendStockAlerts), so a rolled-back dispatch alerts nobody.
 */
async function consumePackagingOnDispatch(client, packageId) {
  const { rows } = await client.query(
    `SELECT m.sku, m.warehouse_code, m.qty, i.stock_qty, i.low_stock_threshold
       FROM outbound_package_materials m JOIN packaging_materials_inventory i ON i.sku = m.sku AND i.warehouse_code = m.warehouse_code
      WHERE m.package_id = $1 AND m.consumed_at IS NULL ORDER BY m.sku FOR UPDATE OF m, i`, [packageId]);
  const alerts = []; const consumed = [];
  for (const r of rows) {
    const short = Math.max(0, r.qty - r.stock_qty);
    const left = Math.max(0, r.stock_qty - r.qty);
    await client.query('UPDATE packaging_materials_inventory SET stock_qty = $3 WHERE sku = $1 AND warehouse_code = $2', [r.sku, r.warehouse_code, left]);
    await client.query('UPDATE outbound_package_materials SET consumed_at = now(), short_qty = $3 WHERE package_id = $1 AND sku = $2', [packageId, r.sku, short]);
    consumed.push({ sku: r.sku, qty: r.qty, stock_left: left });
    if (short > 0) alerts.push({ level: 'critical', sku: r.sku, warehouse_code: r.warehouse_code, stock_qty: left, threshold: r.low_stock_threshold, message: `${r.sku} at ${r.warehouse_code}: stock record was ${short} unit(s) short at dispatch — recount it` });
    else if (left <= r.low_stock_threshold) alerts.push({ level: 'warning', sku: r.sku, warehouse_code: r.warehouse_code, stock_qty: left, threshold: r.low_stock_threshold, message: `${r.sku} at ${r.warehouse_code} is low: ${left} left (threshold ${r.low_stock_threshold})` });
  }
  return { consumed, alerts };
}

/** Admin alert (Telegram, when linked) for low or short packaging stock. Never throws. */
async function sendStockAlerts(alerts, notify = null) {
  const send = notify || ((a) => { const push = require('../../push'); if (push.tgOn && push.tgOn()) push.telegram(`📦 ${a.level === 'critical' ? '‼️ ' : ''}${a.message}`); });
  for (const a of alerts || []) {
    log.warn(`[packaging] ${a.message}`);
    try { await send(a); } catch (e) { log.warn(`[packaging] alert not sent: ${e.message}`); }
  }
  return (alerts || []).length;
}

/** Dispatch a packed group (one transaction), then send any stock alerts once it has committed. */
async function dispatchPackage({ groupId, carrierOrderId, trackingNo }, { notify } = {}) {
  const erp = require('../../erp/pg');
  const { markDispatched } = require('../../erp/consolidation');
  const r = await erp.tx((c) => markDispatched(c, { groupId, carrierOrderId, trackingNo }));
  await sendStockAlerts(r.stock_alerts, notify);
  return r;
}

module.exports = {
  DEFAULTS, CARTON_SKUS, INSERT_SKUS, setLogger,
  calculateChargeableWeight, optimizeRepackaging, cartonFit, estimateFromData, estimateCheckoutShipping,
  loadPackagingCatalog, reservePackaging, recordPackageMaterials, consumePackagingOnDispatch, sendStockAlerts, dispatchPackage
};
