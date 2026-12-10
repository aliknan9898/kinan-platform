// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* ERP services on real PostgreSQL: migration runner, consolidation lifecycle, ledger postings, concurrency.
   Runs only when KINAN_TEST_PG=1 (local: database/role "kinan_test" on 127.0.0.1 with trust auth); skipped otherwise.
   Works in its own throwaway schema, dropped at the end. Never point this at a production database. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');

const RUN = process.env.KINAN_TEST_PG === '1';

test('ERP services (PostgreSQL)', { skip: !RUN && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_svc_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 6, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  const G = require('../src/erp/consolidation');
  const L = require('../src/erp/ledger');
  const prevFlag = process.env.ERP_ENABLED;
  t.after(async () => {
    if (prevFlag === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prevFlag;
    await pool.end();
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await admin.end();
  });
  erp.setPool(pool);
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const ADDR = { name: 'Test Buyer', line1: '1 Test Street', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB' };
  const t0 = new Date('2026-12-10T12:00:00Z');
  const hours = (h) => new Date(t0.getTime() + h * 3600e3);

  await t.test('runner: off without ERP_ENABLED, then applies once under a lock', async () => {
    delete process.env.ERP_ENABLED;
    await assert.rejects(erp.tx(async () => {}), { code: 'ERP_DISABLED' });
    process.env.ERP_ENABLED = '1';
    erp.setPool(pool);
    const [a, b] = await Promise.all([erp.ensureSchema(), (erp.setPool(pool), erp.ensureSchema())]); // two "processes"
    assert.strictEqual(a.applied.length + b.applied.length, erp.migrations().length);
    assert.strictEqual(Number((await one('SELECT count(*) AS n FROM erp_schema_migrations')).n), erp.migrations().length);
    erp.setPool(pool);
    assert.deepStrictEqual((await erp.ensureSchema()).applied, []);
  });

  await t.test('runner: refuses a migration that changed after it was applied', async () => {
    await pool.query("UPDATE erp_schema_migrations SET checksum = repeat('0', 64) WHERE filename = '003_erp_rma.sql'");
    erp.setPool(pool);
    await assert.rejects(erp.ensureSchema(), { code: 'ERP_MIGRATION_CHANGED' });
    await pool.query('UPDATE erp_schema_migrations SET checksum = $1 WHERE filename = $2',
      [erp.checksum(require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'erp', 'migrations', '003_erp_rma.sql'), 'utf8')), '003_erp_rma.sql']);
    erp.setPool(pool);
    await erp.ensureSchema();
  });

  await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd, repack_fee_per_parcel_usd, consolidation_box_fee_usd)
                    VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 3.2, 9.5, 0.5, 1.0)`);
  await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                    VALUES ('PKG-KINAN-BOX-S', 'SFC-Y7422', 25, 20, 10, 5, 0.45, 101, 100)`);

  let groupId;
  await t.test('two concurrent checkouts for one address share one group', async () => {
    const join = (orderId, n, paid) => erp.tx((c) => G.joinGroup(c, { orderId, customerId: 'usr_buyer1', address: ADDR, expectedParcels: n, shippingPaidGbp: paid, now: t0 }));
    const [a, b] = await Promise.all([join('ord_aaaaaaaaaaaaaaaa', 1, '4.99'), join('ord_bbbbbbbbbbbbbbbb', 1, '2.50')]);
    assert.strictEqual(a.group.id, b.group.id);
    groupId = a.group.id;
    const g = await one('SELECT * FROM consolidation_groups WHERE id = $1', [groupId]);
    assert.strictEqual(g.expected_parcel_count, 2);
    assert.match(g.group_code, /^GRP-[0-9A-Z]{6}$/);
    assert.strictEqual(Number((await one('SELECT count(*) AS n FROM consolidation_groups')).n), 1);
    // a retry of the same order does not count its parcels again
    const again = await join('ord_aaaaaaaaaaaaaaaa', 1, '4.99');
    assert.strictEqual(again.joined, false);
    assert.strictEqual((await one('SELECT expected_parcel_count FROM consolidation_groups WHERE id = $1', [groupId])).expected_parcel_count, 2);
  });

  await t.test('parcels register once and arrive once', async () => {
    const reg = (orderId, no) => erp.tx((c) => G.registerParcel(c, { orderId, cnTrackingNo: no, supplierPlatform: 'TAOBAO', cogsCnh: '88.50', fxCnhToGbp: '0.109' }));
    await reg('ord_aaaaaaaaaaaaaaaa', 'YT0000000001');
    assert.strictEqual((await reg('ord_aaaaaaaaaaaaaaaa', 'YT0000000001')).duplicate, true);
    await assert.rejects(reg('ord_bbbbbbbbbbbbbbbb', 'YT0000000001'), { code: 'ERP_TRACKING_CONFLICT' });
    await assert.rejects(reg('ord_unknown0000000', 'YT0000000009'), { code: 'ERP_ORDER_NOT_GROUPED' });
    await reg('ord_bbbbbbbbbbbbbbbb', 'YT0000000002');

    const arrive = (no, kg) => erp.tx((c) => G.recordArrival(c, { cnTrackingNo: no, weightKg: kg, l: 20, w: 15, h: 5, now: hours(1) }));
    const first = await arrive('YT0000000001', '0.400');
    assert.strictEqual(first.group.status, 'COLLECTING');            // window (72 h) still open
    assert.strictEqual((await arrive('YT0000000001', '0.400')).duplicate, true);
    await arrive('YT0000000002', '0.200');
    assert.strictEqual((await one('SELECT arrived_parcel_count FROM consolidation_groups WHERE id = $1', [groupId])).arrived_parcel_count, 2);
    await assert.rejects(arrive('YT9999999999', '1'), { code: 'ERP_PARCEL_UNKNOWN' });
  });

  await t.test('sweep closes the window; packing prices, takes stock and allocates exactly', async () => {
    await assert.rejects(erp.tx((c) => G.packGroup(c, { groupId, carrierCode: 'SFC', serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BOX-S', dims: { l: 25, w: 20, h: 10 }, actualWeightKg: '0.62', fxUsdToGbp: '0.79' })), { code: 'ERP_GROUP_NOT_READY' });
    const moved = await erp.tx((c) => G.sweep(c, hours(73)));
    assert.deepStrictEqual(moved.map((m) => m.to), ['READY_FOR_REPACK']);
    const pack = () => erp.tx((c) => G.packGroup(c, { groupId, carrierCode: 'SFC', serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BOX-S', dims: { l: 25, w: 20, h: 10 }, actualWeightKg: '0.62', fxUsdToGbp: '0.79' }));
    const r = await pack();
    assert.strictEqual(r.package.total_logistics_cost_gbp, '9.34');  // same case as erp-calc.test.js
    assert.strictEqual(r.package.chargeable_weight_kg, '0.650');
    assert.deepStrictEqual(r.allocations.map((a) => [a.order_id, a.amount_gbp]), [['ord_aaaaaaaaaaaaaaaa', '6.23'], ['ord_bbbbbbbbbbbbbbbb', '3.11']]); // 400 g : 200 g
    assert.deepStrictEqual(r.materials.map((m) => m.sku), ['PKG-KINAN-BOX-S']); // card/sticker not stocked here: skipped
    assert.strictEqual(r.warnings.length, 2);
    assert.strictEqual((await pack()).duplicate, true);
    assert.strictEqual((await one("SELECT stock_qty FROM packaging_materials_inventory WHERE sku = 'PKG-KINAN-BOX-S'")).stock_qty, 101); // decremented at dispatch
    const ol = (await pool.query('SELECT order_id, shipping_paid_gbp, allocated_logistics_cost_gbp FROM order_logistics ORDER BY order_id')).rows;
    assert.deepStrictEqual(ol.map((o) => [o.shipping_paid_gbp, o.allocated_logistics_cost_gbp]), [['4.99', '6.23'], ['2.50', '3.11']]);
    assert.strictEqual(Number((await one("SELECT count(*) AS n FROM inbound_supplier_parcels WHERE status = 'CONSOLIDATED'")).n), 2);
  });

  await t.test('dispatch is idempotent and final; a new order then opens a new group', async () => {
    const send = (no) => erp.tx((c) => G.markDispatched(c, { groupId, carrierOrderId: 'SFC-ORDER-1', trackingNo: no }));
    const sent = await send('SFCGB000000001');
    assert.strictEqual(sent.group.status, 'DISPATCHED');
    assert.deepStrictEqual(sent.materials_consumed, [{ sku: 'PKG-KINAN-BOX-S', qty: 1, stock_left: 100 }]);
    assert.deepStrictEqual(sent.stock_alerts.map((a) => [a.level, a.stock_qty]), [['warning', 100]]); // 101 → 100, threshold 100
    assert.strictEqual((await send('SFCGB000000001')).duplicate, true);
    assert.strictEqual((await one("SELECT stock_qty FROM packaging_materials_inventory WHERE sku = 'PKG-KINAN-BOX-S'")).stock_qty, 100); // once only
    await assert.rejects(send('SFCGB000000002'), { code: 'ERP_ALREADY_DISPATCHED' });
    const next = await erp.tx((c) => G.joinGroup(c, { orderId: 'ord_cccccccccccccccc', customerId: 'usr_buyer1', address: ADDR, expectedParcels: 1, now: hours(80) }));
    assert.notStrictEqual(next.group.id, groupId);
  });

  await t.test('packaging out of stock or too small is refused without side effects', async () => {
    const g2 = await erp.tx((c) => G.joinGroup(c, { orderId: 'ord_dddddddddddddddd', customerId: 'usr_buyer2', address: { ...ADDR, name: 'Second Buyer' }, expectedParcels: 1, now: t0 }));
    await erp.tx((c) => G.registerParcel(c, { orderId: 'ord_dddddddddddddddd', cnTrackingNo: 'YT0000000003', supplierPlatform: '1688', cogsCnh: 10 }));
    await erp.tx((c) => G.recordArrival(c, { cnTrackingNo: 'YT0000000003', weightKg: 0.3, l: 10, w: 10, h: 10, now: t0 }));
    await erp.tx((c) => G.sweep(c, hours(100)));
    const pack = (kg) => erp.tx((c) => G.packGroup(c, { groupId: g2.group.id, carrierCode: 'SFC', serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BOX-S', dims: { l: 25, w: 20, h: 10 }, actualWeightKg: kg, fxUsdToGbp: '0.79' }));
    await assert.rejects(pack('6'), { code: 'ERP_PACKAGING_TOO_SMALL' });
    await pool.query("UPDATE packaging_materials_inventory SET stock_qty = 0 WHERE sku = 'PKG-KINAN-BOX-S'");
    await assert.rejects(pack('0.3'), { code: 'ERP_PACKAGING_OUT_OF_STOCK' });
    assert.strictEqual(Number((await one('SELECT count(*) AS n FROM outbound_packages WHERE consolidation_group_id = $1', [g2.group.id])).n), 0);
    assert.strictEqual((await one("SELECT status FROM inbound_supplier_parcels WHERE cn_tracking_no = 'YT0000000003'")).status, 'ARRIVED_WAREHOUSE');
  });

  await t.test('group past its SLA with parcels missing goes to EXCEPTION_HOLD', async () => {
    await erp.tx((c) => G.joinGroup(c, { orderId: 'ord_eeeeeeeeeeeeeeee', customerId: 'usr_buyer3', address: ADDR, expectedParcels: 2, now: t0 }));
    const moved = await erp.tx((c) => G.sweep(c, hours(24 * 11)));
    assert.ok(moved.some((m) => m.to === 'EXCEPTION_HOLD'));
  });

  await t.test('ledger: posts once per key, even concurrently; FX rounding; reversal', async () => {
    const sale = { key: 'stripe:pi_test_1:sale', order_id: 'ord_aaaaaaaaaaaaaaaa', description: 'Order payment',
      lines: [{ account_code: 'CASH_STRIPE', entry_type: 'DEBIT', original_currency: 'GBP', original_amount: '24.99' },
        { account_code: 'REVENUE_SALES', entry_type: 'CREDIT', original_currency: 'GBP', original_amount: '20.00' },
        { account_code: 'REVENUE_SHIPPING', entry_type: 'CREDIT', original_currency: 'GBP', original_amount: '4.99' }] };
    const results = await Promise.all([1, 2, 3].map(() => erp.tx((c) => L.post(c, sale))));
    assert.strictEqual(results.filter((r) => !r.duplicate).length, 1);
    assert.strictEqual(Number((await one('SELECT count(*) AS n FROM ledger_entries')).n), 3);

    await assert.rejects(erp.tx((c) => L.post(c, { key: 'bad', description: 'x', lines: [
      { account_code: 'A', entry_type: 'DEBIT', original_currency: 'GBP', original_amount: '1.00' },
      { account_code: 'B', entry_type: 'CREDIT', original_currency: 'GBP', original_amount: '0.99' }] })), { code: 'LEDGER_UNBALANCED' });

    // 88.50 CNH × 0.109 = 9.6465 → £9.65 on one side; the payable is booked as two halves → 4.82 + 4.82 = 9.64: 1p FX rounding
    const r = await erp.tx((c) => L.post(c, { key: 'supplier:YT0000000001', description: 'Supplier purchase', rounding_account: 'FX_ROUNDING', lines: [
      { account_code: 'COGS_SUPPLIER', entry_type: 'DEBIT', original_currency: 'CNH', original_amount: '88.50', fx_rate_to_gbp: '0.109' },
      { account_code: 'PAYABLE_TAOBAO', entry_type: 'CREDIT', original_currency: 'CNH', original_amount: '44.25', fx_rate_to_gbp: '0.109' },
      { account_code: 'PAYABLE_TAOBAO', entry_type: 'CREDIT', original_currency: 'CNH', original_amount: '44.25', fx_rate_to_gbp: '0.109' }] }));
    assert.strictEqual(r.lines, 4);
    assert.strictEqual((await one("SELECT amount_gbp, entry_type FROM ledger_entries WHERE account_code = 'FX_ROUNDING'")).amount_gbp, '0.01');

    await erp.tx((c) => L.reverse(c, { key: 'stripe:pi_test_1:refund', original_key: 'stripe:pi_test_1:sale' }));
    const bal = await erp.tx((c) => L.balances(c, { order_id: 'ord_aaaaaaaaaaaaaaaa' }));
    for (const b of bal) assert.strictEqual(b.balance_gbp, '0.00', b.account_code);
    const total = await one("SELECT SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS s FROM ledger_entries");
    assert.strictEqual(total.s, '0.00');
  });
});
