// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* RMA engine (src/services/orders/rmaService.js) and admin ERP actions (src/services/admin/adminErpService.js) on PostgreSQL
   (KINAN_TEST_PG=1). Shop orders, Stripe refunds, wallet, replacement orders and notifications are injected fakes:
   no network, no real money, fake test data only. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rma-'));
delete process.env.ERP_RMA_CARD_REFUNDS;
const RMA = require('../src/services/orders/rmaService');
const quiet = { warn() {}, log() {}, error() {} };
RMA.setLogger(quiet);
require('../src/services/money/ledgerService').setLogger(quiet);

test('hub routing: GB → UK hub, EU → EU hub, elsewhere none', () => {
  assert.strictEqual(RMA.hubFor('GB'), 'UK-HUB');
  assert.strictEqual(RMA.hubFor('de'), 'EU-HUB');
  assert.strictEqual(RMA.hubFor('US'), null);
  assert.strictEqual(RMA.deliveredAt({ timeline: [{ event: 'paid', at: 1 }, { event: 'delivered', at: Date.UTC(2026, 11, 1) }] }).toISOString(), '2026-12-01T00:00:00.000Z');
});

test('card refunds stay off without ERP_RMA_CARD_REFUNDS=1 (no Stripe call)', async () => {
  await assert.rejects(RMA.defaults.refundCard({ payment: { provider: 'stripe', intent_id: 'pi_x' } }, '5.00', 'k'), { code: 'RMA_CARD_REFUNDS_DISABLED' });
});

test('carrier "delivered" never overwrites a cancelled or refunded shop order', () => {
  const db = require('../src/db');
  const notify = require('../src/notify'); const real = notify.orderDelivered; notify.orderDelivered = () => {};
  try {
    for (const [status, want] of [['refunded', 'refunded'], ['cancelled', 'cancelled'], ['shipped', 'delivered']]) {
      const o = db.orders.insert({ buyer_id: 'usr_x', lines: [], status, timeline: [] });
      RMA.defaults.markDelivered(o, new Date('2026-12-12T10:00:00Z'));
      assert.strictEqual(db.orders.get(o.id).status, want, status);
    }
  } finally { notify.orderDelivered = real; }
});

test('RMA engine and admin ERP actions on PostgreSQL', { skip: process.env.KINAN_TEST_PG !== '1' && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_rma_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 6, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  const L = require('../src/services/money/ledgerService');
  const A = require('../src/services/shipping/autoConsolidationService');
  const G = require('../src/erp/consolidation');
  const ADM = require('../src/services/admin/adminErpService');
  const prev = process.env.ERP_ENABLED; process.env.ERP_ENABLED = '1'; erp.setPool(pool);
  const realLog = console.log; console.log = () => {};
  t.after(async () => { console.log = realLog; if (prev === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prev; await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end(); });
  await erp.ensureSchema();
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const lines = async (orderId, accounts) => (await pool.query('SELECT account_code, entry_type, amount_gbp FROM ledger_entries WHERE order_id = $1 AND account_code = ANY($2) ORDER BY account_code, entry_type', [orderId, accounts])).rows
    .map((r) => [r.account_code, r.entry_type, r.amount_gbp]);

  const now = new Date('2026-12-10T12:00:00Z');
  const delivered = new Date('2026-12-05T10:00:00Z');
  const orders = new Map();
  const calls = { refunds: [], wallet: [], replacements: [], alerts: [], delivered: [], admin: [] };
  let refundFails = false; // Stripe answered with a refusal (definite: nothing paid)
  let refundTimesOut = false; // no answer (unknown outcome)
  const shopReturns = new Map();
  const deps = {
    getOrder: (id) => orders.get(id),
    cardRefundsEnabled: () => true,
    shopReturnLines: (id) => shopReturns.get(id) || [],
    refundCard: async (o, amount, key) => {
      if (refundFails) throw Object.assign(new Error('card declined'), { code: 'card_declined', status: 402 });
      if (refundTimesOut) throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
      calls.refunds.push([o.id, String(amount), key]); return { id: `re_${calls.refunds.length}` };
    },
    creditWallet: (o, amount, rma) => calls.wallet.push([o.id, String(amount), rma.rma_code]),
    createReplacementOrder: (o, refs, rma) => { calls.replacements.push([o.id, refs, rma.rma_code]); return { id: 'ord_ffffff000001' }; },
    notifyCustomer: (o, a) => calls.alerts.push([o.id, a.kind]),
    markDelivered: (o, at) => calls.delivered.push([o.id, at.toISOString()]),
    notifyAdmin: (m) => calls.admin.push(m)
  };
  const ADDR = { name: 'Alice Test', line1: '1 High Street', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB', phone: '+44 7700 900123' };
  let n = 0;
  /** A paid, delivered GBP order: £goods in two lines + £3.99 shipping. */
  async function paidOrder({ prices = [20, 10], country = 'GB', deliveredAt = delivered, buyer = 'usr_alice', address = {} } = {}) {
    n += 1;
    const id = `ord_${String(n).padStart(12, 'a')}`;
    const o = { id, buyer_id: buyer, currency: 'gbp', payment: { provider: 'stripe', intent_id: `pi_${id}` }, shipping_address: { ...ADDR, country_code: country, ...address },
      lines: prices.map((p, i) => ({ line_no: String(i + 1), listing_id: `lst_${i + 1}`, title: `Item ${i + 1}`, price: p, qty: 1 })),
      timeline: deliveredAt ? [{ event: 'delivered', at: deliveredAt.getTime() }] : [] };
    orders.set(id, o);
    const goods = prices.reduce((a, b) => a + b, 0);
    await erp.tx((c) => L.postCustomerOrderPaid(c, { order_id: id, payment_intent_id: `pi_${id}`, currency: 'GBP', goods_amount: goods.toFixed(2), shipping_amount: '3.99',
      settlement: { source: 'stripe', balance_transaction_id: `txn_${id}`, gross_pence: BigInt(Math.round((goods + 3.99) * 100)), fee_pence: 50n, net_pence: BigInt(Math.round((goods + 3.99) * 100)) - 50n } }));
    return o;
  }

  await t.test('Path 1: evidence required, 14-day window, admin refund → SALES_RETURNS_ALLOWANCES + supplier dispute', async () => {
    const o = await paidOrder({ prices: [20, 10] });
    await A.assignOrderToConsolidationGroup(o, { now: delivered });
    await erp.tx((c) => G.registerParcel(c, { orderId: o.id, cnTrackingNo: 'YT_RMA_0001', supplierPlatform: '1688', cogsCnh: 90 }));
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', lines: ['1'] }, { deps, now }), { code: 'RMA_EVIDENCE_REQUIRED' });
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', lines: ['1'], evidenceUrls: ['http://x.test/a.jpg'] }, { deps, now }), { code: 'RMA_BAD_EVIDENCE' });
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', lines: ['1'], evidenceUrls: ['https://cdn.example.test/crack.jpg'] }, { deps, now: new Date(delivered.getTime() + 15 * 86400e3) }), { code: 'RMA_WINDOW_CLOSED' });
    await assert.rejects(RMA.openRma({ orderId: o.id, customerId: 'usr_mallory', type: 'DAMAGED_DEFECTIVE', evidenceUrls: ['https://cdn.example.test/crack.jpg'] }, { deps, now }), { code: 'RMA_ORDER_NOT_FOUND' });
    const r = await RMA.openRma({ orderId: o.id, customerId: 'usr_alice', type: 'DAMAGED_DEFECTIVE', lines: ['1'], evidenceUrls: ['https://cdn.example.test/crack.jpg', 'https://cdn.example.test/unbox.mp4'] }, { deps, now });
    assert.deepStrictEqual([r.status, r.item_value_gbp, r.item_value_order, r.order_currency], ['UNDER_REVIEW', '20.00', '20.00', 'GBP']);
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', lines: ['2'], evidenceUrls: ['https://cdn.example.test/b.png'] }, { deps, now }), { code: 'RMA_ALREADY_OPEN' });
    // Stripe refuses: nothing booked, the RMA goes back to review and the supplier claim opened for it is withdrawn.
    refundFails = true;
    await assert.rejects(RMA.decideRma(r.id, 'refund', { deps, adminId: 'usr_boss' }), { message: 'card declined' });
    refundFails = false;
    assert.deepStrictEqual(await one('SELECT status, supplier_dispute_status FROM rma_requests WHERE id = $1', [r.id]), { status: 'UNDER_REVIEW', supplier_dispute_status: 'NOT_APPLICABLE' });
    assert.strictEqual((await one('SELECT status FROM supplier_disputes WHERE rma_id = $1', [r.id])).status, 'WITHDRAWN');
    assert.deepStrictEqual(await lines(o.id, ['SALES_RETURNS_ALLOWANCES']), []);
    const done = await RMA.decideRma(r.id, 'refund', { deps, adminId: 'usr_boss' });
    assert.deepStrictEqual([done.status, done.resolution_path, done.refund_amount_gbp, done.stripe_refund_id, done.supplier_dispute_status], ['REFUNDED', 'FULL_REFUND', '20.00', 're_1', 'PENDING']);
    assert.deepStrictEqual(calls.refunds, [[o.id, '20.00', `rma_${r.rma_code}_FULL_REFUND_20.00`]]);
    assert.deepStrictEqual(await lines(o.id, ['SALES_RETURNS_ALLOWANCES', 'STRIPE_CLEARING']), [['SALES_RETURNS_ALLOWANCES', 'DEBIT', '20.00'], ['STRIPE_CLEARING', 'CREDIT', '20.00'], ['STRIPE_CLEARING', 'DEBIT', '33.49']]);
    const d = await one('SELECT supplier_platform, cn_tracking_no, claim_amount_cnh, status, cardinality(evidence_urls) AS ev FROM supplier_disputes WHERE rma_id = $1', [r.id]);
    assert.deepStrictEqual(d, { supplier_platform: '1688', cn_tracking_no: 'YT_RMA_0001', claim_amount_cnh: '60.0000', status: 'OPEN', ev: 2 }); // 20/30 of 90 CNH
    await assert.rejects(RMA.decideRma(r.id, 'refund', { deps, adminId: 'usr_boss' }), { code: 'RMA_STATE' }); // no second refund
    const p = await erp.tx((c) => L.getOrderTrueProfitability(c, { orderId: o.id }));
    assert.strictEqual(p.returns_gbp, '20.00');
  });

  await t.test('Path 1: free replacement instead of a refund', async () => {
    const o = await paidOrder({ prices: [12] });
    const r = await RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', evidenceUrls: ['https://cdn.example.test/broken.webp'] }, { deps, now });
    const out = await RMA.decideRma(r.id, 'replacement', { deps, adminId: 'usr_boss' });
    assert.deepStrictEqual([out.status, out.resolution_path, out.replacement_order_id, out.supplier_dispute_status], ['RESOLVED', 'REPLACEMENT', 'ord_ffffff000001', 'PENDING']);
    assert.deepStrictEqual(calls.replacements.at(-1), [o.id, ['1'], r.rma_code]);
    assert.strictEqual((await one('SELECT supplier_platform FROM supplier_disputes WHERE rma_id = $1', [r.id])).supplier_platform, 'UNKNOWN'); // no parcel recorded
    assert.deepStrictEqual(await lines(o.id, ['SALES_RETURNS_ALLOWANCES']), []); // no money moved
  });

  await t.test('Path 2 ≤ £45: three offers; 110% store credit (keep item) or 50% refund (keep item)', async () => {
    const o = await paidOrder({ prices: [30, 10] }); // value £30 for line 1
    const r = await RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND', lines: ['1'] }, { deps, now });
    assert.strictEqual(r.status, 'OFFERED');
    assert.deepStrictEqual(r.offers.map((x) => [x.option, x.amount_gbp]), [['PARTIAL_REFUND_KEEP_ITEM', '15.00'], ['STORE_CREDIT', '33.00'], ['RETURN_FOR_FULL_REFUND', '30.00']]);
    await assert.rejects(RMA.chooseOffer(r.id, 'STORE_CREDIT', { deps, customerId: 'usr_mallory' }), { code: 'RMA_NOT_FOUND' });
    const credit = await RMA.chooseOffer(r.id, 'STORE_CREDIT', { deps, customerId: 'usr_alice' });
    assert.deepStrictEqual([credit.status, credit.resolution_path, credit.store_credit_amount], ['RESOLVED', 'STORE_CREDIT', '33.00']);
    assert.deepStrictEqual(calls.wallet.at(-1), [o.id, '33.00', r.rma_code]);
    assert.deepStrictEqual(await lines(o.id, ['SALES_RETURNS_ALLOWANCES', 'RETURNS_GOODWILL_EXPENSE', 'STORE_CREDIT_LIABILITY']),
      [['RETURNS_GOODWILL_EXPENSE', 'DEBIT', '3.00'], ['SALES_RETURNS_ALLOWANCES', 'DEBIT', '30.00'], ['STORE_CREDIT_LIABILITY', 'CREDIT', '33.00']]);
    await assert.rejects(RMA.chooseOffer(r.id, 'PARTIAL_REFUND_KEEP_ITEM', { deps }), { code: 'RMA_STATE' });

    const o2 = await paidOrder({ prices: [9.99] });
    const r2 = await RMA.openRma({ orderId: o2.id, type: 'CHANGE_OF_MIND' }, { deps, now });
    const half = await RMA.chooseOffer(r2.id, 'PARTIAL_REFUND_KEEP_ITEM', { deps });
    assert.deepStrictEqual([half.status, half.resolution_path, half.refund_amount_gbp], ['REFUNDED', 'PARTIAL_REFUND', '5.00']); // 4.995 rounds half up
    assert.deepStrictEqual(calls.refunds.at(-1), [o2.id, '5.00', `rma_${r2.rma_code}_PARTIAL_REFUND_5.00`]);
  });

  await t.test('Path 2 > £45: label to the UK local hub, inspection → hub stock + refund; outside UK/EU not eligible', async () => {
    const o = await paidOrder({ prices: [60] });
    const r = await RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND' }, { deps, now });
    assert.deepStrictEqual([r.status, r.resolution_path, r.return_hub], ['AWAITING_RETURN', 'RETURN_TO_LOCAL_HUB', 'UK-HUB']);
    assert.match(r.return_label_ref, /^RTN-[0-9A-F]{8}$/);
    await assert.rejects(RMA.recordHubInspection(r.id, { condition: 'RESELLABLE', adminId: 'usr_wh', refundGbp: '40.00' }), { code: 'RMA_NOTE_REQUIRED' });
    // Warehouse inspection: stock + agreed amount, but no money moves; the admin's refund decision pays it.
    const before = calls.refunds.length;
    const inspected = await RMA.recordHubInspection(r.id, { condition: 'RESELLABLE', adminId: 'usr_wh', deps });
    assert.deepStrictEqual([inspected.status, inspected.resolution_path, inspected.inspection_condition, inspected.refund_amount_gbp, calls.refunds.length], ['APPROVED', 'FULL_REFUND', 'RESELLABLE', '60.00', before]);
    const done = await RMA.decideRma(r.id, 'refund', { deps, adminId: 'usr_boss' });
    assert.deepStrictEqual([done.status, done.refund_amount_gbp], ['REFUNDED', '60.00']);
    const stock = (await pool.query('SELECT hub_code, title, qty, condition, status FROM local_hub_inventory WHERE rma_id = $1', [r.id])).rows;
    assert.deepStrictEqual(stock, [{ hub_code: 'UK-HUB', title: 'Item 1', qty: 1, condition: 'RESELLABLE', status: 'IN_STOCK' }]);

    const fr = await paidOrder({ prices: [80], country: 'FR' });
    assert.strictEqual((await RMA.openRma({ orderId: fr.id, type: 'CHANGE_OF_MIND' }, { deps, now })).return_hub, 'EU-HUB');
    const us = await paidOrder({ prices: [80], country: 'US' });
    await assert.rejects(RMA.openRma({ orderId: us.id, type: 'CHANGE_OF_MIND' }, { deps, now }), { code: 'RMA_NOT_ELIGIBLE' });
    const late = await paidOrder({ prices: [10], deliveredAt: null });
    await assert.rejects(RMA.openRma({ orderId: late.id, type: 'CHANGE_OF_MIND' }, { deps, now }), { code: 'RMA_NOT_DELIVERED' });
  });

  await t.test('Path 3: failed delivery → alert; pickup → alert; RTS → local hub; delivered → closed', async () => {
    const o1 = await paidOrder({ prices: [25], deliveredAt: null, buyer: 'usr_bob', address: { line1: '5 Bob Lane', phone: '+44 7700 900555' } });
    const o2 = await paidOrder({ prices: [15], deliveredAt: null, buyer: 'usr_bob', address: { line1: '5 Bob Lane', phone: '+44 7700 900555' } });
    const g = await A.assignOrderToConsolidationGroup(o1, { now });
    await A.assignOrderToConsolidationGroup(o2, { now });
    await pool.query("UPDATE consolidation_groups SET status = 'DISPATCHED', carrier_locked = TRUE WHERE id = $1", [g.group_id]);
    await pool.query("INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, international_tracking_no, status) VALUES ($1, 'SFC', 'SFC-EUR-PLUS', 'SFCGB7000001', 'PACKED')", [g.group_id]);
    const ev = (id, status, extra = {}) => RMA.handleCarrierTrackingEvent({ event_id: id, tracking_no: 'SFCGB7000001', status, occurred_at: '2026-12-12T09:00:00Z', ...extra }, { deps });
    const a = await ev('trk_000001', 'FAILED_DELIVERY');
    assert.strictEqual(a.alerts.length, 2);
    await RMA.afterTrackingEvent(a, { deps });
    assert.deepStrictEqual(calls.alerts.slice(-2).sort(), [[o1.id, 'FAILED_DELIVERY'], [o2.id, 'FAILED_DELIVERY']].sort());
    assert.strictEqual((await ev('trk_000001', 'FAILED_DELIVERY')).duplicate, true);
    assert.strictEqual((await ev('trk_000002', 'FAILED_DELIVERY')).alerts.length, 0); // same status again: no second alert
    const b = await ev('trk_000003', 'AVAILABLE_FOR_PICKUP', { location: 'Post Office, SW1' });
    assert.strictEqual(b.alerts.length, 2);
    const rts = (await pool.query("SELECT status, resolution_path, carrier_status, pickup_deadline FROM rma_requests WHERE rma_type = 'UNDELIVERED_RTS' AND order_id = $1", [o1.id])).rows;
    assert.deepStrictEqual([rts.length, rts[0].status, rts[0].resolution_path, rts[0].carrier_status, rts[0].pickup_deadline.toISOString()], [1, 'OPEN', 'RESCHEDULE_DELIVERY', 'AVAILABLE_FOR_PICKUP', '2026-12-19T09:00:00.000Z']);
    const c = await ev('trk_000004', 'RETURNED_TO_SENDER');
    assert.deepStrictEqual(c.routed.map((x) => x.hub), ['UK-HUB', 'UK-HUB']);
    await RMA.afterTrackingEvent(c, { deps });
    assert.strictEqual(calls.admin.length, 2);
    const r1 = await one("SELECT id, status, return_hub FROM rma_requests WHERE rma_type = 'UNDELIVERED_RTS' AND order_id = $1", [o1.id]);
    assert.deepStrictEqual([r1.status, r1.return_hub], ['AWAITING_RETURN', 'UK-HUB']);
    const back = await RMA.recordHubInspection(r1.id, { condition: 'RESELLABLE', adminId: 'usr_wh', deps });
    assert.strictEqual(back.status, 'APPROVED'); // RTS waits for the admin's refund / close decision
    const refunded = await RMA.decideRma(r1.id, 'refund', { deps, adminId: 'usr_boss' });
    assert.deepStrictEqual([refunded.status, refunded.refund_amount_gbp], ['REFUNDED', '25.00']);
    // Another package delivered: the order is marked delivered (starts the return window).
    const o3 = await paidOrder({ prices: [5], deliveredAt: null, buyer: 'usr_cara', address: { line1: '9 Cara Road', phone: '+44 7700 900999' } });
    const g3 = await A.assignOrderToConsolidationGroup(o3, { now });
    await pool.query("INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, international_tracking_no, status) VALUES ($1, 'SFC', 'SFC-EUR-PLUS', 'SFCGB7000003', 'PACKED')", [g3.group_id]);
    const d = await RMA.handleCarrierTrackingEvent({ event_id: 'trk_000005', tracking_no: 'SFCGB7000003', status: 'DELIVERED', occurred_at: '2026-12-13T15:00:00Z' }, { deps });
    await RMA.afterTrackingEvent(d, { deps, occurredAt: '2026-12-13T15:00:00Z' });
    assert.deepStrictEqual(calls.delivered.at(-1), [o3.id, '2026-12-13T15:00:00.000Z']);
    assert.strictEqual((await RMA.handleCarrierTrackingEvent({ event_id: 'trk_000006', tracking_no: 'UNKNOWN0001', status: 'DELIVERED' }, { deps })).unknown, true);
  });

  await t.test('each item is compensated once (any RMA type, shop returns too)', async () => {
    const o = await paidOrder({ prices: [20, 10] });
    const r = await RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND', lines: ['1'] }, { deps, now });
    await RMA.chooseOffer(r.id, 'STORE_CREDIT', { deps });
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND', lines: ['1'] }, { deps, now }), { code: 'RMA_ALREADY_CLAIMED' });
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'DAMAGED_DEFECTIVE', evidenceUrls: ['https://cdn.example.test/x.jpg'] }, { deps, now }), { code: 'RMA_ALREADY_CLAIMED' }); // all lines include 1
    shopReturns.set(o.id, ['2']);
    await assert.rejects(RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND', lines: ['2'] }, { deps, now }), { code: 'RMA_ALREADY_CLAIMED' });
    // A rejected RMA does not block a new one.
    const o2 = await paidOrder({ prices: [20] });
    const bad = await RMA.openRma({ orderId: o2.id, type: 'DAMAGED_DEFECTIVE', evidenceUrls: ['https://cdn.example.test/y.jpg'] }, { deps, now });
    await RMA.decideRma(bad.id, 'reject', { deps, adminId: 'usr_boss', note: 'photo shows no damage' });
    assert.strictEqual((await RMA.openRma({ orderId: o2.id, type: 'CHANGE_OF_MIND' }, { deps, now })).status, 'OFFERED');
  });

  await t.test('refunds: unknown outcome stays APPROVED (same key on retry, no other option); offers without card refunds', async () => {
    const o = await paidOrder({ prices: [9.99] });
    const r = await RMA.openRma({ orderId: o.id, type: 'CHANGE_OF_MIND' }, { deps, now });
    refundTimesOut = true;
    await assert.rejects(RMA.chooseOffer(r.id, 'PARTIAL_REFUND_KEEP_ITEM', { deps }), { code: 'RMA_REFUND_UNCONFIRMED' });
    refundTimesOut = false;
    assert.deepStrictEqual(await one('SELECT status, resolution_path FROM rma_requests WHERE id = $1', [r.id]), { status: 'APPROVED', resolution_path: 'PARTIAL_REFUND' });
    await assert.rejects(RMA.chooseOffer(r.id, 'STORE_CREDIT', { deps }), { code: 'RMA_STATE' }); // no second payout
    const done = await RMA.chooseOffer(r.id, 'PARTIAL_REFUND_KEEP_ITEM', { deps });
    assert.deepStrictEqual([done.status, calls.refunds.at(-1)[2]], ['REFUNDED', `rma_${r.rma_code}_PARTIAL_REFUND_5.00`]);
    // Card refunds off: no partial refund is offered; an RMA without offers answers 409, not 500.
    const o2 = await paidOrder({ prices: [12] });
    const off = await RMA.openRma({ orderId: o2.id, type: 'CHANGE_OF_MIND' }, { deps: { ...deps, cardRefundsEnabled: () => false }, now });
    assert.deepStrictEqual(off.offers.map((x) => x.option), ['STORE_CREDIT', 'RETURN_FOR_FULL_REFUND']);
    await assert.rejects(RMA.chooseOffer(off.id, 'PARTIAL_REFUND_KEEP_ITEM', { deps }), { code: 'RMA_STATE' });
    const o3 = await paidOrder({ prices: [12] });
    const dmg = await RMA.openRma({ orderId: o3.id, type: 'DAMAGED_DEFECTIVE', evidenceUrls: ['https://cdn.example.test/z.jpg'] }, { deps, now });
    await assert.rejects(RMA.chooseOffer(dmg.id, 'STORE_CREDIT', { deps }), { code: 'RMA_STATE' });
    // Inspected change of mind with a deduction: a refused refund keeps it APPROVED with the agreed amount.
    const o4 = await paidOrder({ prices: [70] });
    const big = await RMA.openRma({ orderId: o4.id, type: 'CHANGE_OF_MIND' }, { deps, now });
    refundFails = true;
    await assert.rejects(RMA.recordHubInspection(big.id, { condition: 'REFURBISH', adminId: 'usr_boss', refundGbp: '50.00', note: 'scuffed corner', refund: true, deps }), { message: 'card declined' });
    refundFails = false;
    assert.deepStrictEqual(await one('SELECT status, resolution_path, refund_amount_gbp FROM rma_requests WHERE id = $1', [big.id]), { status: 'APPROVED', resolution_path: 'FULL_REFUND', refund_amount_gbp: '50.00' });
    const paid = await RMA.decideRma(big.id, 'refund', { deps, adminId: 'usr_boss' });
    assert.deepStrictEqual([paid.status, paid.refund_amount_gbp, calls.refunds.at(-1)[1]], ['REFUNDED', '50.00', '50.00']);
  });

  await t.test('Path 3: refused RTS refund keeps it actionable; stale and post-return events change nothing', async () => {
    const addr = { line1: '3 Erin Way', phone: '+44 7700 900333' };
    const o = await paidOrder({ prices: [18], deliveredAt: null, buyer: 'usr_erin', address: addr });
    const g = await A.assignOrderToConsolidationGroup(o, { now });
    await pool.query("INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, international_tracking_no, status) VALUES ($1, 'SFC', 'SFC-EUR-PLUS', 'SFCGB7000009', 'PACKED')", [g.group_id]);
    const ev = (id, status, at) => RMA.handleCarrierTrackingEvent({ event_id: id, tracking_no: 'SFCGB7000009', status, occurred_at: at }, { deps });
    await ev('trk_e00001', 'RETURNED_TO_SENDER', '2026-12-14T10:00:00Z');
    const late = await ev('trk_e00002', 'FAILED_DELIVERY', '2026-12-12T10:00:00Z'); // older, arrives later
    assert.deepStrictEqual([late.stale, late.alerts.length], [true, 0]);
    const delivered = await ev('trk_e00003', 'DELIVERED', '2026-12-15T10:00:00Z'); // newer, but the parcel is going to the hub
    assert.deepStrictEqual(delivered.delivered, []);
    const rts = await one("SELECT id, status, resolution_path FROM rma_requests WHERE rma_type = 'UNDELIVERED_RTS' AND order_id = $1", [o.id]);
    assert.deepStrictEqual([rts.status, rts.resolution_path], ['AWAITING_RETURN', 'RETURN_TO_LOCAL_HUB']);
    await RMA.recordHubInspection(rts.id, { condition: 'RESELLABLE', adminId: 'usr_wh', deps });
    refundFails = true;
    await assert.rejects(RMA.decideRma(rts.id, 'refund', { deps, adminId: 'usr_boss' }), { message: 'card declined' });
    refundFails = false;
    assert.deepStrictEqual(await one('SELECT status, resolution_path FROM rma_requests WHERE id = $1', [rts.id]), { status: 'APPROVED', resolution_path: 'RETURN_TO_LOCAL_HUB' });
    assert.strictEqual((await RMA.decideRma(rts.id, 'close', { deps, adminId: 'usr_boss', note: 'Re-delivered by courier' })).status, 'CLOSED');
  });

  await t.test('admin: force release (all in, window open), split (ship the ready order, keep waiting for the rest)', async () => {
    const dave = { line1: '7 Dave Road', phone: '+44 7700 900777' };
    const o1 = await paidOrder({ prices: [10], deliveredAt: null, buyer: 'usr_dave', address: dave });
    const g = await A.assignOrderToConsolidationGroup({ ...o1, lines: [{ seller_id: 's1', qty: 1, weight_kg: 0.2 }] }, { now });
    await erp.tx((c) => G.registerParcel(c, { orderId: o1.id, cnTrackingNo: 'YT_DAVE_1', supplierPlatform: 'TAOBAO', cogsCnh: 10 }));
    await assert.rejects(ADM.forceRelease(g.group_id, { adminId: 'usr_boss' }), { code: 'ERP_PARCELS_MISSING' });
    await A.handleInboundParcelArrival('YT_DAVE_1', { weightKg: 0.2, l: 10, w: 10, h: 5 }, { now });
    const list = await ADM.listConsolidation();
    const row = list.find((x) => x.group_code === g.group_code);
    assert.deepStrictEqual([row.progress_pct, row.can_force_release, row.can_split, row.weight.basis, row.weight.actual_kg, row.weight.volumetric_kg], [100, true, false, 'ARRIVED_PARCELS', '0.200', '0.063']);
    const fr = await ADM.forceRelease(g.group_id, { adminId: 'usr_boss' });
    assert.deepStrictEqual([fr.group.status, fr.group.carrier_locked], ['READY_FOR_REPACK', true]);
    await assert.rejects(ADM.forceRelease(g.group_id, { adminId: 'usr_boss' }), { code: 'ERP_GROUP_LOCKED' });

    const eve = { line1: '3 Eve Street', phone: '+44 7700 900333' };
    const a = await paidOrder({ prices: [10], deliveredAt: null, buyer: 'usr_eve', address: eve });
    const b = await paidOrder({ prices: [20], deliveredAt: null, buyer: 'usr_eve', address: eve });
    const ge = await A.assignOrderToConsolidationGroup({ ...a, lines: [{ seller_id: 's1', qty: 1, weight_kg: 0.2 }] }, { now });
    await A.assignOrderToConsolidationGroup({ ...b, lines: [{ seller_id: 's2', qty: 1, weight_kg: 0.2 }, { seller_id: 's3', qty: 1, weight_kg: 0.2 }] }, { now });
    for (const [o, tr] of [[a, 'YT_EVE_A'], [b, 'YT_EVE_B1'], [b, 'YT_EVE_B2']]) await erp.tx((c) => G.registerParcel(c, { orderId: o.id, cnTrackingNo: tr, supplierPlatform: 'TAOBAO', cogsCnh: 10 }));
    await assert.rejects(ADM.splitMissing(ge.group_id, { adminId: 'usr_boss', now }), { code: 'ERP_NOTHING_READY' });
    await A.handleInboundParcelArrival('YT_EVE_A', { weightKg: 0.2, l: 10, w: 10, h: 5 }, { now });
    await A.handleInboundParcelArrival('YT_EVE_B1', { weightKg: 0.2, l: 10, w: 10, h: 5 }, { now });
    const s = await ADM.splitMissing(ge.group_id, { adminId: 'usr_boss', now });
    assert.deepStrictEqual([s.released.orders, s.released.group.status, s.released.group.expected_parcel_count, s.released.group.arrived_parcel_count], [[a.id], 'READY_FOR_REPACK', 1, 1]);
    assert.deepStrictEqual([s.waiting.orders, s.waiting.group.status, s.waiting.group.expected_parcel_count, s.waiting.group.arrived_parcel_count], [[b.id], 'WAITING_PARCELS', 2, 1]);
    assert.strictEqual((await one('SELECT consolidation_group_id FROM inbound_supplier_parcels WHERE cn_tracking_no = $1', ['YT_EVE_B2'])).consolidation_group_id, s.waiting.group.id);
    // The late parcel completes the new group; it releases on the next sweep.
    const late = await A.handleInboundParcelArrival('YT_EVE_B2', { weightKg: 0.2, l: 10, w: 10, h: 5 }, { now: new Date(now.getTime() + 60e3) });
    assert.deepStrictEqual([late.group.status, late.group.carrier_locked], ['READY_FOR_REPACK', true]);
  });

  await t.test('admin ledger summary: balanced totals, pending auto-pay approval, packaging alert; owner approves', async () => {
    await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                      VALUES ('PKG-KINAN-BOX-S', 'SFC-Y7422', 25, 20, 10, 5, 0.45, 40, 100), ('PKG-KINAN-CARD', 'SFC-Y7422', 15, 10, 0, 0.01, 0.05, 900, 100)`);
    const big = await paidOrder({ prices: [200], deliveredAt: null, buyer: 'usr_fay', address: { line1: '1 Fay Way', phone: '+44 7700 900111' } });
    const ap = await erp.tx((c) => L.reserveAutoPay(c, { orderId: big.id, amountCnh: '1600', orderGbp: '203.99', now }));
    assert.strictEqual(ap.status, 'PENDING_OWNER_APPROVAL');
    const s = await ADM.ledgerSummary({ now });
    assert.strictEqual(s.totals.balanced, true);
    assert.deepStrictEqual(s.approvals.map((x) => x.order_id), [big.id]);
    assert.deepStrictEqual(s.packaging_alerts.map((p) => [p.sku, p.level]), [['PKG-KINAN-BOX-S', 'warning']]);
    assert.ok(s.balances.some((b) => b.account_code === 'SALES_RETURNS_ALLOWANCES'));
    const d = await ADM.decideApproval(big.id, { approve: true, adminId: 'usr_boss' });
    assert.deepStrictEqual([d.status, d.decided_by], ['APPROVED', 'usr_boss']);
    await assert.rejects(ADM.decideApproval(big.id, { approve: true, adminId: 'usr_boss' }), { code: 'ERP_NOTHING_PENDING' });
  });
});
