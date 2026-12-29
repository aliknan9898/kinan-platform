// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A courier label for a shop order is bought at most once: timeouts, refusals, restarts, cancels. DHL is stubbed, temporary data. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-label-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|STRIPE_|BREVO_|TELEGRAM_|TRACK17_|ARAMEX_|EASYPOST_|SFC_|NSS_)/.test(k)) delete process.env[k];
Object.assign(process.env, { DHL_API_KEY: 'fake', DHL_API_SECRET: 'fake', DHL_ACCOUNT: '1', DHL_TEST: '1', ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });

const db = require('../src/db'); const auth = require('../src/auth');
const { server } = require('../src/server');
const labels = require('../src/services/shopLabels');
const orders = require('../src/services/orders');
const exceptions = require('../src/services/exceptions');

const realFetch = global.fetch; let base; let token; let dhl; let asked = 0; let n = 0;
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });
const booked = () => reply({ shipmentTrackingNumber: '1234567890', documents: [{ typeCode: 'label', content: 'JVBERi0=' }] });
const timeout = () => { throw Object.assign(new Error('timed out'), { name: 'TimeoutError' }); };
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  token = (await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json()).token;
  global.fetch = async (url) => { assert.equal(new URL(url).hostname, 'express.api.dhl.com'); asked += 1; return dhl(); };
});
test.after(() => { global.fetch = realFetch; server.close(); });
test.beforeEach(() => { asked = 0; dhl = booked; });
async function api(method, p, body) {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const address = { name: 'Test Buyer', phone: '1', country: 'United Arab Emirates', country_code: 'AE', city: 'Dubai', line1: 'Street 1' };
function order(buyer = `usr_${++n}`, patch = {}) {
  const o = db.orders.insert({ buyer_id: buyer, status: 'ready_to_ship', currency: 'eur', subtotal: 10, total: 18, shipping_fee: 8, shipping_address: address, sub_orders: [], timeline: [], lines: [{ line_no: '1', title: 'Mug', qty: 1, price: 10 }], payment: { provider: 'wallet' }, ...patch });
  db.parcels.insert({ order_id: o.id, tracking: `TR${++n}`, status: 'received', weight_g: 500 });
  return o.id;
}
const buy = (id, extra = {}) => api('POST', `/api/warehouse/orders/${id}/label`, { carrier: 'dhl', code: 'P', price: 20, weight_g: 500, ...extra });
const get = (id) => db.orders.get(id);
const listed = (id) => exceptions.list().items.some((x) => x.key === `label:${id}`);

test('a timeout: no second label, the order waits for a check and cannot be refunded', async () => {
  const id = order(); dhl = timeout;
  const first = await buy(id); assert.equal(first.status, 502); assert.equal(first.body.error, labels.CHECK);
  dhl = booked;
  const again = await buy(id); assert.deepEqual([again.status, again.body.error, asked], [409, labels.CHECK, 1], 'the courier is not asked twice');
  assert.equal(get(id).status, 'ready_to_ship'); assert.ok(listed(id));
  await assert.rejects(orders.cancelOrder(id, 'boss'), { status: 409 }); assert.equal(get(id).status, 'ready_to_ship');
  const row = (await api('GET', '/api/warehouse/overview')).body.orders.find((o) => o.id === id);
  assert.deepEqual([row.label_purchase.state, row.label_purchase.carrier], ['unclear', 'dhl']);
});

test('after the check: the number found at the courier ships the order', async () => {
  const id = order(); dhl = timeout; await buy(id);
  assert.equal((await api('POST', `/api/warehouse/orders/${id}/ship`, { carrier: 'DHL', tracking: '1234567890', weight_g: 500 })).status, 200);
  assert.deepEqual([get(id).status, get(id).label_purchase, listed(id), asked], ['shipped', null, false, 1]);
});

test('after the check: nothing is booked, so a new label may be bought', async () => {
  const id = order(); dhl = timeout; await buy(id); dhl = booked;
  assert.equal((await api('POST', `/api/warehouse/orders/${id}/label/not-booked`)).status, 200);
  assert.equal(get(id).timeline.at(-1).event, 'label_not_booked');
  assert.equal((await buy(id)).status, 200); assert.deepEqual([get(id).status, asked], ['shipped', 2]);
  assert.equal((await api('POST', `/api/warehouse/orders/${id}/label/not-booked`)).status, 409);
});

test('a refusal books nothing and can be tried again; a 5xx is not a refusal', async () => {
  const id = order(); dhl = () => reply({ detail: 'Invalid postcode' }, 422);
  const r = await buy(id); assert.equal(r.status, 502); assert.match(r.body.error, /Invalid postcode/); assert.equal(get(id).label_purchase, null);
  dhl = () => reply({ detail: 'down' }, 503);
  assert.equal((await buy(id)).body.error, labels.CHECK); assert.equal(get(id).label_purchase.state, 'unclear');
});

test('the claim is saved before the courier is asked, on every order of the box', async () => {
  const buyer = 'usr_group'; const [a, b] = [order(buyer), order(buyer)]; let release; let saved;
  const held = new Promise((r) => { release = r; });
  dhl = async () => { saved = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'orders.json'), 'utf8')).filter((o) => o.label_purchase?.state === 'buying').map((o) => o.id); await held; return booked(); };
  const first = buy(a, { with: [b] }); while (!saved) await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(saved.sort(), [a, b].sort());
  assert.equal((await buy(b)).body.error, labels.RUNNING);
  assert.equal((await api('POST', `/api/warehouse/orders/${b}/ship`, { carrier: 'X', tracking: 'HAND1' })).status, 409, 'not by hand either');
  assert.equal((await api('POST', `/api/warehouse/orders/${a}/label/not-booked`)).status, 409, 'nobody can say so while it runs');
  release(); assert.equal((await first).status, 200);
  assert.deepEqual([get(a).status, get(b).status, get(a).label_purchase, get(b).label_purchase, asked], ['shipped', 'shipped', null, null, 1]);
});

test('a purchase cut off by a restart counts as unclear', async () => {
  const id = order(undefined, {}); const at = Date.now() - labels.STALE_MS - 1000;
  db.orders.update(id, { label_purchase: { state: 'buying', carrier: 'dhl', order_ids: [id], at } });
  assert.ok(listed(id)); assert.deepEqual([(await buy(id)).body.error, asked], [labels.CHECK, 0]);
});

test('a label bought for an order that changed meanwhile keeps its number', async () => {
  const id = order(); dhl = () => { db.orders.update(id, { hold: true }); return booked(); };
  assert.equal((await buy(id)).status, 409);
  assert.deepEqual([get(id).label_purchase.state, get(id).label_purchase.tracking, listed(id)], ['bought', '1234567890', true]);
});
