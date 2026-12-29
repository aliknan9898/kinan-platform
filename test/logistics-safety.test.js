// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Stock kept while a customer pays, NextSmartShip stock and partial shipments, one box per warehouse, the exceptions queue. No network. */
process.env.CHARM_PRICES = '0';
const test = require('node:test'); const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'lgs-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', NSS_CLIENT_ID: 'cid_x', NSS_CLIENT_SECRET: 'csec_y' });
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL']) delete process.env[k];

const realFetch = global.fetch; const sent = []; const cancels = []; const nssOrders = {}; let onShelf = 0; let onCancel = null;
global.fetch = async (url, opts = {}) => {
  const u = new URL(String(url)); if (u.hostname === '127.0.0.1') return realFetch(url, opts);
  const ok = (j) => ({ ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) });
  const p = u.pathname.replace('/api/2026-07-01', ''); let m;
  if (p === '/oauth/token') return ok({ access_token: 'T', expires_in: 86400 });
  if (p === '/inventory/501') return ok({ data: [{ product_id: 501, warehouse_id: 1, available_qty: Math.max(0, onShelf - sent.length), committed_qty: Math.min(onShelf, sent.length) }] });
  if (/shipping-options$/.test(p)) return ok({ data: [{ route_id: 1, channel_id: 2, route_name_en: 'Economy', estimated_fee: { total: 5, currency: 'USD' } }] });
  if ((m = /^\/orders\/(\w+)\/fulfillments$/.exec(p))) { sent.push(m[1]); return ok({ data: {} }); }
  if ((m = /^\/orders\/(\w+)\/cancellations$/.exec(p))) { cancels.push(m[1]); onCancel?.(m[1]); return ok({ data: { cancellation_result: 'cancelled' } }); }
  if ((m = /^\/orders\/(\w+)$/.exec(p)) && nssOrders[m[1]]) return ok({ data: nssOrders[m[1]] });
  throw new Error(`unexpected ${opts.method || 'GET'} ${u}`);
};

const auth = require('../src/auth'); const db = require('../src/db');
const nss = require('../src/services/nss'); const orders = require('../src/services/orders'); const warehouse = require('../src/services/warehouse');
const X = require('../src/services/exceptions'); const bell = require('../src/services/adminNotifications');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); try { return { status: r.status, body: JSON.parse(t) }; } catch { return { status: r.status, body: t }; }
}
const login = async (email, password) => (await api('POST', '/api/auth/login', { email, password })).body.token;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const address = { name: 'Sara Al Malki', phone: '+44 7700 900000', country: 'United Kingdom', country_code: 'GB', city: 'London', line1: '10 High St', postal_code: 'E1 6AN' };
const line = { line_no: '1', listing_id: 'l1', mp_sku_id: 'k1', seller_id: 's1', title: 'Mug', qty: 1, price: 10 };
const order = (over = {}) => db.orders.insert({ buyer_id: 'b1', currency: 'eur', total: 15, subtotal: 10, shipping_fee: 5, lines: [line], shipping_address: address, sub_orders: [], timeline: [], status: 'awaiting_parcels', payment: { provider: 'stripe', mode: 'live' }, ...over });
const atNss = (n, over = {}) => order({ nss: { order_number: n, status: 'open', items: [{ sku: 'K', product_id: 501, qty: 1 }], ...over } });
const pack = (n, delivery_status = 'in_transit') => ({ nss_tracking_number: n, last_mile_courier: 'Royal Mail', delivery_status });
const keys = () => X.collect().map((x) => x.key);
const close = (o) => db.orders.update(o.id, (x) => ({ ...x, status: 'refunded', nss: x.nss && { ...x.nss, status: 'cancelled' } }));

let sku; let listing; let customers;
test('the last unit is kept for the customer who is paying', async () => {
  const boss = await login('boss@x.com', 'adminpass1');
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'S' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const p = (await api('POST', '/api/seller/products/manual', { title: 'Cotton T-shirt', category: 'men', weight_kg: 0.3, images: [PNG], variants: [{ name: 'L', price: 15, stock: 1, cost_cny: 30 }] }, await login('s@x.com', 'sellerpass'))).body;
  await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss);
  listing = p.id; sku = p.skus[0].mp_sku_id; customers = [];
  for (const e of ['a@x.com', 'b@x.com']) { await api('POST', '/api/auth/register', { role: 'buyer', email: e, password: 'buyerpass1', name: 'C' }); customers.push(await login(e, 'buyerpass1')); }
  const buy = (who, qty = 1) => api('POST', '/api/buyer/checkout', { items: [{ listing_id: listing, mp_sku_id: sku, qty }], shipping_address: address }, customers[who]);

  const both = await Promise.all([buy(0), buy(1)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409], JSON.stringify(both.map((r) => r.body.error)));
  const won = both.findIndex((r) => r.status === 201); const lost = 1 - won;
  assert.match(both[lost].body.error, /Another customer is paying/);
  assert.equal((await buy(won)).status, 201, 'an own unpaid order does not block a second try');

  // The hold ends after 30 minutes
  for (const o of db.orders.all((x) => x.status === 'pending_payment')) db.orders.update(o.id, { created_at: Date.now() - 31 * 60e3 });
  const late = await buy(lost); assert.equal(late.status, 201);

  // Both pay after all: the second is listed, and cancelling it does not invent stock
  await orders.markPaid(both[won].body.id, { provider: 'demo' }); await orders.markPaid(late.body.id, { provider: 'demo' });
  const stock = () => db.listings.get(listing).skus.find((s) => s.mp_sku_id === sku).stock;
  assert.equal(stock(), 0);
  assert.equal(db.orders.get(both[won].body.id).oversold, undefined);
  assert.deepEqual(db.orders.get(late.body.id).oversold.map((x) => x.missing), [1]);
  assert.ok(keys().includes(`oversold:${late.body.id}`));
});

test('NextSmartShip: one unit on the shelf is promised to one order only', async () => {
  const a = atNss('A1'); const b = atNss('B1'); onShelf = 1; nssOrders.A1 = { status: 'requested', packages: [] };
  await nss.tick();
  assert.deepEqual(sent, ['A1']); assert.equal(db.orders.get(b.id).nss.status, 'open');
  await nss.tick(); assert.deepEqual(sent, ['A1'], 'still waiting');
  onShelf = 2; await nss.tick(); assert.deepEqual(sent, ['A1', 'B1'], 'more goods arrived');
  close(a); close(b);
});

test('NextSmartShip: a partly sent order stays open, is not refunded in full, and ships with every parcel', async () => {
  const o = atNss('P1', { status: 'requested' });
  nssOrders.P1 = { status: 'partially_fulfilled', packages: [pack('N1', 'delivered')] };
  await nss.sync(o.id); await nss.sync(o.id);
  let cur = db.orders.get(o.id);
  assert.equal(cur.status, 'awaiting_parcels'); assert.equal(cur.shipment_id, undefined);
  assert.equal(cur.timeline.filter((x) => x.event === 'nss_partly_shipped').length, 1);
  assert.ok(keys().includes(`partner:${o.id}:nss`));
  await assert.rejects(nss.cancel(o.id), /already sent/); assert.deepEqual(cancels, []);
  nssOrders.P1 = { status: 'fulfilled', packages: [pack('N1', 'delivered'), pack('N2')] };
  await nss.sync(o.id); cur = db.orders.get(o.id);
  assert.equal(cur.status, 'shipped'); assert.deepEqual(db.shipments.get(cur.shipment_id).packages.map((x) => x.tracking), ['N1', 'N2']);
  nssOrders.P1.packages[1] = pack('N2', 'delivered'); await nss.sync(o.id);
  assert.equal(db.orders.get(o.id).status, 'delivered');
});

test('NextSmartShip: the rest is cancelled there, so staff are told to refund the missing items', async () => {
  const o = atNss('R1', { status: 'requested' });
  nssOrders.R1 = { status: 'partially_fulfilled', packages: [pack('M1')] }; await nss.sync(o.id);
  nssOrders.R1 = { status: 'cancelled', packages: [pack('M1')] }; await nss.sync(o.id);
  assert.equal(db.orders.get(o.id).status, 'shipped');
  assert.ok(db.admin_notifications.find((n) => n.key === `nss_missing:${o.id}`));
  await assert.rejects(nss.cancel(o.id), /already sent/);
});

test('NextSmartShip: a part that left since the last look stops the cancel, before and during it', async () => {
  const refused = async (n, now, during) => {
    const o = atNss(n, { status: 'requested' }); nssOrders[n] = now; onCancel = during ? () => { nssOrders[n] = during; } : null; const asked = cancels.length;
    try { await assert.rejects(nss.cancel(o.id), /already sent/); } finally { onCancel = null; }
    return { o: db.orders.get(o.id), asked: cancels.length - asked };
  };
  const before = await refused('S1', { status: 'partially_fulfilled', packages: [pack('L1')] });
  assert.equal(before.asked, 0, 'not even asked to cancel'); assert.notEqual(before.o.status, 'refunded');
  const during = await refused('S2', { status: 'requested', packages: [] }, { status: 'cancelled', packages: [pack('L2')] });
  assert.equal(during.asked, 1); assert.equal(during.o.status, 'shipped');
  assert.ok(db.admin_notifications.find((n) => n.key === `nss_missing:${during.o.id}`));
});

test('NextSmartShip: a cancelled order with a parcel on its way is never announced as a full refund', async () => {
  const o = atNss('S3', { status: 'requested', cancel_requested_at: 1 });
  nssOrders.S3 = { status: 'cancelled', packages: [{ nss_tracking_number: 'RESERVED' }, pack('L3')] }; await nss.sync(o.id);
  const cur = db.orders.get(o.id);
  assert.equal(cur.status, 'shipped'); assert.equal(db.shipments.get(cur.shipment_id).tracking, 'L3', 'the parcel that left, not the reserved number');
  assert.ok(!db.admin_notifications.find((n) => n.key === `nss_cancel:${o.id}`)); assert.ok(db.admin_notifications.find((n) => n.key === `nss_missing:${o.id}`));
});

test('NextSmartShip: nothing left, so the cancel goes through; no answer, no cancel', async () => {
  const o = atNss('S4', { status: 'requested' }); nssOrders.S4 = { status: 'requested', packages: [] };
  onCancel = () => { nssOrders.S4 = { status: 'cancelled', packages: [{ nss_tracking_number: 'RESERVED', delivery_status: 'pending' }] }; };
  try { assert.equal((await nss.cancel(o.id)).nss.status, 'cancelled'); } finally { onCancel = null; }
  assert.equal(db.orders.get(o.id).shipment_id, undefined);
  const lost = atNss('S5', { status: 'requested' }); const asked = cancels.length;
  await assert.rejects(nss.cancel(lost.id)); assert.equal(cancels.length, asked);
});

test('parcels in two warehouses are not one box; scanned together they are', () => {
  const o = order({ status: 'ready_to_ship' });
  const p = ['nss', 'malta'].map((k, i) => db.parcels.insert({ order_id: o.id, tracking: `W${i}`, status: 'received', weight_g: 500, warehouse_key: k, warehouse_name: k.toUpperCase() }));
  db.parcels.insert({ order_id: o.id, tracking: 'W9', status: 'received', weight_g: 500 }); // scanned without a warehouse
  const go = () => warehouse.ship(o.id, { carrier: 'DHL', tracking: 'T1', weight_g: 1500 }, { id: 'staff' });
  assert.throws(go, /different warehouses \(NSS, MALTA\)/); assert.equal(db.orders.get(o.id).status, 'ready_to_ship');
  db.parcels.update(p[0].id, { warehouse_key: 'malta', warehouse_name: 'MALTA' });
  assert.equal(go().parcel_ids.length, 3);
});

test('the queue shows logistics problems, and the bell does not ring twice for them', () => {
  const s = db.shipments.insert({ status: 'in_transit', tracking: 'Z', track: { status: 14, events: [{ text: 'Return to sender' }], at: Date.now() } });
  const back = order({ status: 'shipped', shipment_id: s.id });
  const cd = order({ cd: { status: 'unconfirmed', error: 'timeout' } }); const sfc = order({ sfc: { status: 'sent', error: 'HTTP 500' } });
  const due = order({ status: 'delivered', shipping_due: 4.5, shipping_settled: { at: Date.now() - 4 * 86400e3 } });
  const fresh = order({ status: 'shipped', shipping_due: 4.5, shipping_settled: { at: Date.now() } });
  const b = db.ship_bookings.insert({ ref: 'KS-1', status: 'attention', option: { carrier: 'DHL Express', service: 'Worldwide' }, payment: {} });
  const k = keys();
  for (const x of [`shipment:${back.id}`, `partner:${cd.id}:cd`, `partner:${sfc.id}:sfc`, `shipdue:${due.id}`, `ship:${b.id}`]) assert.ok(k.includes(x), x);
  assert.ok(!k.includes(`shipdue:${fresh.id}`), 'the customer has 3 days');
  assert.equal(new Set(k).size, k.length, 'every key once');
  bell.syncFromExceptions();
  const rang = (key) => Boolean(db.admin_notifications.find((n) => n.key === `exc:${key}`));
  assert.ok(rang(`shipment:${back.id}`)); assert.ok(!rang(`ship:${b.id}`)); assert.ok(!rang(`partner:${cd.id}:cd`));
});
