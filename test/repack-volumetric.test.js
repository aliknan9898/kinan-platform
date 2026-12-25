// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Volumetric weight, branded repackaging and the checkout estimator (src/services/shipping/repackAndVolumetricEngine.js).
   Part 1 — unit tests, no database. Part 2 — real PostgreSQL (KINAN_TEST_PG=1): stock at pack and dispatch, alerts.
   Packaging sizes and prices here are illustrative test data, not SFC's real catalogue. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const E = require('../src/services/shipping/repackAndVolumetricEngine');

E.setLogger({ warn() {}, log() {}, error() {} });
const CATALOG = [
  { sku: 'PKG-KINAN-BAG-M', l_cm: 35, w_cm: 25, h_cm: 5, max_weight_kg: 2, unit_cost_usd: '0.15' },
  { sku: 'PKG-KINAN-BOX-S', l_cm: 25, w_cm: 20, h_cm: 10, max_weight_kg: 5, unit_cost_usd: '0.45' },
  { sku: 'PKG-KINAN-BOX-L', l_cm: 40, w_cm: 30, h_cm: 25, max_weight_kg: 15, unit_cost_usd: '1.10' },
  { sku: 'PKG-KINAN-CARD', l_cm: 15, w_cm: 10, h_cm: 0, max_weight_kg: 0.01, unit_cost_usd: '0.05' },
  { sku: 'PKG-KINAN-STICKER', l_cm: 5, w_cm: 5, h_cm: 0, max_weight_kg: 0.01, unit_cost_usd: '0.02' }
];
const SFC = { carrier_code: 'SFC', service_code: 'SFC-EUR-PLUS', destination_country: 'GB', active: true, volumetric_divisor: 8000, weight_step_kg: '0.050',
  base_fee_usd: '3.2000', per_kg_rate_usd: '9.5000', repack_fee_per_parcel_usd: '0.5000', consolidation_box_fee_usd: '1.0000' };
const FPX = { ...SFC, carrier_code: '4PX', service_code: '4PX-UK-DDP', base_fee_usd: '2.9000', per_kg_rate_usd: '10.2000' };

// ------------------------------------------------------------------ chargeable weight ---------------------------

test('bulky, light item: volumetric weight is billed', () => {
  // cushion 50×40×20 = 40,000 cm³ / 8000 = 5.000 kg volumetric vs 0.8 kg actual
  assert.deepStrictEqual(E.calculateChargeableWeight({ lengthCm: 50, widthCm: 40, heightCm: 20, actualWeightKg: 0.8 }),
    { volumetricKg: 5, actualKg: 0.8, chargeableKg: 5, billedBy: 'VOLUMETRIC', divisor: 8000, stepKg: 0.05 });
  // 33×22×11 = 7986 / 8000 = 0.99825 → 0.999 kg → next 50 g step: 1.00 kg
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 33, widthCm: 22, heightCm: 11, actualWeightKg: 0.3 }).chargeableKg, 1);
});

test('dense item: actual weight is billed, rounded up to the 50 g step', () => {
  // tool 10×10×5 = 500 / 8000 = 0.0625 kg volumetric vs 1.2 kg actual
  const r = E.calculateChargeableWeight({ lengthCm: 10, widthCm: 10, heightCm: 5, actualWeightKg: 1.2 });
  assert.deepStrictEqual([r.volumetricKg, r.chargeableKg, r.billedBy], [0.063, 1.2, 'ACTUAL']);
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 10, widthCm: 10, heightCm: 5, actualWeightKg: 1.23 }).chargeableKg, 1.25);
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 10, widthCm: 10, heightCm: 5, actualWeightKg: 1.201 }).chargeableKg, 1.25);
});

test('results are exact kilograms, with no floating-point noise', () => {
  assert.strictEqual(Math.ceil(0.15 / 0.05) * 0.05, 0.15000000000000002); // what the naive float formula gives
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 5, widthCm: 5, heightCm: 5, actualWeightKg: 0.15 }).chargeableKg, 0.15);
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 10, widthCm: 10, heightCm: 10, actualWeightKg: 0.1 }).chargeableKg, 0.15); // 0.125 kg volumetric
  for (let g = 50; g <= 30000; g += 50) {
    const kg = g / 1000;
    assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 1, widthCm: 1, heightCm: 1, actualWeightKg: kg }).chargeableKg, kg);
  }
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 20, widthCm: 20, heightCm: 10, actualWeightKg: 0.1 }).chargeableKg, 0.5); // 4000/8000 exactly
  assert.strictEqual(E.calculateChargeableWeight({ lengthCm: 20, widthCm: 20, heightCm: 10, actualWeightKg: 0.1, divisor: 5000 }).chargeableKg, 0.8);
  assert.throws(() => E.calculateChargeableWeight({ lengthCm: 1, widthCm: 1, heightCm: 1, actualWeightKg: 1, stepKg: 0.0005 }), { code: 'ERP_BAD_STEP' });
});

// ------------------------------------------------------------------ repackaging optimizer -----------------------

test('dense items: mailer chosen, billed on actual weight, full USD cost', () => {
  // tool 15×8×4, 1.5 kg + 0.18 tare = 1.68 kg. BAG-M 35×25×5 → 547 g volumetric < 1680 g → 1.70 kg chargeable.
  // shipping 3.20 + 9.50 × 1.70 = 19.35; repack 0.50; packaging bag 0.15 + card 0.05 + sticker 0.02 = 0.22 → 20.07
  const r = E.optimizeRepackaging([{ lengthCm: 15, widthCm: 8, heightCm: 4, weightKg: 1.5 }], { catalog: CATALOG, rateCard: SFC });
  assert.strictEqual(r.carton_sku, 'PKG-KINAN-BAG-M');
  assert.deepStrictEqual([r.actual_weight_kg, r.volumetric_weight_kg, r.chargeable_weight_kg, r.billed_by], [1.68, 0.547, 1.7, 'ACTUAL']);
  assert.deepStrictEqual(r.cost_usd, { shipping: '19.3500', repack: '0.5000', branded_packaging: '0.2200', total: '20.0700' });
  assert.deepStrictEqual(r.materials.map((m) => [m.sku, m.qty, m.role]), [['PKG-KINAN-BAG-M', 1, 'CARTON'], ['PKG-KINAN-CARD', 1, 'INSERT'], ['PKG-KINAN-STICKER', 1, 'INSERT']]);
  assert.deepStrictEqual(r.alternatives.map((a) => [a.carton_sku, a.total_usd]), [['PKG-KINAN-BOX-S', '20.3700'], ['PKG-KINAN-BOX-L', '40.4950']]);
});

test('bulky, light item: only the large box fits, billed on volumetric weight', () => {
  // plush 30×25×20, 0.4 kg. Sides × ∛0.78 × 1.10 = ×1.0125 → 30.4 × 25.3 × 20.3: too big for BAG-M (25.3 > 25) and BOX-S.
  // BOX-L 40×30×25 = 30,000 / 8000 = 3.75 kg volumetric vs 0.58 kg actual.
  // shipping 3.20 + 9.50 × 3.75 = 38.825; repack 0.50; packaging 1.10 + 0.07 = 1.17 → 40.495
  const r = E.optimizeRepackaging([{ lengthCm: 30, widthCm: 25, heightCm: 20, weightKg: 0.4 }], { catalog: CATALOG, rateCard: SFC, fxUsdToGbp: '0.79' });
  assert.strictEqual(r.carton_sku, 'PKG-KINAN-BOX-L');
  assert.deepStrictEqual([r.actual_weight_kg, r.volumetric_weight_kg, r.chargeable_weight_kg, r.billed_by], [0.58, 3.75, 3.75, 'VOLUMETRIC']);
  assert.strictEqual(r.cost_usd.total, '40.4950');
  assert.strictEqual(r.total_gbp, '31.99'); // 40.495 × 0.79 = 31.99105
  assert.deepStrictEqual(r.rejected.map((x) => x.sku), ['PKG-KINAN-BAG-M', 'PKG-KINAN-BOX-S']);
  assert.match(r.rejected[0].reason, /does not fit/);
});

test('stripping 22% supplier packaging lets two boxes share the small carton', () => {
  // 2 × (20×14×9 = 2520 cm³) = 5040 cm³. Stripped: 5040 × 0.78 × 1.10 = 4324 ≤ 5000 (BOX-S) → fits.
  const items = [{ lengthCm: 20, widthCm: 14, heightCm: 9, weightKg: 0.3, qty: 2 }];
  const stripped = E.optimizeRepackaging(items, { catalog: CATALOG, rateCard: SFC });
  assert.strictEqual(stripped.carton_sku, 'PKG-KINAN-BOX-S');
  assert.strictEqual(stripped.stripped_volume_cm3, 3931); // 5040 × 0.78
  // Without stripping: 5040 × 1.10 = 5544 > 5000 → the large box
  assert.strictEqual(E.optimizeRepackaging(items, { catalog: CATALOG, rateCard: SFC, stripRatio: 1 }).carton_sku, 'PKG-KINAN-BOX-L');
});

test('inserts can be disabled; consolidating 2 parcels adds the box fee', () => {
  const item = [{ lengthCm: 15, widthCm: 8, heightCm: 4, weightKg: 1.5 }];
  const plain = E.optimizeRepackaging(item, { catalog: CATALOG, rateCard: SFC, includeCard: false, includeSticker: false });
  assert.deepStrictEqual(plain.materials.map((m) => m.sku), ['PKG-KINAN-BAG-M']);
  assert.strictEqual(plain.cost_usd.total, '20.0000'); // 0.07 less
  const two = E.optimizeRepackaging(item, { catalog: CATALOG, rateCard: SFC, parcelCount: 2 });
  assert.strictEqual(two.cost_usd.repack, '2.0000');   // 2 × 0.50 + 1.00 box fee
  assert.strictEqual(two.cost_usd.total, '21.5700');
  assert.throws(() => E.optimizeRepackaging(item, { catalog: CATALOG.filter((c) => c.sku !== 'PKG-KINAN-CARD'), rateCard: SFC }), { code: 'ERP_PACKAGING_UNKNOWN' });
});

test('nothing fits → clear refusal with the reason for every carton', () => {
  assert.throws(() => E.optimizeRepackaging([{ lengthCm: 20, widthCm: 20, heightCm: 20, weightKg: 14.9 }], { catalog: CATALOG, rateCard: SFC }), (e) => {
    assert.strictEqual(e.code, 'ERP_NO_CARTON_FITS');
    assert.deepStrictEqual(e.details.rejected.map((x) => x.sku), ['PKG-KINAN-BAG-M', 'PKG-KINAN-BOX-S', 'PKG-KINAN-BOX-L']);
    assert.match(e.details.rejected[2].reason, /too heavy/);
    return true;
  });
  assert.throws(() => E.optimizeRepackaging([{ lengthCm: 41, widthCm: 5, heightCm: 5, weightKg: 0.2 }], { catalog: CATALOG, rateCard: SFC }), { code: 'ERP_NO_CARTON_FITS' });
});

// ------------------------------------------------------------------ checkout estimator --------------------------

test('checkout estimate: cheapest service, sizes from the listing, one parcel per seller', () => {
  const listings = { lst_a: { weight_kg: 0.4, length_cm: 30, width_cm: 25, height_cm: 20 } };
  const r = E.estimateFromData(
    [{ listing_id: 'lst_a', qty: 1, seller_id: 's1' }, { lengthCm: 10, widthCm: 8, heightCm: 3, weightKg: 0.1, qty: 1, seller_id: 's2' }],
    'gb', { catalog: CATALOG, rateCards: [SFC, FPX], fxUsdToGbp: '0.79', getListing: (id) => listings[id] });
  // BOX-L 3.75 kg chargeable, 2 parcels: SFC 3.20 + 35.625 + 2.00 + 1.17 = 41.995; 4PX 2.90 + 38.25 + 2.00 + 1.17 = 44.32
  assert.deepStrictEqual([r.carrier_code, r.parcel_count, r.shipping_usd, r.shipping_gbp, r.package.billed_by], ['SFC', 2, '41.9950', '33.18', 'VOLUMETRIC']);
  assert.deepStrictEqual(r.other_services, [{ carrier_code: '4PX', service_code: '4PX-UK-DDP', shipping_usd: '44.3200' }]);
  assert.strictEqual(r.ddp, true);
});

test('checkout estimate refuses to guess when an item has no size or weight', () => {
  assert.throws(() => E.estimateFromData([{ listing_id: 'lst_x', qty: 1 }], 'GB', { catalog: CATALOG, rateCards: [SFC], getListing: () => ({ weight_kg: 0.5 }) }),
    (e) => e.code === 'ERP_ITEM_DIMENSIONS_MISSING' && e.details.lines[0] === 'lst_x');
  assert.throws(() => E.estimateFromData([{ lengthCm: 1, widthCm: 1, heightCm: 1, weightKg: 1 }], 'FR', { catalog: CATALOG, rateCards: [SFC] }), { code: 'ERP_NO_RATE_CARD' });
  assert.throws(() => E.estimateFromData([{ lengthCm: 1, widthCm: 1, heightCm: 1, weightKg: 1 }], 'GBR', { catalog: CATALOG, rateCards: [SFC] }), { code: 'ERP_BAD_INPUT' });
});

test('estimate never charges less than the box actually costs (random carts)', () => {
  for (let i = 0; i < 2000; i++) {
    const items = Array.from({ length: 1 + (i % 4) }, () => ({ lengthCm: +(2 + Math.random() * 18).toFixed(1), widthCm: +(2 + Math.random() * 12).toFixed(1), heightCm: +(1 + Math.random() * 8).toFixed(1), weightKg: +(0.02 + Math.random() * 1.5).toFixed(3), qty: 1 }));
    let r;
    try { r = E.estimateFromData(items, 'GB', { catalog: CATALOG, rateCards: [SFC], parcelCount: 1 }); } catch (e) { assert.strictEqual(e.code, 'ERP_NO_CARTON_FITS'); continue; }
    const carton = CATALOG.find((c) => c.sku === r.package.carton_sku);
    const w = E.calculateChargeableWeight({ lengthCm: carton.l_cm, widthCm: carton.w_cm, heightCm: carton.h_cm, actualWeightKg: r.package.actual_weight_kg });
    assert.ok(w.chargeableKg >= w.volumetricKg && w.chargeableKg >= w.actualKg);
    assert.strictEqual(r.package.chargeable_weight_kg, w.chargeableKg);
    const items_kg = items.reduce((a, x) => a + x.weightKg, 0);
    assert.ok(Math.abs(r.package.actual_weight_kg - (items_kg + 0.18)) < 0.0015, 'tare included');
  }
});

// ------------------------------------------------------------------ PostgreSQL: stock -----------------------------

test('packaging stock on PostgreSQL', { skip: process.env.KINAN_TEST_PG !== '1' && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_pkg_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 4, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg'); const G = require('../src/erp/consolidation');
  const prev = process.env.ERP_ENABLED; process.env.ERP_ENABLED = '1'; erp.setPool(pool);
  t.after(async () => { if (prev === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prev; await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end(); });
  await erp.ensureSchema();
  await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd, repack_fee_per_parcel_usd, consolidation_box_fee_usd)
                    VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 3.2, 9.5, 0.5, 1.0)`);
  for (const [sku, l, w, h, max, cost, qty, thr] of [['PKG-KINAN-BAG-M', 35, 25, 5, 2, 0.15, 10, 5], ['PKG-KINAN-BOX-S', 25, 20, 10, 5, 0.45, 2, 1],
    ['PKG-KINAN-BOX-L', 40, 30, 25, 15, 1.10, 10, 5], ['PKG-KINAN-CARD', 15, 10, 0, 0.01, 0.05, 1, 0], ['PKG-KINAN-STICKER', 5, 5, 0, 0.01, 0.02, 10, 5]]) {
    await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                      VALUES ($1, 'SFC-Y7422', $2, $3, $4, $5, $6, $7, $8)`, [sku, l, w, h, max, cost, qty, thr]);
  }
  const stock = async (sku) => (await pool.query('SELECT stock_qty FROM packaging_materials_inventory WHERE sku = $1', [sku])).rows[0].stock_qty;
  const ADDR = (n) => ({ name: `Buyer ${n}`, line1: '1 Test St', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB' });
  async function readyGroup(n) {
    const oid = `ord_${String(n).padStart(16, '0')}`;
    const { group } = await erp.tx((c) => G.joinGroup(c, { orderId: oid, customerId: `usr_${n}`, address: ADDR(n), expectedParcels: 1, now: new Date('2026-12-01T00:00:00Z') }));
    await erp.tx((c) => G.registerParcel(c, { orderId: oid, cnTrackingNo: `YTPKG${n}0000`, supplierPlatform: 'TAOBAO', cogsCnh: 10 }));
    await erp.tx((c) => G.recordArrival(c, { cnTrackingNo: `YTPKG${n}0000`, weightKg: 0.3, l: 10, w: 10, h: 5, now: new Date('2026-12-01T01:00:00Z') }));
    await erp.tx((c) => G.sweep(c, new Date('2026-12-05T00:00:00Z')));
    return group.id;
  }
  const pack = (groupId) => erp.tx((c) => G.packGroup(c, { groupId, carrierCode: 'SFC', serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BOX-S', dims: { l: 25, w: 20, h: 10 }, actualWeightKg: '0.48', fxUsdToGbp: '0.79' }));

  await t.test('estimate reads rate cards and the catalogue from the database', async () => {
    const r = await E.estimateCheckoutShipping([{ lengthCm: 15, widthCm: 8, heightCm: 4, weightKg: 1.5 }], 'GB', { fxUsdToGbp: '0.79' });
    assert.deepStrictEqual([r.package.carton_sku, r.shipping_usd], ['PKG-KINAN-BAG-M', '20.0700']);
  });

  let g1;
  await t.test('packing promises stock; a third box is refused while two are packed but not dispatched', async () => {
    g1 = await readyGroup(1); const g2 = await readyGroup(2); const g3 = await readyGroup(3);
    const p1 = await pack(g1);
    assert.deepStrictEqual(p1.materials.map((m) => m.sku), ['PKG-KINAN-BOX-S', 'PKG-KINAN-CARD', 'PKG-KINAN-STICKER']);
    assert.strictEqual(p1.package.packaging_cost_usd, '0.5200');
    const p2 = await pack(g2);
    assert.deepStrictEqual(p2.materials.map((m) => m.sku), ['PKG-KINAN-BOX-S', 'PKG-KINAN-STICKER']); // the only card is promised to box 1
    assert.strictEqual(p2.warnings.length, 1);
    await assert.rejects(pack(g3), { code: 'ERP_PACKAGING_OUT_OF_STOCK' }); // 2 boxes in stock, both promised
    assert.strictEqual(await stock('PKG-KINAN-BOX-S'), 2); // nothing decremented yet
  });

  await t.test('dispatch decrements once and alerts at or below the threshold, after the commit', async () => {
    const sent = [];
    const r = await E.dispatchPackage({ groupId: g1, carrierOrderId: 'SFC-1', trackingNo: 'SFCGB1' }, { notify: async (a) => sent.push(a) });
    assert.deepStrictEqual(r.materials_consumed.map((m) => [m.sku, m.stock_left]), [['PKG-KINAN-BOX-S', 1], ['PKG-KINAN-CARD', 0], ['PKG-KINAN-STICKER', 9]]);
    assert.deepStrictEqual(sent.map((a) => [a.sku, a.level, a.stock_qty]), [['PKG-KINAN-BOX-S', 'warning', 1], ['PKG-KINAN-CARD', 'warning', 0]]);
    await E.dispatchPackage({ groupId: g1, carrierOrderId: 'SFC-1', trackingNo: 'SFCGB1' }, { notify: async (a) => sent.push(a) });
    assert.strictEqual(sent.length, 2); // retry: no second decrement, no second alert
    assert.strictEqual(await stock('PKG-KINAN-BOX-S'), 1);
  });

  await t.test('a short stock record never blocks dispatch: clamped at 0, critical alert', async () => {
    const g4 = await readyGroup(4);
    await pool.query("UPDATE packaging_materials_inventory SET stock_qty = 5 WHERE sku = 'PKG-KINAN-BOX-S'"); // restock: box 2 still holds the last one
    await pack(g4);
    await pool.query("UPDATE packaging_materials_inventory SET stock_qty = 0 WHERE sku = 'PKG-KINAN-STICKER'"); // miscount
    const sent = [];
    await E.dispatchPackage({ groupId: g4, carrierOrderId: 'SFC-4', trackingNo: 'SFCGB4' }, { notify: async (a) => sent.push(a) });
    assert.ok(sent.some((a) => a.sku === 'PKG-KINAN-STICKER' && a.level === 'critical'));
    assert.strictEqual(await stock('PKG-KINAN-STICKER'), 0);
    const m = (await pool.query("SELECT short_qty FROM outbound_package_materials WHERE sku = 'PKG-KINAN-STICKER' AND short_qty > 0")).rows;
    assert.strictEqual(m.length, 1);
  });
});
