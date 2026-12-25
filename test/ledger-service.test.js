// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Accounting engine (src/services/money/ledgerService.js).
   Part 1 — unit tests, no database: every posting balances in GBP across EUR, GBP, USD and CNH; amounts worked by hand.
   Part 2 — real PostgreSQL (KINAN_TEST_PG=1): postings, idempotency, auto-pay caps, low-balance alerts, profitability. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const S = require('../src/services/money/ledgerService');
const { scaled } = require('../src/erp/calc');

const warnings = [];
S.setLogger({ warn: (m) => warnings.push(m), log() {}, error() {} });
const rows = (lines) => lines.map((l) => [l.account_code, l.entry_type, l.original_currency, l.original_amount, l.amount_gbp]);
const assertBalanced = (lines) => { const t = S.totals(lines); assert.ok(t.balanced, `unbalanced: ${t.debit_gbp} vs ${t.credit_gbp}`); return t; };
const settled = (amount, fee, exchangeRate = null) => ({ source: 'stripe', balance_transaction_id: 'txn_test', gross_pence: BigInt(amount), fee_pence: BigInt(fee), net_pence: BigInt(amount - fee), exchange_rate: exchangeRate });

// ------------------------------------------------------------------ Part 1: unit tests ---------------------------

test('GBP order paid: Stripe actual fee, net to clearing, revenue + shipping credited', () => {
  // £20.00 goods + £4.99 shipping = £24.99; Stripe fee £0.57, net £24.42
  const { lines, estimated } = S.buildOrderPaidLines({ order_id: 'ord_gbp', payment_intent_id: 'pi_gbp', currency: 'GBP', goods_amount: '20.00', shipping_amount: '4.99', settlement: settled(2499, 57) });
  assert.strictEqual(estimated, false);
  assert.deepStrictEqual(rows(lines), [
    ['STRIPE_CLEARING', 'DEBIT', 'GBP', '24.4200', '24.42'],
    ['STRIPE_FEES', 'DEBIT', 'GBP', '0.5700', '0.57'],
    ['SALES_REVENUE', 'CREDIT', 'GBP', '20.0000', '20.00'],
    ['SHIPPING_COLLECTED', 'CREDIT', 'GBP', '4.9900', '4.99']]);
  assert.deepStrictEqual(assertBalanced(lines), { debit_gbp: '24.99', credit_gbp: '24.99', balanced: true });
  assert.ok(lines.every((l) => l.order_id === 'ord_gbp'));
});

test('EUR order paid: Stripe exchange rate, credits equal Stripe GBP gross exactly', () => {
  // €30 + €5 at 0.8571; Stripe settled £30.00 gross, £0.95 fee. Shipping €5 × 0.8571 = 4.2855 → £4.29; goods = 30.00 − 4.29
  const { lines } = S.buildOrderPaidLines({ order_id: 'ord_eur', payment_intent_id: 'pi_eur', currency: 'EUR', goods_amount: 30, shipping_amount: 5, settlement: settled(3000, 95, 0.8571) });
  assert.deepStrictEqual(rows(lines), [
    ['STRIPE_CLEARING', 'DEBIT', 'GBP', '29.0500', '29.05'],
    ['STRIPE_FEES', 'DEBIT', 'GBP', '0.9500', '0.95'],
    ['SALES_REVENUE', 'CREDIT', 'EUR', '30.0000', '25.71'],
    ['SHIPPING_COLLECTED', 'CREDIT', 'EUR', '5.0000', '4.29']]);
  assert.strictEqual(lines[2].fx_rate_to_gbp, '0.85710000');
  assertBalanced(lines);
});

test('USD order paid, Stripe permission missing: fallback fee, warning logged, marked ESTIMATED', async () => {
  warnings.length = 0;
  const stripeApi = { retrieveBalanceTransaction: async () => { throw Object.assign(new Error('The provided key does not have the required permissions'), { httpStatus: 403 }); } };
  const settlement = await S.resolveStripeSettlement({ payment_intent_id: 'pi_usd' }, { stripeApi });
  assert.deepStrictEqual(settlement, { source: 'fallback', reason: 'permission_denied' });
  assert.match(warnings[0], /pi_usd.*fallback fee rate/);
  // $50 at 0.79 = £39.50; fallback fee 3.25% = 1.28375 → £1.28, + £0.20 = £1.48; net £38.02
  const { lines, estimated } = S.buildOrderPaidLines({ order_id: 'ord_usd', payment_intent_id: 'pi_usd', currency: 'USD', goods_amount: '45', shipping_amount: '5', fx_rate_to_gbp: '0.79', settlement });
  assert.strictEqual(estimated, true);
  assert.deepStrictEqual(rows(lines), [
    ['STRIPE_CLEARING', 'DEBIT', 'GBP', '38.0200', '38.02'],
    ['STRIPE_FEES', 'DEBIT', 'GBP', '1.4800', '1.48'],
    ['SALES_REVENUE', 'CREDIT', 'USD', '45.0000', '35.55'],
    ['SHIPPING_COLLECTED', 'CREDIT', 'USD', '5.0000', '3.95']]);
  assert.match(lines[1].description, /ESTIMATED/);
  assertBalanced(lines);
});

test('Stripe: not yet settled → fallback; network error → thrown (caller retries)', async () => {
  assert.strictEqual((await S.resolveStripeSettlement({ payment_intent_id: 'pi_x' }, { stripeApi: { retrieveBalanceTransaction: async () => null } })).reason, 'not_settled');
  await assert.rejects(S.resolveStripeSettlement({ payment_intent_id: 'pi_x' }, { stripeApi: { retrieveBalanceTransaction: async () => { throw Object.assign(new Error('socket hang up'), { httpStatus: undefined }); } } }), /socket hang up/);
  const ok = await S.resolveStripeSettlement({ payment_intent_id: 'pi_x' }, { stripeApi: { retrieveBalanceTransaction: async () => ({ id: 'txn_1', currency: 'gbp', amount: 2499, fee: 57, net: 2442 }) } });
  assert.deepStrictEqual([ok.source, ok.fee_pence, ok.net_pence], ['stripe', 57n, 2442n]);
  await assert.rejects(S.resolveStripeSettlement({ payment_intent_id: 'pi_x' }, { stripeApi: { retrieveBalanceTransaction: async () => ({ id: 'txn_2', currency: 'gbp', amount: 2499, fee: 57, net: 2000 }) } }), { code: 'LEDGER_SETTLEMENT_MISMATCH' });
  // GBP order whose total disagrees with what Stripe charged is refused, not silently booked
  assert.throws(() => S.buildOrderPaidLines({ order_id: 'o', payment_intent_id: 'pi_y', currency: 'GBP', goods_amount: 20, shipping_amount: 0, settlement: settled(2500, 50) }), { code: 'LEDGER_SETTLEMENT_MISMATCH' });
});

test('CNH procurement: COGS debit equals WorldFirst wallet credit', () => {
  // 1234.56 CNH × 0.109 = 134.56704 → £134.57 both sides
  const lines = S.buildProcurementLines({ order_id: 'ord_cn', supplier_platform: '1688', supplier_order_ref: '1688-99', amount_cnh: '1234.56', fx_cnh_to_gbp: '0.109' });
  assert.deepStrictEqual(rows(lines), [
    ['COGS_SUPPLIER', 'DEBIT', 'CNH', '1234.5600', '134.57'],
    ['WORLDFIRST_CNH_WALLET', 'CREDIT', 'CNH', '1234.5600', '134.57']]);
  assertBalanced(lines);
  assert.throws(() => S.buildProcurementLines({ order_id: 'o', supplier_platform: 'AMAZON', supplier_order_ref: 'x', amount_cnh: 1, fx_cnh_to_gbp: 0.1 }), { code: 'LEDGER_BAD_INPUT' });
  assert.throws(() => S.buildProcurementLines({ order_id: 'o', supplier_platform: 'TAOBAO', supplier_order_ref: 'x', amount_cnh: 1 }), { code: 'LEDGER_FX_REQUIRED' });
});

test('treasury GBP → CNH (WorldFirst): Wise fee and FX spread booked, balanced', () => {
  // £1000 out of Wise incl. £4.50 fee; 9050 CNH received, valued at mid 0.10915 = £987.8075 → £987.81
  // spread = 1000.00 − 4.50 − 987.81 = £7.69 loss
  const lines = S.buildTreasuryLines({ transfer_id: 'tw_1', route: 'WISE_TO_WORLDFIRST', source_currency: 'GBP', source_amount: '1000', fee_amount: '4.50', target_amount: '9050', target_fx_to_gbp: '0.10915' });
  assert.deepStrictEqual(rows(lines), [
    ['WISE_GBP', 'CREDIT', 'GBP', '1000.0000', '1000.00'],
    ['WORLDFIRST_CNH_WALLET', 'DEBIT', 'CNH', '9050.0000', '987.81'],
    ['BANK_FEES', 'DEBIT', 'GBP', '4.5000', '4.50'],
    ['FX_GAIN_LOSS', 'DEBIT', 'GBP', '7.6900', '7.69']]);
  assertBalanced(lines);
});

test('treasury EUR → CNH: every leg converted at its own rate, balanced', () => {
  // €500 at 0.8571 = £428.55; fee €2 = £1.7142 → £1.71; 3800 CNH at 0.109 = £414.20; spread £12.64 loss
  const lines = S.buildTreasuryLines({ transfer_id: 'tw_2', route: 'WISE_TO_WORLDFIRST', source_currency: 'EUR', source_amount: 500, source_fx_to_gbp: 0.8571, fee_amount: 2, target_amount: 3800, target_fx_to_gbp: 0.109 });
  assert.deepStrictEqual(rows(lines), [
    ['WISE_EUR', 'CREDIT', 'EUR', '500.0000', '428.55'],
    ['WORLDFIRST_CNH_WALLET', 'DEBIT', 'CNH', '3800.0000', '414.20'],
    ['BANK_FEES', 'DEBIT', 'EUR', '2.0000', '1.71'],
    ['FX_GAIN_LOSS', 'DEBIT', 'GBP', '12.6400', '12.64']]);
  assertBalanced(lines);
});

test('treasury USD → SFC prepaid wallet: FX gain is a credit', () => {
  // $200 out at 0.79 = £158.00; $200 in, valued at 0.80 = £160.00 → £2.00 gain
  const lines = S.buildTreasuryLines({ transfer_id: 'tw_3', route: 'WISE_TO_CARRIER', carrier: 'SFC', source_currency: 'USD', source_amount: 200, source_fx_to_gbp: '0.79', target_amount: 200, target_fx_to_gbp: '0.80' });
  assert.deepStrictEqual(rows(lines), [
    ['WISE_USD', 'CREDIT', 'USD', '200.0000', '158.00'],
    ['CARRIER_PREPAID_USD', 'DEBIT', 'USD', '200.0000', '160.00'],
    ['FX_GAIN_LOSS', 'CREDIT', 'GBP', '2.0000', '2.00']]);
  assertBalanced(lines);
});

test('treasury guardrails: suspicious spread, wrong route currency, missing carrier', () => {
  const base = { transfer_id: 'tw_4', route: 'WISE_TO_WORLDFIRST', source_currency: 'GBP', source_amount: 1000, target_amount: 8000, target_fx_to_gbp: 0.109 }; // £872 received for £1000: 12.8% spread
  assert.throws(() => S.buildTreasuryLines(base), { code: 'ERP_FX_SPREAD_SUSPICIOUS' });
  assertBalanced(S.buildTreasuryLines({ ...base, allow_large_spread: true }));
  assert.throws(() => S.buildTreasuryLines({ ...base, source_currency: 'USD' }), { code: 'LEDGER_BAD_CURRENCY' });
  assert.throws(() => S.buildTreasuryLines({ ...base, route: 'WISE_TO_CARRIER', target_amount: 100, target_fx_to_gbp: 0.79 }), /carrier/);
  assert.throws(() => S.buildTreasuryLines({ ...base, source_currency: 'GBP', fee_amount: 1000 }), { code: 'LEDGER_BAD_AMOUNT' });
});

test('logistics cost: three USD expenses = carrier wallet credit = package GBP total', () => {
  // $9.375 + $2.00 + $0.45 at 0.79 → 7.41 + 1.58 + 0.36 = 9.35 per line; package total (rounded once) = 9.34 → −1p on the largest line
  const pkg = { id: 'pkg_1', consolidation_group_id: 'grp', carrier_code: 'SFC', shipping_cost_usd: '9.3750', repack_total_fee_usd: '2.0000', packaging_cost_usd: '0.4500', fx_usd_to_gbp: '0.79000000', total_logistics_cost_gbp: '9.34' };
  const lines = S.buildLogisticsLines(pkg);
  assert.deepStrictEqual(rows(lines), [
    ['SHIPPING_EXPENSE_DDP', 'DEBIT', 'USD', '9.3750', '7.40'],
    ['REPACKAGING_EXPENSE', 'DEBIT', 'USD', '2.0000', '1.58'],
    ['PACKAGING_MATERIALS_EXPENSE', 'DEBIT', 'USD', '0.4500', '0.36'],
    ['CARRIER_PREPAID_USD', 'CREDIT', 'USD', '11.8250', '9.34']]);
  assertBalanced(lines);
  assert.strictEqual(S.buildLogisticsLines({ ...pkg, packaging_cost_usd: 0, total_logistics_cost_gbp: undefined }).length, 3); // zero line dropped
  assert.throws(() => S.buildLogisticsLines({ ...pkg, total_logistics_cost_gbp: '12.00' }), { code: 'LEDGER_PACKAGE_MISMATCH' });
});

test('every posting type balances for 5,000 random amounts in EUR, GBP, USD and CNH', () => {
  const rnd = (max, dp) => (Math.random() * max).toFixed(dp);
  const rate = (lo, hi) => (lo + Math.random() * (hi - lo)).toFixed(8);
  const seen = new Set();
  for (let i = 0; i < 5000; i++) {
    const cur = ['EUR', 'GBP', 'USD'][i % 3];
    const fx = cur === 'GBP' ? '1' : cur === 'EUR' ? rate(0.82, 0.9) : rate(0.74, 0.82);
    const goods = (1 + Math.random() * 500).toFixed(2); const ship = rnd(30, 2);
    const order = S.buildOrderPaidLines({ order_id: `o${i}`, payment_intent_id: `pi_${i}`, currency: cur, goods_amount: goods, shipping_amount: ship, fx_rate_to_gbp: fx });
    const src = ['GBP', 'EUR'][i % 2];
    const sfx = src === 'GBP' ? '1' : rate(0.84, 0.88);
    const srcAmt = (100 + Math.random() * 5000).toFixed(2);
    const mid = rate(0.105, 0.112);
    const cnh = ((Number(srcAmt) * Number(sfx) * (1 - Math.random() * 0.03)) / Number(mid)).toFixed(2); // up to 3% spread
    const sets = [
      order.lines,
      S.buildProcurementLines({ order_id: `o${i}`, supplier_platform: 'TAOBAO', supplier_order_ref: `t${i}`, amount_cnh: (1 + Math.random() * 3000).toFixed(2), fx_cnh_to_gbp: mid }),
      S.buildTreasuryLines({ transfer_id: `w${i}`, route: 'WISE_TO_WORLDFIRST', source_currency: src, source_amount: srcAmt, source_fx_to_gbp: sfx, fee_amount: rnd(5, 2), target_amount: cnh, target_fx_to_gbp: mid }),
      S.buildLogisticsLines({ id: `p${i}`, consolidation_group_id: 'g', shipping_cost_usd: rnd(60, 4), repack_total_fee_usd: rnd(5, 4), packaging_cost_usd: rnd(2, 4), fx_usd_to_gbp: rate(0.74, 0.82) })
    ];
    for (const lines of sets) {
      assertBalanced(lines);
      for (const l of lines) {
        seen.add(l.original_currency);
        assert.ok(scaled(l.amount_gbp, 2) > 0n, 'no zero lines');
        if (l.original_currency === 'GBP') assert.strictEqual(scaled(l.original_amount, 4), scaled(l.amount_gbp, 2) * 100n, 'GBP lines carry rate 1');
      }
    }
  }
  assert.deepStrictEqual([...seen].sort(), ['CNH', 'EUR', 'GBP', 'USD']);
});

test('unsupported currency or missing FX rate is refused', () => {
  assert.throws(() => S.buildOrderPaidLines({ order_id: 'o', payment_intent_id: 'pi_1', currency: 'JPY', goods_amount: 1, fx_rate_to_gbp: 0.005 }), { code: 'LEDGER_BAD_CURRENCY' });
  assert.throws(() => S.buildOrderPaidLines({ order_id: 'o', payment_intent_id: 'pi_1', currency: 'EUR', goods_amount: 1 }), { code: 'LEDGER_FX_REQUIRED' });
  assert.throws(() => S.buildOrderPaidLines({ order_id: 'o', payment_intent_id: 'pi_1', currency: 'GBP', goods_amount: 0, shipping_amount: 0 }), { code: 'LEDGER_BAD_AMOUNT' });
});

test('auto-pay cap: 1400 CNH / £150 per order and the daily cap, boundaries inclusive', () => {
  const limits = { perOrderCnh: '1400', perOrderGbp: '150', dailyCnh: '7000' };
  assert.strictEqual(S.checkAutoPayCap('1400', '150', { limits }).status, 'AUTO_APPROVED');
  assert.strictEqual(S.checkAutoPayCap('1400.01', '10', { limits }).status, 'PENDING_OWNER_APPROVAL');
  const both = S.checkAutoPayCap('2000', '150.01', { limits });
  assert.strictEqual(both.reasons.length, 2);
  assert.strictEqual(S.checkAutoPayCap('1000', '100', { limits, spentTodayCnh: '6000' }).status, 'AUTO_APPROVED');   // exactly 7000
  assert.match(S.checkAutoPayCap('1000', '100', { limits, spentTodayCnh: '6000.01' }).reasons[0], /daily auto-spend cap/);
  assert.throws(() => S.checkAutoPayCap('0', '10', { limits }), { code: 'LEDGER_BAD_AMOUNT' });
});

// ------------------------------------------------------------------ Part 2: real PostgreSQL ----------------------

test('accounting engine on PostgreSQL', { skip: process.env.KINAN_TEST_PG !== '1' && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_led_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 6, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  const prev = { ...process.env };
  process.env.ERP_ENABLED = '1';
  erp.setPool(pool);
  t.after(async () => {
    for (const k of ['ERP_ENABLED', 'ERP_AUTOPAY_DAILY_CAP_CNH']) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; }
    await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end();
  });
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];

  await t.test('postings land balanced in every currency and are idempotent', async () => {
    const paid = { order_id: 'ord_00000a', payment_intent_id: 'pi_p1', currency: 'EUR', goods_amount: 30, shipping_amount: 5, settlement: settled(3000, 95, 0.8571) };
    const [a, b] = await Promise.all([erp.tx((c) => S.postCustomerOrderPaid(c, paid)), erp.tx((c) => S.postCustomerOrderPaid(c, paid))]);
    assert.deepStrictEqual([a.duplicate, b.duplicate].sort(), [false, true]);
    await erp.tx((c) => S.postTreasuryTransfer(c, { transfer_id: 'tw_db1', route: 'WISE_TO_WORLDFIRST', source_currency: 'GBP', source_amount: '1000', fee_amount: '4.50', target_amount: '9050', target_fx_to_gbp: '0.10915' }));
    await erp.tx((c) => S.postTreasuryTransfer(c, { transfer_id: 'tw_db2', route: 'WISE_TO_CARRIER', carrier: '4PX', source_currency: 'USD', source_amount: 200, source_fx_to_gbp: '0.79', target_amount: 200, target_fx_to_gbp: '0.79' }));
    const per = (await pool.query(`SELECT original_currency, SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS net
                                     FROM ledger_entries GROUP BY 1 ORDER BY 1`)).rows;
    assert.deepStrictEqual(per.map((r) => r.original_currency), ['CNH', 'EUR', 'GBP', 'USD']);
    assert.strictEqual((await one(`SELECT SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS s FROM ledger_entries`)).s, '0.00');
  });

  await t.test('procurement needs approval; the daily cap holds under concurrent orders', async () => {
    process.env.ERP_AUTOPAY_DAILY_CAP_CNH = '2000';
    const buy = (orderId, cnh) => erp.tx((c) => S.postChinaProcurement(c, { order_id: orderId, supplier_platform: 'TAOBAO', supplier_order_ref: `tb-${orderId}`, amount_cnh: cnh, fx_cnh_to_gbp: '0.109' }));
    await assert.rejects(buy('ord_00000a', '100'), { code: 'ERP_PROCUREMENT_NOT_APPROVED' });
    const reserve = (orderId, cnh, gbp) => erp.tx((c) => S.reserveAutoPay(c, { orderId, amountCnh: cnh, orderGbp: gbp }));
    const [r1, r2] = await Promise.all([reserve('ord_00000a', '1200', '35'), reserve('ord_00000b', '1200', '40')]);
    assert.deepStrictEqual([r1.status, r2.status].sort(), ['AUTO_APPROVED', 'PENDING_OWNER_APPROVAL']); // 2400 > 2000: only one fits
    assert.strictEqual((await reserve('ord_00000a', '1200', '35')).duplicate, true);
    assert.strictEqual((await reserve('ord_00000d', '1500', '20')).status, 'PENDING_OWNER_APPROVAL');      // per-order CNH cap
    const auto = r1.status === 'AUTO_APPROVED' ? 'ord_00000a' : 'ord_00000b'; const held = auto === 'ord_00000a' ? 'ord_00000b' : 'ord_00000a';
    await buy(auto, '1200');
    await assert.rejects(buy(auto, '1200.01'), { code: 'ERP_PROCUREMENT_OVER_APPROVAL' });
    await assert.rejects(buy(held, '1200'), { code: 'ERP_PROCUREMENT_NOT_APPROVED' });
    await erp.tx((c) => S.decideProcurement(c, { orderId: held, approve: true, decidedBy: 'owner' }));
    await buy(held, '1200');
    await assert.rejects(erp.tx((c) => S.decideProcurement(c, { orderId: held, approve: true, decidedBy: 'owner' })), { code: 'ERP_NOTHING_PENDING' });
  });

  await t.test('low-balance alert when a wallet drops below its 3-day average daily spend', async () => {
    // WorldFirst CNH: +9050 in, −2400 out → 6650 left; avg daily spend 2400/3 = 800 → no alert
    let r = await erp.tx((c) => S.checkLowBalances(c));
    assert.deepStrictEqual(r.balances.map((b) => [b.account, b.balance, b.avg_daily_spend_3d]),
      [['WORLDFIRST_CNH_WALLET', '6650.0000', '800.0000'], ['CARRIER_PREPAID_USD', '200.0000', '0.0000']]);
    assert.strictEqual(r.alerts.length, 0);
    // spend 6000 more CNH → balance 650, avg (2400 + 6000) / 3 = 2800 → alert
    await erp.tx((c) => S.reserveAutoPay(c, { orderId: 'ord_00000c', amountCnh: '6000', orderGbp: '100' }));
    await erp.tx((c) => S.decideProcurement(c, { orderId: 'ord_00000c', approve: true, decidedBy: 'owner' }));
    await erp.tx((c) => S.postChinaProcurement(c, { order_id: 'ord_00000c', supplier_platform: 'TAOWORLD', supplier_order_ref: 'tw-00000c', amount_cnh: '6000', fx_cnh_to_gbp: '0.109' }));
    const sent = [];
    r = await erp.tx((c) => S.checkLowBalances(c, { notify: async (a) => sent.push(a) }));
    assert.deepStrictEqual(sent.map((a) => [a.account, a.level, a.balance]), [['WORLDFIRST_CNH_WALLET', 'warning', '650.0000']]);
  });

  await t.test('true profitability per order: revenue − Stripe fees − COGS − allocated logistics', async () => {
    await pool.query("INSERT INTO order_logistics (order_id, shipping_paid_gbp, allocated_logistics_cost_gbp) VALUES ('ord_00000a', 4.29, 6.23)");
    const p = await erp.tx((c) => S.getOrderTrueProfitability(c, { orderId: 'ord_00000a' }));
    // revenue 25.71 + 4.29 = 30.00; fees 0.95; COGS 1200 CNH × 0.109 = 130.80; logistics 6.23 → −107.98
    assert.deepStrictEqual([p.revenue_gbp, p.shipping_collected_gbp, p.stripe_fees_gbp, p.cogs_gbp, p.logistics_gbp, p.logistics_pending, p.net_profit_gbp],
      ['30.00', '4.29', '0.95', '130.80', '6.23', false, '-107.98']);
    const list = await erp.tx((c) => S.getOrderTrueProfitability(c));
    assert.ok(list.find((x) => x.order_id === 'ord_00000c').logistics_pending);
  });
});
