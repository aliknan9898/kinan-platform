// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Money and supplier orders when two requests arrive together (a double tap, two tabs, a script). Demo payments and a
   fake supplier; nothing leaves this machine. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'money-races-'));
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL', 'CJ_API_KEY', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];

const db = require('../src/db');
const shop = require('../src/services/storefront/shop');
const orders = require('../src/services/orders/orders');
const growth = require('../src/services/storefront/growth');
const cj = require('../src/services/suppliers/cj');

const buyer = (credit) => { const u = db.users.insert({ email: `b${Math.random()}@x.test`, role: 'buyer', status: 'active' }); if (credit) shop.walletEntry(u.id, credit, 'gift', { kind: 'credit' }); return u; };
const order = (u, total, extra = {}) => db.orders.insert({ buyer_id: u.id, status: 'pending_payment', currency: 'usd', subtotal: total, total, lines: [], sub_orders: [], timeline: [],
  shipping_address: { country_code: 'US' }, payment: { provider: 'stripe', intent_id: 'pi_demo' }, ...extra });
const outcomes = (r) => r.map((x) => x.status).sort();

test('one balance pays one order, also when two orders are paid at the same moment', async () => {
  const u = buyer(50); const a = order(u, 50); const b = order(u, 50);
  const r = await Promise.allSettled([orders.payWithWallet(a.id, u), orders.payWithWallet(b.id, u)]);
  assert.deepStrictEqual(outcomes(r), ['fulfilled', 'rejected']);
  assert.strictEqual(r.find((x) => x.status === 'rejected').reason.status, 409);
  assert.strictEqual(shop.walletOf(u.id).balance, 0, 'never below zero');
  assert.strictEqual([a, b].filter((o) => db.orders.get(o.id).status === 'pending_payment').length, 1);
});

test('one balance is put on one order, also when two ask at the same moment', async () => {
  const u = buyer(30); const a = order(u, 50); const b = order(u, 50);
  assert.deepStrictEqual(outcomes(await Promise.allSettled([orders.applyWallet(a.id, u), orders.applyWallet(b.id, u)])), ['fulfilled', 'rejected']);
  assert.strictEqual(shop.walletOf(u.id).reserved, 30); assert.strictEqual(shop.walletOf(u.id).balance, 0);
});

test('an order paid while the wallet is being applied keeps its total and its payment', async () => {
  const u = buyer(30); const o = order(u, 50);
  const applying = orders.applyWallet(o.id, u);
  db.orders.update(o.id, { status: 'paid' }); // the card webhook lands during the wait for Stripe
  await assert.rejects(applying, /already paid/);
  const now = db.orders.get(o.id);
  assert.strictEqual(now.total, 50); assert.strictEqual(now.payment.intent_id, 'pi_demo'); assert.strictEqual(now.wallet_applied, undefined);
});

test('a points code is used on one order at a time', () => {
  const u = buyer();
  const c = db.coupons.insert({ code: 'PTS-ABC123', kind: 'fixed', value: 5, min_subtotal: 0, max_uses: 1, active: true, owner_id: u.id, points: 1700, uses: 0, used_by: [] });
  assert.strictEqual(growth.couponFor('PTS-ABC123', u, 40).discount, 5);
  const o = order(u, 35, { coupon_id: c.id });
  assert.throws(() => growth.couponFor('PTS-ABC123', u, 40), (e) => e.status === 409);
  db.orders.update(o.id, { status: 'cancelled' });
  assert.strictEqual(growth.couponFor('PTS-ABC123', u, 40).discount, 5, 'free again once that order is cancelled');
});

test('the same supplier order is placed once; a cancel waits for a placement in progress', async (t) => {
  let placed = 0;
  t.mock.method(cj, 'place', async (o, sub) => { placed += 1; await new Promise((r) => setTimeout(r, 30)); sub.purchase_ids = [`CJ${placed}`]; sub.status = 'AE_PAID'; sub.error = null; return sub; });
  const seller = db.sellers.insert({ shop_name: 'S', status: 'active' });
  const line = { line_no: '1', seller_id: seller.id, direct: true, source: 'cj', cj_from: 'CN', title: 'Lamp', qty: 1, price: 20 };
  const u = buyer();
  const o = order(u, 20, { status: 'paid', lines: [line] });
  await Promise.all([orders.procure(o.id), orders.procure(o.id)]);
  assert.strictEqual(placed, 1);
  const sub = db.orders.get(o.id).sub_orders;
  assert.strictEqual(sub.length, 1); assert.deepStrictEqual(sub[0].purchase_ids, ['CJ1']);

  const o2 = order(u, 20, { status: 'paid', lines: [line] });
  const [bought, cancel] = await Promise.allSettled([orders.procure(o2.id), orders.cancelOrder(o2.id, 'admin')]);
  assert.strictEqual(bought.status, 'fulfilled');
  assert.match(cancel.reason?.message || '', /already ordered and paid with the supplier/, 'not refunded while its goods are being bought');
  assert.notStrictEqual(db.orders.get(o2.id).status, 'refunded');
});
