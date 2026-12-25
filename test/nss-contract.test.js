// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* NextSmartShip: requests and answers as published in its API reference (docs.nextsmartship.com, 24 December 2026). API mocked. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nssc-'));
Object.assign(process.env, { PUBLIC_BASE_URL: 'https://kinan.example', NSS_CLIENT_ID: 'cid_x', NSS_CLIENT_SECRET: 'csec_y' });
delete process.env.DATABASE_URL;

// ---- the documented limits, enforced like the real server ----
let status = 'open'; let cancel = 'cancelled'; let refuse = null; let whDown = false; const sent = [];
global.fetch = async (url, o = {}) => {
  const p = new URL(String(url)).pathname.replace('/api/2026-07-01', ''); const b = typeof o.body === 'string' && o.body[0] === '{' ? JSON.parse(o.body) : null;
  const ok = (j, s = 200) => ({ ok: s < 300, status: s, text: async () => JSON.stringify(j), json: async () => j });
  const bad = (message) => ok({ success: false, error: { code: 'INVALID_PARAMETER', message: 'invalid parameters', fields: [{ field: 'x', message }] } }, 400);
  if (p === '/oauth/token') return ok({ access_token: 'T', expires_in: 86400 });
  sent.push({ m: o.method, p, b });
  if (p === '/products' && b) {
    if (refuse) return bad(refuse);
    if (b.name.length > 64 || b.customs.name_en.length > 64 || b.customs.name_zh.length > 64) return bad('name must be at most 64 characters');
    if (!/[一-鿿]/.test(b.customs.name_zh)) return bad('name_zh must contain Chinese');
    return ok({ data: { product_id: 9 } }, 201);
  }
  if (p === '/products') return ok({ data: [] });
  if (p === '/orders') return ok({ data: { order_number: 'WK9' } }, 201);
  if (p === '/orders/WK9/shipping-options') return ok({ data: { options: [{ warehouse_id: 1, route_id: 15, channel_id: 492, route_name_en: 'Economic', min_transit_days: 10, max_transit_days: 16, estimated_package: { charge_weight: 500 }, estimated_fee: { currency: 'USD', total: 15.25 } }] } });
  if (p === '/orders/WK9/fulfillments') return ok({ data: { order_number: 'WK9', status: 'requested' } }, 202);
  if (p === '/orders/WK9/cancellations') return ok({ data: { cancellation_result: cancel } }, cancel === 'cancelled' ? 200 : 202);
  if (p === '/orders/WK9' && o.method === 'PATCH') return ok({ success: true });
  if (p === '/orders/WK9') return ok({ data: { status, hold_reason: '', packages: status === 'fulfilled' ? [{ nss_tracking_number: 'NSS1', delivery_status: 'in_transit' }] : [] } });
  if (p === '/warehouses') return whDown ? ok({ error: { message: 'an unexpected error occurred' } }, 500) : ok({ data: [{ warehouse_id: 1, name: 'CN Warehouse', country_code: 'CN', state: 'GD', city: 'DongGuan', operation_types: ['inbound', 'outbound'] }, { warehouse_id: 39, name: 'US-CA04', country_code: 'US', state: 'California', city: 'Rancho Cucamonga', operation_types: ['return'] }] });
  throw new Error(`unexpected ${o.method} ${p}`);
};
const db = require('../src/db');
const nss = require('../src/services/shipping/nss');
const orders = require('../src/services/orders/orders');
let n = 0;
function make(over = {}, address = {}) {
  n += 1; const id = `ord_${String(n).padStart(16, '0')}`; const title = over.title || 'Mug';
  db.listings.insert({ id: `lst_${n}`, title, category: 'home', skus: [] });
  return db.orders.insert({ id, buyer_id: 'usr_1', status: 'procuring', sub_orders: [], timeline: [], total: 28, payment: { provider: 'wallet', mode: 'live' }, lines: [{ line_no: '1', listing_id: `lst_${n}`, seller_id: 's', mp_sku_id: 'k', title, props: over.props || '', qty: 1, price: 10 }],
    shipping_address: { name: 'A B', phone: '+100000000', country_code: 'GB', city: 'C', line1: 'S 1', ...address }, ...over.order });
}
const last = (p, m = 'POST') => sent.filter((x) => x.p === p && x.m === m).at(-1)?.b;
const alerts = (kind, o) => db.admin_notifications.all((x) => x.key === `nss_${kind}:${o.id}` && !x.is_read);

test('shipping options are read from data.options and the order ships', async () => {
  const o = make(); await nss.createOrder(o.id);
  assert.deepEqual((await nss.options(o.id)).map((x) => [x.route_id, x.channel_id, x.name, x.fee, x.weight_g]), [[15, 492, 'Economic', 15.25, 500]]);
  await nss.ship(o.id); assert.deepEqual(last('/orders/WK9/fulfillments'), { route_id: 15, channel_id: 492 });
  assert.equal(db.orders.get(o.id).nss.status, 'requested');
});

test('long titles are cut to 64 characters, the option stays visible, emoji are not split', async () => {
  const title = `${'Cute little white dog ceramic coffee mug with lid '.repeat(3)}`;
  const o = make({ title, props: 'Blue / 330ML' }); await nss.createOrder(o.id);
  const b = last('/products'); assert.ok(b.name.length <= 64 && b.name.endsWith('(Blue / 330ML)'), b.name); assert.ok(b.customs.name_en.length <= 64);
  await nss.createOrder(make({ title: `${'x'.repeat(63)}🎁 gift` }).id); assert.ok(!/[\uD800-\uDBFF]$/.test(last('/products').name));
  await nss.createOrder(make({ title: `${'x'.repeat(80)} 杯子` }).id); assert.match(last('/products').customs.name_zh, /[一-鿿]/);
  await nss.createOrder(make({ title: '', order: {} }).id);
});

test('a refused product is stored on the order and shown to staff, then cleared when it works', async () => {
  const o = make(); refuse = 'barcode is invalid';
  assert.equal(await nss.onPaid(o.id), null);
  assert.match(db.orders.get(o.id).nss.error, /barcode is invalid/); assert.equal(alerts('create', o).length, 1);
  refuse = null; await nss.createOrder(o.id);
  assert.equal(db.orders.get(o.id).nss.error, null); assert.equal(alerts('create', o).length, 0);
});

test('power banks are batteries on their own', async () => {
  for (const [title, want] of [['10000mAh Power Bank', 'BATTERY_ONLY'], ['小米充电宝', 'BATTERY_ONLY'], ['Toy car with battery', 'BATTERY_INCLUDED'], ['Magnetic hook', 'MAGNETIC'], ['Mug', 'GENERAL_CARGO']]) {
    await nss.createOrder(make({ title }).id); assert.equal(last('/products').attribute, want, title);
  }
});

test('US states become two letters; a long province is kept in the address, never cut', () => {
  const r = (country_code, state, line2) => { const x = nss.recipientOf(make({}, { country_code, state, line2 })); return [x.state_code, x.address2]; };
  assert.deepEqual(r('US', 'California'), ['CA', undefined]); assert.deepEqual(r('US', 'new  york'), ['NY', undefined]); assert.deepEqual(r('US', 'tx'), ['TX', undefined]);
  assert.deepEqual(r('US', 'Kalifornia', 'Apt 2'), [undefined, 'Apt 2, Kalifornia']);
  assert.deepEqual(r('CA', 'British Columbia'), [undefined, 'British Columbia']); assert.deepEqual(r('CA', 'ON'), ['ON', undefined]); assert.deepEqual(r('GB', ''), [undefined, undefined]);
});

test('Saudi short address: sent when known; without it nothing ships until staff enter it', async () => {
  const a = make({}, { country_code: 'SA', short_address: 'RRRD2929' }); await nss.createOrder(a.id);
  assert.deepEqual(last('/orders').localized_fields, [{ key: 'SHIPPING_SHORT_ADDRESS_SA', value: 'RRRD2929' }]);
  const o = make({}, { country_code: 'SA' }); await nss.createOrder(o.id);
  assert.equal(last('/orders').localized_fields, undefined); assert.equal(alerts('short', o).length, 1);
  await assert.rejects(nss.ship(o.id), { status: 409 });
  await assert.rejects(nss.setShortAddress(o.id, 'RR29'), { status: 400 });
  await nss.setShortAddress(o.id, 'rrrd 3030');
  assert.deepEqual(last('/orders/WK9', 'PATCH').localized_fields, [{ key: 'SHIPPING_SHORT_ADDRESS_SA', value: 'RRRD3030' }]);
  assert.equal(alerts('short', o).length, 0); await nss.ship(o.id);
  await assert.rejects(nss.setShortAddress(make().id, 'RRRD2929'), { status: 409 });
});

test('checkout address: a short address is cleaned, a wrong one refused, a missing one accepted', () => {
  const v = (x) => orders.validateAddress({ name: 'A', phone: '1', city: 'R', line1: 'S', country_code: 'SA', ...x });
  assert.equal(v({ short_address: 'rrrd-2929' }).short_address, 'RRRD2929'); assert.equal('short_address' in v({}), false);
  assert.throws(() => v({ short_address: '123' }), { status: 400 });
  assert.equal('short_address' in v({ country_code: 'AE', short_address: 'zzz' }), false);
});

test('cancel: an immediate answer refunds; "cancelling" refunds nothing until the warehouse confirms', async () => {
  db.users.insert({ id: 'usr_1', email: 'b@x.com', role: 'buyer' });
  const credited = (o) => db.orders.get(o.id).status === 'refunded';
  const a = make(); await nss.createOrder(a.id); await orders.cancelOrder(a.id, 'staff'); assert.ok(credited(a));

  cancel = 'cancelling'; status = 'fulfilling';
  const o = make(); await nss.createOrder(o.id);
  await assert.rejects(orders.cancelOrder(o.id, 'staff'), (e) => e.status === 409 && /already packing/.test(e.message));
  assert.ok(!credited(o));
  await assert.rejects(nss.ship(o.id), { status: 409 }, 'never shipped again after a cancel request');
  const asked = () => sent.filter((x) => x.p.endsWith('/cancellations')).length; const before = asked();
  await assert.rejects(orders.cancelOrder(o.id, 'staff'), { status: 409 }); assert.equal(asked(), before, 'asked once');
  status = 'cancelled'; await nss.tick(); assert.equal(alerts('cancel', o).length, 1); assert.ok(!credited(o), 'the refund stays a person’s decision');
  await orders.cancelOrder(o.id, 'staff'); assert.ok(credited(o));
});

test('cancel that failed: the shipped parcel is followed and nothing is refunded', async () => {
  cancel = 'cancelling'; status = 'fulfilling'; const o = make(); await nss.createOrder(o.id);
  await assert.rejects(orders.cancelOrder(o.id, 'staff')); status = 'fulfilled';
  await assert.rejects(orders.cancelOrder(o.id, 'staff'), { status: 409 });
  const x = db.orders.get(o.id); assert.equal(x.status, 'shipped'); assert.equal(x.nss.cancel_requested_at, null);
  assert.match(alerts('cancel', o)[0].title, /shipped, not cancelled/);
});

test('activated warehouses: a checklist without addresses, and the page survives an NSS failure', async () => {
  const W = require('../src/services/shipping/customerWarehouses');
  whDown = true; const down = await W.adminList(); assert.ok(down.nss_error && down.warehouses.length); assert.doesNotMatch(down.nss_error, /unexpected/);
  whDown = false; const list = (await W.adminList()).nss_warehouses;
  assert.deepEqual(list.map((w) => [w.name, w.city, w.has_address]), [['CN Warehouse', 'DongGuan', true], ['US-CA04', 'Rancho Cucamonga', false]]);
  assert.ok(!(await W.staffList()).some((w) => w.name === 'US-CA04'), 'no parcel address is made up');
  await W.add({ name: 'us-ca04', country: 'US', recipient: 'K', line1: '1 Road', city: 'Rancho Cucamonga' });
  assert.equal((await W.adminList()).nss_warehouses[1].has_address, true); assert.ok((await W.staffList()).some((w) => w.name === 'us-ca04'));
});
