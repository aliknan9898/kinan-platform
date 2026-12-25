// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
process.env.CHARM_PRICES = '0'; // exact-price fixtures below; charm prices have their own tests (charm.test.js)
/* Packing options, storage + one box for several orders (shipping saving to wallet), check photos. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'whp-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', PACKAGING_PROTECT_FEE: '2' });
delete process.env.STRIPE_SECRET_KEY;

const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j, headers: res.headers };
}
const login = async (e, p) => (await api('POST', '/api/auth/login', { email: e, password: p })).body.token;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Pretend the warehouse received every item of an order. */
function arrive(orderId) {
  const o = db.orders.get(orderId);
  db.orders.update(o.id, { status: 'ready_to_ship', sub_orders: o.lines.map((l) => ({ seller_id: l.seller_id, status: 'WAIT_BUYER_CONFIRM_GOODS', manual: true })) });
  db.parcels.insert({ order_id: o.id, tracking: `T${o.id}`, status: 'received', weight_g: 500 });
}

test('packing, storage, combined box and photos', async () => {
  const boss = await login('boss@x.com', 'adminpass1');
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'S' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const sel = await login('s@x.com', 'sellerpass');
  const p = (await api('POST', '/api/seller/products/manual', { title: 'Mug', category: 'home', weight_kg: 0.5, images: [PNG], variants: [{ name: 'One', price: 10, stock: 50 }] }, sel)).body;
  await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss);
  await api('POST', '/api/auth/register', { role: 'buyer', email: 'c@x.com', password: 'buyerpass1', name: 'C' });
  const cust = await login('c@x.com', 'buyerpass1');
  const addr = { name: 'C', phone: '+966', country_code: 'SA', city: 'Riyadh', line1: 'St 1' };
  const buy = async (extra) => (await api('POST', '/api/buyer/checkout', { items: [{ listing_id: p.id, mp_sku_id: p.skus[0].mp_sku_id, qty: 1 }], shipping_address: addr, ...extra }, cust)).body;

  const unavailable = await buy({ photo_inspection: true });
  assert.match(unavailable.error, /unavailable/);
  db.listings.update(p.id, { source_link: 'https://detail.1688.com/offer/123456789.html' });
  assert.strictEqual((await api('GET', `/api/catalog/${p.id}`)).body.photo_inspection_available, true);
  const o1 = await buy({ packaging: 'protect', hold: true, photo_inspection: true });
  assert.strictEqual(o1.qc.requested, true);
  assert.strictEqual((await api('POST', `/api/warehouse/orders/${o1.id}/qc-photos`, { images: [PNG] }, boss)).status, 409);

  assert.strictEqual(o1.packaging_fee, 2); assert.strictEqual(o1.total, o1.subtotal + o1.shipping_fee + 2); assert.strictEqual(o1.hold, true);
  assert.strictEqual((await api('POST', '/api/buyer/checkout', { items: [{ listing_id: p.id, mp_sku_id: p.skus[0].mp_sku_id, qty: 1 }], shipping_address: addr, packaging: 'gold' }, cust)).status, 400);
  const o2 = await buy({ hold: true });
  for (const o of [o1, o2]) { await api('POST', `/api/buyer/orders/${o.id}/demo-pay`, null, cust); arrive(o.id); }

  // Warehouse staff
  await api('POST', '/api/admin/staff', { name: 'w', email: 'w@x.com', password: 'staffpass1', role: 'warehouse' }, boss);
  const wh = await login('w@x.com', 'staffpass1');
  const ship = (id, body) => api('POST', `/api/warehouse/orders/${id}/ship`, { carrier: 'DHL Express', tracking: 'TRK1', weight_g: 1000, ...body }, wh);
  assert.match((await ship(o1.id)).body.error, /store it/);

  assert.strictEqual(o2.qc.requested, false);
  assert.strictEqual((await api('POST', `/api/warehouse/orders/${o2.id}/qc-photos`, { images: [PNG] }, wh)).status, 409);
  const rel = (await api('POST', '/api/buyer/ship-stored', null, cust)).body;
  assert.strictEqual(rel.released, 2);
  const upload = (images) => api('POST', `/api/warehouse/orders/${o1.id}/qc-photos`, { images }, wh);
  const detail = async () => (await api('GET', `/api/buyer/orders/${o1.id}`, null, cust)).body;
  const decide = (body) => api('POST', `/api/buyer/orders/${o1.id}/qc`, body, cust);
  const ov = async () => (await api('GET', '/api/warehouse/overview', null, wh)).body.orders;
  assert.strictEqual((await ship(o1.id)).status, 409);
  assert.strictEqual((await ship(o2.id, { with: [o1.id] })).status, 409);
  assert.strictEqual((await api('POST', `/api/warehouse/orders/${o1.id}/label`, {}, wh)).status, 409);
  assert.deepStrictEqual((await ov()).find((x) => x.id === o2.id).combine_with, []);
  assert.strictEqual((await upload([PNG, PNG])).body.photos, 2);
  const first = (await detail()).qc.revision;
  const img = await api('GET', `/api/buyer/orders/${o1.id}/qc/1?v=${first}`, null, cust);
  assert.strictEqual(img.status, 200);
  assert.strictEqual(img.headers.get('content-type'), 'image/png');
  const other = (await api('POST', '/api/auth/register', { role: 'buyer', email: 'z@x.com', password: 'buyerpass1', name: 'Z' }), await login('z@x.com', 'buyerpass1'));
  assert.strictEqual((await api('GET', `/api/buyer/orders/${o1.id}/qc/0?v=${first}`, null, other)).status, 404);
  assert.strictEqual((await ship(o1.id)).status, 409);
  assert.strictEqual((await decide({ ok: false, note: 'Wrong colour', revision: first })).status, 200);
  assert.strictEqual((await api('POST', `/api/admin/orders/${o1.id}/qc-resolved`, { note: 'Bypass' }, boss)).status, 409);
  assert.strictEqual((await upload([PNG])).body.photos, 1);
  assert.strictEqual((await decide({ ok: true, revision: first })).status, 409);
  const latest = (await detail()).qc.revision;
  assert.strictEqual((await decide({ ok: true, revision: latest })).status, 200);
  assert.strictEqual((await upload([PNG])).status, 409);
  assert.strictEqual((await ov()).find((x) => x.id === o1.id).can_ship, true);
  assert.deepStrictEqual((await ov()).find((x) => x.id === o1.id).combine_with, [o2.id]);

  // one box for both: paid 2× shipping, one combined price → saving to wallet
  const paid = db.orders.get(o1.id).shipping_fee + db.orders.get(o2.id).shipping_fee;
  const s = (await ship(o1.id, { with: [o2.id] })).body;
  assert.deepStrictEqual(s.order_ids, [o1.id, o2.id]);
  assert.strictEqual(db.orders.get(o2.id).status, 'shipped');
  const actual = require('../src/services/shipping/shipping').priceFor(1, 'SA').fee;
  const w = (await api('GET', '/api/buyer/wallet', null, cust)).body;
  assert.strictEqual(w.balance, Math.round((paid - actual) * 100) / 100);
  // delivering one delivers the box
  await api('POST', `/api/warehouse/orders/${o1.id}/delivered`, null, wh);
  assert.strictEqual(db.orders.get(o2.id).status, 'delivered');
});


test('photo inspection applies only to Taobao and 1688 routes through the warehouse', () => {
  const available = require('../src/services/catalog/catalog').photoInspectionAvailable;
  assert.ok(available({ taobao_item_id: '42' }));
  assert.ok(available({ source: '1688', fulfillment: 'warehouse' }));
  assert.ok(available({ source: 'manual', source_link: 'https://item.taobao.com/item.htm?id=42' }));
  assert.ok(!available({ source: 'taobao', fulfillment: 'direct' }));
  assert.ok(!available({ source: 'cj', fulfillment: 'warehouse' }));
  assert.ok(!available({ source_link: 'https://fake-taobao.com/item.htm?id=42' }));
});
