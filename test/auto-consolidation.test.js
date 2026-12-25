// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Dual-mode auto-consolidation (src/services/shipping/autoConsolidationService.js) and its worker (src/workers/consolidationWorker.js).
   Part 1 — unit tests. Part 2 — integration on real PostgreSQL (KINAN_TEST_PG=1): two orders from one customer merge
   into one outbound package, end to end (payment → group → parcels → release → pack → allocation + margin → dispatch).
   Packaging sizes and prices are illustrative test data. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const A = require('../src/services/shipping/autoConsolidationService');
const W = require('../src/workers/consolidationWorker');

W.setLogger({ warn() {}, log() {}, error() {} });
require('../src/services/money/ledgerService').setLogger({ warn() {}, log() {}, error() {} });
require('../src/services/shipping/repackAndVolumetricEngine').setLogger({ warn() {}, log() {}, error() {} });

// ------------------------------------------------------------------ Part 1: unit tests ---------------------------

test('receiver tag, expected parcels per seller, declared item weight', () => {
  assert.strictEqual(A.receiverTag('GRP-7K2M9Q'), 'KINAN-Y7422 #GRP-7K2M9Q');
  assert.strictEqual(A.expectedParcelsOf({ lines: [{ seller_id: 's1' }, { seller_id: 's1' }, { seller_id: 's2' }] }), 2);
  assert.strictEqual(A.expectedParcelsOf({ lines: [{}, {}] }), 2);
  assert.strictEqual(A.expectedParcelsOf({}), 1);
  assert.strictEqual(A.itemWeightOf({ lines: [{ listing_id: 'l1', qty: 2 }, { weight_kg: 0.25, qty: 1 }] }, () => ({ weight_kg: 0.4 })), '1.050');
  assert.strictEqual(A.itemWeightOf({ lines: [{ listing_id: 'l1', qty: 1 }] }, () => ({})), null);
});

test('worker does not start without ERP_ENABLED=1 and ERP_CONSOLIDATION_WORKER=1', () => {
  const prev = { a: process.env.ERP_ENABLED, b: process.env.ERP_CONSOLIDATION_WORKER };
  delete process.env.ERP_CONSOLIDATION_WORKER; process.env.ERP_ENABLED = '1';
  assert.strictEqual(W.start(), false);
  assert.strictEqual(W.INTERVAL_MS, 15 * 60e3);
  if (prev.a === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prev.a;
  if (prev.b !== undefined) process.env.ERP_CONSOLIDATION_WORKER = prev.b;
});

// ------------------------------------------------------------------ Part 2: PostgreSQL integration ---------------

test('auto-consolidation on PostgreSQL', { skip: process.env.KINAN_TEST_PG !== '1' && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_auto_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 6, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  const L = require('../src/services/money/ledgerService');
  const R = require('../src/services/shipping/repackAndVolumetricEngine');
  const G = require('../src/erp/consolidation');
  const prev = process.env.ERP_ENABLED; process.env.ERP_ENABLED = '1'; erp.setPool(pool);
  t.after(async () => { if (prev === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prev; await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end(); });
  await erp.ensureSchema();
  await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd, repack_fee_per_parcel_usd, consolidation_box_fee_usd)
                    VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 3.2, 9.5, 0.5, 1.0)`);
  for (const [sku, l, w, h, max, cost] of [['PKG-KINAN-BOX-S', 25, 20, 10, 5, 0.45], ['PKG-KINAN-CARD', 15, 10, 0, 0.01, 0.05], ['PKG-KINAN-STICKER', 5, 5, 0, 0.01, 0.02]]) {
    await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                      VALUES ($1, 'SFC-Y7422', $2, $3, $4, $5, $6, 500, 100)`, [sku, l, w, h, max, cost]);
  }
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const t0 = new Date('2026-12-10T09:00:00Z');
  const at = (h) => new Date(t0.getTime() + h * 3600e3);
  const settled = (amount, fee) => ({ source: 'stripe', balance_transaction_id: `txn_${amount}`, gross_pence: BigInt(amount), fee_pence: BigInt(fee), net_pence: BigInt(amount - fee) });
  const ALICE = { name: 'Alice', line1: '1 High Street', line2: 'Flat 2', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB', phone: '+44 7700 900123' };
  const orderA = { id: 'ord_a000000000000001', buyer_id: 'usr_alice', shipping_address: ALICE, lines: [{ listing_id: 'lst_1', seller_id: 'sel_1', qty: 1, weight_kg: 0.4 }] };
  // Same address typed differently at checkout: punctuation, case, postcode spacing, national phone format.
  const orderB = { id: 'ord_b000000000000002', buyer_id: 'usr_alice', lines: [{ listing_id: 'lst_2', seller_id: 'sel_2', qty: 2, weight_kg: 0.1 }],
    shipping_address: { ...ALICE, line1: '1, high street', line2: 'FLAT 2', postal_code: 'sw1a1aa', phone: '07700 900123' } };
  let grp;

  await t.test('order A paid → new group GRP-XXXXXX: 12 h window, 5-day SLA, receiver tag', async () => {
    // £20.00 goods + £8.99 shipping; Stripe fee £0.64
    await erp.tx((c) => L.postCustomerOrderPaid(c, { order_id: orderA.id, payment_intent_id: 'pi_a', currency: 'GBP', goods_amount: '20.00', shipping_amount: '8.99', settlement: settled(2899, 64) }));
    const r = await A.assignOrderToConsolidationGroup(orderA, { now: t0 });
    assert.strictEqual(r.mode, 'NEW_GROUP');
    assert.match(r.group_code, /^GRP-[0-9A-Z]{6}$/);
    assert.strictEqual(r.receiver_tag, `KINAN-Y7422 #${r.group_code}`);
    assert.strictEqual(new Date(r.merge_window_until).getTime(), at(12).getTime());
    assert.strictEqual(new Date(r.max_sla_deadline).getTime(), at(5 * 24).getTime());
    const ol = await one('SELECT shipping_paid_gbp, item_weight_kg FROM order_logistics WHERE order_id = $1', [orderA.id]);
    assert.deepStrictEqual([ol.shipping_paid_gbp, ol.item_weight_kg], ['8.99', '0.400']); // shipping read from the payment posting
    grp = r;
  });

  await t.test('order B (3 h later, same address typed differently) merges: +1 parcel, window +6 h', async () => {
    // £15.00 goods + £3.50 shipping; Stripe fee £0.47
    await erp.tx((c) => L.postCustomerOrderPaid(c, { order_id: orderB.id, payment_intent_id: 'pi_b', currency: 'GBP', goods_amount: '15.00', shipping_amount: '3.50', settlement: settled(1850, 47) }));
    const r = await A.assignOrderToConsolidationGroup(orderB, { now: at(3) });
    assert.deepStrictEqual([r.mode, r.group_code, r.receiver_tag, r.expected_parcel_count], ['MERGED', grp.group_code, grp.receiver_tag, 2]);
    assert.strictEqual(new Date(r.merge_window_until).getTime(), at(18).getTime()); // max(t0+12h, t0+3h) + 6h
    const again = await A.assignOrderToConsolidationGroup(orderB, { now: at(4) });
    assert.deepStrictEqual([again.mode, again.expected_parcel_count], ['ALREADY_ASSIGNED', 2]);
  });

  await t.test('another street for the same customer opens its own group', async () => {
    const r = await A.assignOrderToConsolidationGroup({ id: 'ord_c000000000000003', buyer_id: 'usr_alice', lines: [{ qty: 1, weight_kg: 1 }], shipping_address: { ...ALICE, line1: '9 Other Road' } }, { now: at(3), shippingPaidGbp: '0' });
    assert.strictEqual(r.mode, 'NEW_GROUP');
    assert.notStrictEqual(r.group_code, grp.group_code);
  });

  await t.test('both parcels arrive; the group waits for its merge window, then the worker releases it', async () => {
    await erp.tx((c) => G.registerParcel(c, { orderId: orderA.id, cnTrackingNo: 'YT_A_0001', supplierPlatform: 'TAOBAO', cogsCnh: 50 }));
    await erp.tx((c) => G.registerParcel(c, { orderId: orderB.id, cnTrackingNo: 'YT_B_0001', supplierPlatform: '1688', cogsCnh: 30 }));
    const a = await A.handleInboundParcelArrival('YT_A_0001', { weightKg: 0.45, l: 20, w: 15, h: 8 }, { now: at(5) });
    assert.deepStrictEqual([a.parcel_status, a.group.status, a.group.arrived_parcel_count], ['ARRIVED_WAREHOUSE', 'COLLECTING', 1]);
    const b = await A.handleInboundParcelArrival('YT_B_0001', { weightKg: 0.25, l: 15, w: 10, h: 5 }, { now: at(16) });
    assert.deepStrictEqual([b.group.status, b.group.carrier_locked, b.group.arrived_parcel_count], ['COLLECTING', false, 2]); // all in, window open until +18 h
    assert.strictEqual((await A.handleInboundParcelArrival('YT_B_0001', { weightKg: 0.25, l: 15, w: 10, h: 5 }, { now: at(16) })).duplicate, true);
    assert.strictEqual((await A.evaluateAndReleaseGroup(grp.group_id, { now: at(17.9) })).released, false);
    const tick = await W.runOnce({ now: at(18.25), notify: async () => {} });
    assert.ok(tick.released.includes(grp.group_code));
    const g = await one('SELECT status, carrier_locked, arrived_parcel_count, expected_parcel_count FROM consolidation_groups WHERE id = $1', [grp.group_id]);
    assert.deepStrictEqual(g, { status: 'READY_FOR_REPACK', carrier_locked: true, arrived_parcel_count: 2, expected_parcel_count: 2 });
  });

  await t.test('a new order after release does not join the locked group', async () => {
    const r = await A.assignOrderToConsolidationGroup({ id: 'ord_d000000000000004', buyer_id: 'usr_alice', shipping_address: ALICE, lines: [{ qty: 1, weight_kg: 0.2 }] }, { now: at(19), shippingPaidGbp: '0' });
    assert.strictEqual(r.mode, 'NEW_GROUP');
    assert.notStrictEqual(r.group_code, grp.group_code);
  });

  let pkg;
  await t.test('one outbound package; cost split by weight; shipping margin posted (one gain, one loss)', async () => {
    // BOX-S 25×20×10 = 0.625 kg volumetric; actual 0.45 + 0.25 + 0.18 = 0.88 → 0.90 kg chargeable.
    // USD: 3.20 + 9.50 × 0.90 = 11.75 + repack 2 × 0.50 + box fee 1.00 + packaging 0.52 = 14.27 × 0.79 = £11.27
    const packed = await erp.tx((c) => G.packGroup(c, { groupId: grp.group_id, carrierCode: 'SFC', serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BOX-S', dims: { l: 25, w: 20, h: 10 }, actualWeightKg: '0.88', fxUsdToGbp: '0.79' }));
    pkg = packed.package;
    assert.strictEqual(pkg.total_logistics_cost_gbp, '11.27');
    // by measured parcel weight 450 g : 250 g → 7.245 / 4.025 → 7.24 + 4.02 = 11.26, leftover penny to A
    const r = await A.allocateConsolidatedCostToOrders(grp.group_id, pkg.total_logistics_cost_gbp);
    assert.deepStrictEqual(r.allocations.map((x) => [x.order_id, x.amount_gbp, x.basis_type]), [[orderA.id, '7.25', 'MEASURED_PARCEL_WEIGHT'], [orderB.id, '4.02', 'MEASURED_PARCEL_WEIGHT']]);
    // A paid £8.99 shipping → +£1.74 margin; B paid £3.50 → −£0.52
    assert.deepStrictEqual(r.margin.per_order.map((m) => [m.shipping_paid_gbp, m.allocated_gbp, m.margin_gbp]), [['8.99', '7.25', '1.74'], ['3.50', '4.02', '-0.52']]);
    assert.strictEqual(r.margin.total_gbp, '1.22');
    const lines = (await pool.query('SELECT order_id, account_code, entry_type, amount_gbp FROM ledger_entries WHERE consolidation_group_id = $1 ORDER BY order_id, account_code', [grp.group_id])).rows;
    assert.deepStrictEqual(lines.map((l) => [l.order_id.slice(4, 5), l.account_code, l.entry_type, l.amount_gbp]), [
      ['a', 'SHIPPING_COLLECTED', 'DEBIT', '8.99'], ['a', 'SHIPPING_COST_RECOVERY', 'CREDIT', '7.25'], ['a', 'SHIPPING_MARGIN', 'CREDIT', '1.74'],
      ['b', 'SHIPPING_COLLECTED', 'DEBIT', '3.50'], ['b', 'SHIPPING_COST_RECOVERY', 'CREDIT', '4.02'], ['b', 'SHIPPING_MARGIN', 'DEBIT', '0.52']]);
    assert.strictEqual((await A.allocateConsolidatedCostToOrders(grp.group_id, '11.27')).duplicate, true);
    await assert.rejects(A.allocateConsolidatedCostToOrders(grp.group_id, '12.00'), { code: 'ERP_ALLOCATION_LOCKED' });
  });

  await t.test('logistics expense posted, box dispatched: 2 orders → 1 package, ledger balanced, profit per order', async () => {
    await erp.tx((c) => L.postLogisticsAndRepackCost(c, pkg));
    const d = await R.dispatchPackage({ groupId: grp.group_id, carrierOrderId: 'SFC-ORD-1', trackingNo: 'SFCGB0000001' }, { notify: async () => {} });
    assert.strictEqual(d.group.status, 'DISPATCHED');
    assert.strictEqual(Number((await one('SELECT count(*) AS n FROM outbound_packages WHERE consolidation_group_id = $1', [grp.group_id])).n), 1);
    const orders = (await pool.query('SELECT o.order_id, p.international_tracking_no FROM order_logistics o JOIN outbound_packages p ON p.consolidation_group_id = o.consolidation_group_id WHERE o.consolidation_group_id = $1 ORDER BY 1', [grp.group_id])).rows;
    assert.deepStrictEqual(orders, [{ order_id: orderA.id, international_tracking_no: 'SFCGB0000001' }, { order_id: orderB.id, international_tracking_no: 'SFCGB0000001' }]);
    assert.strictEqual((await one(`SELECT SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS s FROM ledger_entries`)).s, '0.00');
    // Revenue unchanged by the margin move: A 20.00 + 8.99 = 28.99 − fee 0.64 − logistics 7.25 = 21.10; B 18.50 − 0.47 − 4.02 = 14.01
    const pa = await erp.tx((c) => L.getOrderTrueProfitability(c, { orderId: orderA.id }));
    const pb = await erp.tx((c) => L.getOrderTrueProfitability(c, { orderId: orderB.id }));
    assert.deepStrictEqual([pa.revenue_gbp, pa.shipping_collected_gbp, pa.logistics_gbp, pa.net_profit_gbp], ['28.99', '8.99', '7.25', '21.10']);
    assert.deepStrictEqual([pb.revenue_gbp, pb.logistics_gbp, pb.net_profit_gbp], ['18.50', '4.02', '14.01']);
  });

  await t.test('merging near the SLA: the window extension is capped at max_sla_deadline', async () => {
    const bob = { ...ALICE, line1: '5 Bob Lane', phone: '+44 7700 900555' };
    const first = await A.assignOrderToConsolidationGroup({ id: 'ord_e000000000000005', buyer_id: 'usr_bob', shipping_address: bob, lines: [{ qty: 1, weight_kg: 1 }] }, { now: t0, shippingPaidGbp: '0' });
    await W.runOnce({ now: at(13), notify: async () => {} }); // window over, parcel missing → WAITING_PARCELS
    assert.strictEqual((await one('SELECT status FROM consolidation_groups WHERE id = $1', [first.group_id])).status, 'WAITING_PARCELS');
    const late = await A.assignOrderToConsolidationGroup({ id: 'ord_f000000000000006', buyer_id: 'usr_bob', shipping_address: bob, lines: [{ qty: 1, weight_kg: 1 }] }, { now: at(5 * 24 - 1), shippingPaidGbp: '0' });
    assert.deepStrictEqual([late.mode, late.group_code, late.status], ['MERGED', first.group_code, 'COLLECTING']); // a waiting group re-opens
    assert.strictEqual(new Date(late.merge_window_until).getTime(), new Date(late.max_sla_deadline).getTime()); // +6 h capped at the SLA
  });

  await t.test('worker: overdue group with a parcel missing → EXCEPTION_HOLD and one admin alert', async () => {
    const sent = [];
    const r = await W.runOnce({ now: at(5 * 24 + 0.25), notify: async (a) => sent.push(a) });
    const bob = await one("SELECT group_code, status, carrier_locked FROM consolidation_groups WHERE customer_id = 'usr_bob'");
    assert.strictEqual(bob.status, 'EXCEPTION_HOLD');
    assert.ok(r.exceptions.includes(bob.group_code));
    const alert = sent.find((a) => a.group_code === bob.group_code);
    assert.deepStrictEqual([alert.missing_parcels, /EXCEPTION_HOLD/.test(alert.message)], [2, true]);
    const again = await W.runOnce({ now: at(5 * 24 + 0.5), notify: async (a) => sent.push(a) });
    assert.deepStrictEqual(again.exceptions, []); // flagged once
    await assert.rejects(A.allocateConsolidatedCostToOrders((await one("SELECT id FROM consolidation_groups WHERE customer_id = 'usr_bob'")).id, '5.00'), { code: 'ERP_GROUP_NOT_LOCKED' });
  });

  await t.test('two checkouts at the same moment for one address → one group', async () => {
    const dave = { ...ALICE, line1: '7 Dave Road', phone: '+44 7700 900777' };
    const mk = (n) => ({ id: `ord_${String(n).padStart(16, '9')}`, buyer_id: 'usr_dave', shipping_address: dave, lines: [{ qty: 1, weight_kg: 0.3 }] });
    const [x, y] = await Promise.all([A.assignOrderToConsolidationGroup(mk(1), { now: t0, shippingPaidGbp: '0' }), A.assignOrderToConsolidationGroup(mk(2), { now: t0, shippingPaidGbp: '0' })]);
    assert.strictEqual(x.group_code, y.group_code);
    assert.deepStrictEqual([x.mode, y.mode].sort(), ['MERGED', 'NEW_GROUP']);
    assert.strictEqual((await one("SELECT expected_parcel_count FROM consolidation_groups WHERE customer_id = 'usr_dave'")).expected_parcel_count, 2);
  });

  await t.test('two workers ticking at once release each group once', async () => {
    const eve = { ...ALICE, line1: '3 Eve Street', phone: '+44 7700 900333' };
    const g = await A.assignOrderToConsolidationGroup({ id: 'ord_0e00000000000007', buyer_id: 'usr_eve', shipping_address: eve, lines: [{ qty: 1, weight_kg: 0.3 }] }, { now: t0, shippingPaidGbp: '0' });
    await erp.tx((c) => G.registerParcel(c, { orderId: 'ord_0e00000000000007', cnTrackingNo: 'YT_E_0001', supplierPlatform: 'TAOWORLD', cogsCnh: 10 }));
    await A.handleInboundParcelArrival('YT_E_0001', { weightKg: 0.3, l: 10, w: 10, h: 5 }, { now: at(1) });
    const [r1, r2] = await Promise.all([W.runOnce({ now: at(13), notify: async () => {} }), W.runOnce({ now: at(13), notify: async () => {} })]);
    assert.strictEqual([...r1.released, ...r2.released].filter((c) => c === g.group_code).length, 1);
  });
});
