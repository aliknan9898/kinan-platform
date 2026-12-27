// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Shipping settlement after dispatch and the limit on refunds. Temporary JSON database, no network. */
const test = require('node:test'); const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'settle-'));
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL', 'NSS_CLIENT_ID', 'SFC_RATES_ENABLED', 'TRACK17_API_KEY']) delete process.env[k];
global.fetch = async () => { throw new Error('no network'); };
const db = require('../src/db'); const W = require('../src/services/warehouse'); const S = require('../src/services/shipping'); const shop = require('../src/services/shop');
const money = require('../src/services/money'); const E = require('../src/services/exceptions'); const orders = require('../src/services/orders');
const staff = { id: 'usr_wh' }; const fin = { id: 'usr_fin' }; let n = 0;
const user = () => db.users.insert({ role: 'buyer', email: `s${++n}@x.com`, name: 'B' });
const mk = (patch = {}) => db.orders.insert({ buyer_id: user().id, status: 'ready_to_ship', currency: 'usd', subtotal: 40, shipping_fee: 16, total: 56, sub_orders: [], timeline: [], paid_at: Date.now(), payment: { provider: 'wallet' },
  shipping_address: { name: 'A B', country: 'Germany', country_code: 'DE', city: 'Berlin', line1: 'St 1', postal_code: '10115' }, shipping_quote: { warehouse_fee: 16, tariff: { mode: 'weight', first: 9, extra: 3.5 } },
  lines: [{ line_no: '1', listing_id: 'lst_1', seller_id: 'sel_1', mp_sku_id: 'k1', title: 'Lamp', qty: 1, price: 40 }], ...patch });
const parcel = (o, g) => db.parcels.insert({ order_id: o.id, tracking: `TR${++n}`, status: 'received', weight_g: g });
const send = (o, b = {}) => W.ship(o.id, { carrier: 'X', tracking: `OUT${++n}`, ...b }, staff);
const get = (o) => db.orders.get(o.id); const bal = (o) => shop.walletOf(o.buyer_id).balance;
const open = (o) => E.collect().find((x) => x.key === `settle:${o.id}`);
const quiet = (fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };
async function giveBack(o, amount) { W.markDelivered(o.id); const r = money.requestReturn({ id: o.buyer_id }, o.id, { reason: 'damaged', lines: ['1'] }); return money.decideReturn(r.id, { action: 'refund', amount }, fin); }

test('a return never gives back more than was paid, shipping credit included', async () => {
  const o = mk(); parcel(o, 500); send(o); assert.equal(bal(o), 7);
  await assert.rejects(giveBack(o, 56), (e) => e.status === 400 && /49/.test(e.message));
  const r = db.returns.find((x) => x.order_id === o.id); assert.equal(r.status, 'requested');
  await money.decideReturn(r.id, { action: 'refund', amount: 49 }, fin); assert.equal(bal(o), 56); assert.equal(S.refundable(get(o)), 0);
});

test('a refund made in Stripe counts, a card return is not counted twice, and an old order without the new fields works', () => {
  const o = mk({ payment: { provider: 'stripe' }, charge: { currency: 'eur', rate: 0.5, total: 28 }, card_refunded: 1000 }); assert.equal(S.refundable(o), 36);
  db.returns.insert({ order_id: o.id, status: 'refunded', refund_amount: 20, refund_to: 'card' }); assert.equal(S.refundable(o), 36);
  db.wallet.insert({ user_id: o.buyer_id, order_id: o.id, kind: 'shipping_refund', amount: 4 }); assert.equal(S.refundable(o), 32);
});

test('one box for two orders: each order carries its own part of the credit', () => {
  const a = mk(); const b = mk({ buyer_id: a.buyer_id, shipping_quote: { warehouse_fee: 9, tariff: { mode: 'weight', first: 9, extra: 3.5 } } }); parcel(a, 300); parcel(b, 200);
  send(a, { with: [b.id] }); assert.equal(bal(a), 16);
  assert.deepEqual([get(a).shipping_settled.credited, get(b).shipping_settled.credited], [10.24, 5.76]); assert.deepEqual([S.refundable(get(a)), S.refundable(get(b))], [45.76, 50.24]);
});

test('a failed settlement is kept, listed, tried again and paid once', () => {
  const o = mk(); parcel(o, 500); const real = shop.walletEntry; shop.walletEntry = () => { throw new Error('storage error'); };
  quiet(() => send(o)); shop.walletEntry = real;
  assert.deepEqual([get(o).status, get(o).shipping_settlement.state, get(o).shipping_settled], ['shipped', 'retry_pending', undefined]); assert.equal(open(o).severity, 'high');
  assert.equal(W.retrySettlements(), 0, 'not before its time'); assert.equal(W.retrySettlements(Date.now() + 2 * 3600e3), 1);
  assert.deepEqual([bal(o), get(o).shipping_settlement.state, open(o)], [7, 'settled', undefined]); assert.equal(W.retrySettlements(Date.now() + 9e9), 0); assert.equal(bal(o), 7);
});

test('stopped between the credit and the order: the retry does not credit again', () => {
  const o = mk(); parcel(o, 500); const real = db.orders.update; let fail = true;
  db.orders.update = (id, p) => { if (fail && p?.shipping_settled) { fail = false; throw new Error('disk'); } return real(id, p); };
  quiet(() => send(o)); db.orders.update = real; assert.equal(bal(o), 7);
  W.retrySettlements(Date.now() + 2 * 3600e3); assert.equal(bal(o), 7); assert.equal(get(o).shipping_settled.result, 'credited');
});

test('five failures wait for a person', () => {
  const o = mk(); parcel(o, 500); const real = shop.walletEntry; shop.walletEntry = () => { throw new Error('x'); };
  quiet(() => { send(o); for (let i = 1; i < 6; i += 1) W.retrySettlements(Date.now() + i * 1e8); }); shop.walletEntry = real;
  assert.deepEqual([get(o).shipping_settlement.state, get(o).shipping_settlement.attempts], ['needs_person', 5]);
});

test('a weight that cannot be right moves no money until finance confirms it', () => {
  const o = mk(); parcel(o, 5000); send(o, { weight_g: 1 });
  assert.deepEqual([bal(o), get(o).status, get(o).shipping_settlement.reason], [0, 'shipped', 'odd_weight']); assert.equal(open(o).settle.weight_g, 5000);
  for (const w of [0, 'x', 70001]) assert.throws(() => W.settleByHand(o.id, { weight_g: w }, fin), { status: 400 });
  assert.equal(W.settleByHand(o.id, { weight_g: 5000 }, fin).result, 'due'); assert.equal(get(o).shipping_due, 24.5); assert.equal(open(o), undefined);
  assert.throws(() => W.settleByHand(o.id, { weight_g: 5000 }, fin), { status: 409 });
});

test('repacking within reason settles by itself; no weight waits; prices that do not depend on weight are left alone', () => {
  const ok = mk(); parcel(ok, 1000); send(ok, { weight_g: 700 }); assert.equal(get(ok).shipping_settled.result, 'credited'); assert.equal(get(ok).shipping_settlement, undefined);
  const none = mk(); parcel(none, null); send(none); assert.equal(get(none).shipping_settlement.reason, 'no_weight');
  const flat = mk({ shipping_quote: { warehouse_fee: 8, tariff: { mode: 'flat', first: 8, extra: 0 } } }); parcel(flat, 5000); send(flat, { weight_g: 1 }); assert.equal(get(flat).shipping_settlement, undefined);
});

test('customers never see the internal settlement', () => { const o = mk(); parcel(o, 5000); send(o, { weight_g: 1 }); assert.ok(!('shipping_settlement' in orders.buyerView(get(o)))); });
