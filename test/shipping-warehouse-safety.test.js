// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Shipping money and warehouse custody: weight settlement, parcel linking, one warehouse per order, NSS races.
   Temporary JSON database, NextSmartShip mocked, no real network. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'shipsafe-'));
Object.assign(process.env, { NSS_CLIENT_ID: 'cid', NSS_CLIENT_SECRET: 'sec', CHARM_PRICES: '0' });
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL', 'SFC_RATES_ENABLED', 'TRACK17_API_KEY']) delete process.env[k];

let nssOrder = { status: 'open', packages: [] }; let stock = 0; const calls = [];
global.fetch = async (url, opts = {}) => {
  await new Promise((r) => setTimeout(r, 5)); // let concurrent requests overlap
  const p = new URL(String(url)).pathname.replace('/api/2026-07-01', ''); const method = opts.method || 'GET'; calls.push(`${method} ${p}`);
  const ok = (data) => ({ ok: true, status: 200, json: async () => data, text: async () => JSON.stringify(data) });
  if (p === '/oauth/token') return ok({ access_token: 'T', expires_in: 86400 });
  if (p === '/products') return ok({ data: { product_id: 1 } });
  if (p === '/orders' && method === 'POST') return ok({ data: { order_number: `N${calls.length}` } });
  if (p.startsWith('/inventory/')) return ok({ data: [{ warehouse_id: 1, available_qty: stock }] });
  if (p.endsWith('/shipping-options')) return ok({ data: { options: [{ route_id: 1, channel_id: 2, route_name_en: 'Eco', estimated_fee: { total: 5 } }] } });
  if (p.endsWith('/fulfillments')) return ok({ data: {} });
  if (p.startsWith('/orders/')) return ok({ data: nssOrder });
  throw new Error(`unexpected ${method} ${p}`);
};
const count = (re) => calls.filter((c) => re.test(c)).length;

const db = require('../src/db');
const S = require('../src/services/shipping');
const W = require('../src/services/warehouse');
const shop = require('../src/services/shop');
const orders = require('../src/services/orders');
const nss = require('../src/services/nss');

const staff = { id: 'usr_wh' };
const addr = { name: 'A B', phone: '1', country: 'Saudi Arabia', country_code: 'SA', city: 'Riyadh', line1: 'St 1', short_address: 'RRRD2929' };
let n = 0;
const buyer = () => db.users.insert({ role: 'buyer', email: `b${++n}@x.com`, name: 'B' }).id;
const mk = (patch = {}) => db.orders.insert({ buyer_id: buyer(), status: 'ready_to_ship', currency: 'usd', subtotal: 10, total: 18, shipping_fee: 8, shipping_address: addr, sub_orders: [], timeline: [],
  lines: [{ line_no: '1', listing_id: 'lst_1', mp_sku_id: 'k1', title: 'Mug', qty: 1, price: 10 }], payment: { provider: 'stripe', mode: 'live' }, ...patch });
const parcel = (o, patch = {}) => db.parcels.insert({ order_id: o ? o.id : null, tracking: `TR${++n}`, status: 'received', weight_g: 400, ...patch });
const send = (o, b = {}) => W.ship(o.id, { carrier: 'DHL', tracking: `OUT${++n}`, ...b }, staff);
const balance = (o) => shop.walletOf(o.buyer_id).balance;

// ---------------- money ----------------
test('weighing compares the warehouse part only: supplier shipping and import duty are never refunded', () => {
  const o = mk({ shipping_fee: 25, shipping_quote: { warehouse_fee: 8, tariff: { mode: 'weight', first: 8, extra: 3 } } });
  parcel(o); send(o);
  assert.equal(balance(o), 0); assert.equal(db.orders.get(o.id).shipping_settled.result, 'within_tolerance');
  // An order placed before the warehouse part was recorded: worked out from its supplier quotes
  const old = mk({ shipping_fee: 25, cj_shipping: { fee: 12 }, free_shipping: { amount: 2 }, bg_shipping: { fee: 3 }, import_fee: 4 });
  parcel(old); send(old); assert.equal(balance(old), 0);
});

test('the price list of the order is used, whatever changed since', () => {
  const o = mk({ shipping_quote: { warehouse_fee: 8, tariff: { mode: 'weight', first: 8, extra: 3 } } });
  const flat = mk({ shipping_quote: { warehouse_fee: 8, tariff: { mode: 'flat', first: null, extra: null } } });
  parcel(o); parcel(flat);
  S.saveSettings({ rates: { gulf: { first: 20, extra: 9 } } });
  send(o, { weight_g: 900 }); send(flat, { weight_g: 5000 });
  assert.equal(db.orders.get(o.id).shipping_due, 3, 'one extra half kilo at the old price');
  assert.equal(db.orders.get(flat.id).shipping_due, undefined, 'a flat price is final');
  S.saveSettings({ rates: { gulf: { first: 8, extra: 3 } } });
});

test('free replacements and eBay orders are not settled with the customer', () => {
  for (const patch of [{ shipping_fee: 0, replacement_of: 'ord_x' }, { shipping_fee: 30, channel: 'ebay' }]) {
    const o = mk(patch); parcel(o); send(o, { weight_g: 3000 });
    assert.equal(db.orders.get(o.id).shipping_due || 0, 0); assert.equal(balance(o), 0);
  }
});

test('a parcel that was not weighed does not make the box look light', () => {
  const o = mk({ shipping_fee: 14 }); parcel(o); parcel(o, { weight_g: null }); send(o);
  assert.equal(balance(o), 0); assert.equal(db.orders.get(o.id).shipping_settled, undefined);
});

test('a wrong weight or cost is refused before anything ships', () => {
  const o = mk(); parcel(o);
  for (const b of [{ weight_g: -5 }, { weight_g: 'abc' }, { weight_g: 70001 }, { cost: -1 }, { cost: 'x' }]) assert.throws(() => send(o, b), { status: 400 }, JSON.stringify(b));
  assert.equal(db.orders.get(o.id).status, 'ready_to_ship');
});

test('settings: an empty price is refused, a partial save keeps the mode', () => {
  S.saveSettings({ mode: 'flat', flat: 7 });
  S.saveSettings({ settle_tolerance: 1 }); assert.equal(S.settings().mode, 'flat');
  S.saveSettings({ mode: 'weight' });
  for (const b of [{ flat: '' }, { flat: null }, { mode: 'x' }, { settle_tolerance: -1 }, { settle_tolerance: 'x' }, { rates: { gulf: { first: '', extra: 3 } } }, { rates: { gulf: { first: 8 } } }, { rates: { gulf: { first: null, extra: 3 } } }]) {
    assert.throws(() => S.saveSettings(b), { status: 400 }, JSON.stringify(b));
  }
  assert.equal(S.settings().rates.gulf.first, 8);
});

test('rounding noise in a sum of weights does not add half a kilo', () => {
  assert.equal(S.priceFor(1.1 + 2.2 + 0.2, 'SA').chargeable_kg, 3.5); // 3.5000000000000004
  assert.equal(S.priceFor(3.501, 'SA').chargeable_kg, 4);
});

// ---------------- parcels ----------------
test('a parcel scanned before the supplier number is known joins its order', () => {
  const early = W.receive({ tracking: 'sf 100', weight_g: 300 }, staff).parcel; assert.equal(early.unmatched, true);
  const o = mk({ status: 'procuring', sub_orders: [{ outer_purchase_id: 'P1', seller_id: 's', manual: true, status: 'MANUAL_TO_BUY', purchase_ids: [], logistics: [] }] });
  orders.markManualBought(o.id, { outer_purchase_id: 'P1', tracking: 'SF100' }, 'usr_a');
  assert.equal(db.parcels.get(early.id).order_id, o.id); assert.equal(db.parcels.get(early.id).unmatched, false);
  assert.equal(db.orders.get(o.id).status, 'ready_to_ship'); assert.equal(db.parcels.all((p) => p.order_id === o.id).length, 1);
});

test('linking by hand: not another customer’s parcel, not a sent one, not a closed order', () => {
  const o = mk({ status: 'awaiting_parcels' });
  assert.throws(() => W.assign(parcel(null, { customer_id: buyer() }).id, o.id), { status: 409 });
  assert.throws(() => W.assign(parcel(null, { status: 'packed' }).id, o.id), { status: 409 });
  assert.throws(() => W.assign(parcel(null).id, mk({ status: 'refunded' }).id), { status: 409 });
  assert.throws(() => W.assign(parcel(null).id, mk({ status: 'shipped' }).id), { status: 409 });
  assert.equal(W.assign(parcel(null, { customer_id: o.buyer_id }).id, o.id).order_id, o.id, 'their own parcel');
});

test('moving a parcel to another order updates the order it leaves', () => {
  const sub = () => [{ outer_purchase_id: `P${++n}`, manual: true, status: 'WAIT_BUYER_CONFIRM_GOODS' }];
  const a = mk({ sub_orders: sub() }); const b = mk({ status: 'awaiting_parcels', sub_orders: sub() }); const p = parcel(a);
  W.assign(p.id, b.id);
  assert.equal(db.orders.get(a.id).status, 'awaiting_parcels'); assert.equal(db.orders.get(b.id).status, 'ready_to_ship');
});

test('the scanner never says "pack and ship" for a refunded or stored order', () => {
  for (const [patch, want] of [[{ status: 'refunded' }, /cancelled or refunded/i], [{ hold: true }, /store it/i]]) {
    const p = parcel(mk(patch), { status: 'expected' });
    assert.match(W.receive({ tracking: p.tracking }, staff).readback.next, want);
  }
});

// ---------------- one warehouse per order ----------------
test('an order being shipped by NSS or SFC cannot leave from our own dock too', () => {
  for (const patch of [{ nss: { order_number: 'N1', status: 'requested' } }, { sfc: { status: 'sent' } }]) {
    const o = mk(patch); parcel(o);
    assert.throws(() => send(o), { status: 409 }); assert.equal(W.lists().orders.find((x) => x.id === o.id).can_ship, false);
  }
  const free = mk({ nss: { order_number: 'N2', status: 'cancelled' }, sfc: { status: 'cancelled' } }); parcel(free); assert.ok(send(free));
});

test('NSS: an order we shipped, refunded or must photograph first is not sent automatically', async () => {
  stock = 9; const open = { order_number: 'N9', status: 'open', items: [{ product_id: 1, qty: 1 }] };
  const list = [mk({ status: 'shipped', shipment_id: 'x', nss: open }), mk({ qc_requested: true, nss: open })];
  await nss.tick();
  for (const o of list) assert.equal(db.orders.get(o.id).nss.status, 'open');
  assert.ok(db.admin_notifications.find((x) => x.key === `nss_qc:${list[1].id}`), 'staff are told');
  await assert.rejects(nss.ship(list[0].id), { status: 409 });
  for (const status of ['refunded', 'cancelled', 'pending_payment', 'shipped']) await assert.rejects(nss.createOrder(mk({ status }).id), { status: 409 });
  for (const o of list) db.orders.update(o.id, { status: 'cancelled' });
});

test('NSS: two clicks make one order and one fulfilment', async () => {
  const o = mk({ status: 'procuring' }); calls.length = 0;
  await Promise.allSettled([nss.createOrder(o.id), nss.createOrder(o.id)]); assert.equal(count(/^POST \/orders$/), 1);
  await Promise.allSettled([nss.ship(o.id), nss.ship(o.id)]); assert.equal(count(/fulfillments$/), 1);
});

test('NSS: webhook and schedule together record one shipment; a mixed order waits for its other parcel', async () => {
  const o = mk({ status: 'procuring', nss: { order_number: 'N5', status: 'requested' }, sub_orders: [{ outer_purchase_id: 'D', direct: true, status: 'AE_SHIPPED' }] });
  nssOrder = { status: 'fulfilled', packages: [{ nss_tracking_number: 'T5' }] };
  await Promise.all([nss.sync(o.id), nss.sync(o.id)]);
  assert.equal(db.shipments.all((s) => s.order_id === o.id).length, 1);
  nssOrder = { status: 'fulfilled', packages: [{ nss_tracking_number: 'T5', delivery_status: 'delivered' }] };
  await nss.sync(o.id);
  assert.equal(db.shipments.find((s) => s.order_id === o.id).status, 'delivered'); assert.equal(db.orders.get(o.id).status, 'shipped');
  db.orders.update(o.id, { sub_orders: [{ outer_purchase_id: 'D', direct: true, status: 'AE_DELIVERED' }] });
  await nss.sync(o.id); assert.equal(db.orders.get(o.id).status, 'delivered');
});

test('a dispatch message for a refunded order does not reopen it', () => {
  const o = mk({ status: 'refunded' });
  require('../src/services/carriers/warehouseWebhook').shopUpdates.shipped([o.id], { carrier: 'X', trackingNo: 'ERP123456', groupCode: 'GRP-ABCD' });
  assert.equal(db.orders.get(o.id).status, 'refunded');
});
