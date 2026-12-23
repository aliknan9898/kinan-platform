// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* One order through every Kinan app, over HTTP, with the requests each app really sends (phone apps: Bearer token):
   Seller lists → Admin approves → Reels shows, likes, follows and adds to the cart → Shop finds the same cart, buys →
   Seller and Admin see the order → Warehouse receives and ships → Shop shows the tracking → delivered.
   Also: one account for Shop and Reels, each role stays inside its app, and a password change signs out every app.
   Synthetic people in a temporary DATA_DIR; demo payment only. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-journey-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@example.test', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', CHARM_PRICES: '0' });
delete process.env.STRIPE_SECRET_KEY; delete process.env.DATABASE_URL;

const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');

let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
/** A phone app: its own session, like the one in its secure storage. */
class App {
  async call(method, p, body, want) {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text(); let json; try { json = JSON.parse(text); } catch { json = text; }
    assert.ok(want ? res.status === want : res.ok, `${res.status} instead of ${want || 'success'}: ${method} ${p}: ${text.slice(0, 200)}`);
    return json;
  }
  get(p, want) { return this.call('GET', p, undefined, want); }
  post(p, body = {}, want) { return this.call('POST', p, body, want); }
  async signIn(email, password, app) { this.token = (await this.post('/api/auth/login', { email, password, ...(app ? { app } : {}) })).token; return this; }
}

test('one order, one account, every app', async (t) => {
  const guest = new App(); const admin = await new App().signIn('boss@example.test', 'adminpass1', 'admin');
  const seller = new App(); let product; let sku;
  const shop = new App(); const reels = new App(); const warehouse = new App(); let order;

  await t.test('Seller lists a product; nobody sees it until Admin approves it', async () => {
    const reg = await guest.post('/api/auth/register', { role: 'seller', accept_terms: true, email: 'seller@example.test', password: 'sellerpass1', shop_name: 'Journey Shop' });
    await admin.call('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true });
    await seller.signIn('seller@example.test', 'sellerpass1');
    product = await seller.post('/api/seller/products/manual', { title: 'Blue mug', category: 'home', weight_kg: 0.5, images: [PNG], variants: [{ name: 'One', price: 10, stock: 5 }] });
    sku = product.skus[0].mp_sku_id;
    assert.equal((await guest.get('/api/reels/feed')).items.length, 0);
    await admin.post(`/api/admin/listings/${product.id}/approve`);
  });

  await t.test('one customer account signs in to Shop and Reels, with a session for each', async () => {
    await guest.post('/api/auth/register', { role: 'buyer', email: 'buyer@example.test', password: 'buyerpass1', name: 'Lina Buyer' });
    await shop.signIn('buyer@example.test', 'buyerpass1', 'shop'); await reels.signIn(' Buyer@Example.test', 'buyerpass1', 'shop');
    assert.notEqual(shop.token, reels.token);
    assert.equal((await shop.get('/api/me')).id, (await reels.get('/api/me')).id);
    assert.equal([...db.users.peek()].filter((u) => u.email === 'buyer@example.test').length, 1, 'no second account');
  });

  await t.test('what is done in Reels is there in Shop: cart, saved product, followed shop', async () => {
    const reel = (await reels.get('/api/reels/feed')).items[0].product;
    assert.equal(reel.id, product.id); sku = reel.skus[0].mp_sku_id;
    assert.equal((await shop.get(`/api/catalog/${product.id}`)).skus[0].mp_sku_id, sku, 'Reels and Shop name the variant alike');
    await reels.call('PUT', '/api/buyer/cart', { items: [{ listing_id: reel.id, mp_sku_id: reel.skus[0].mp_sku_id, qty: 2, title: reel.title }] });
    await reels.post(`/api/buyer/wishlist/${reel.id}`); await reels.post(`/api/buyer/follows/${reel.shop.id}`);
    const cart = (await shop.get('/api/buyer/cart')).items;
    assert.deepEqual(cart.map((l) => [l.listing_id, l.mp_sku_id, l.qty]), [[product.id, sku, 2]]);
    assert.deepEqual((await shop.get('/api/buyer/wishlist')).map((x) => x.listing_id), [product.id]);
    assert.deepEqual((await shop.get('/api/buyer/follows')).shops, [reel.shop.id]);
  });

  await t.test('Shop buys the cart; Seller and Admin see the paid order', async () => {
    const { items } = await shop.get('/api/buyer/cart');
    order = await shop.post('/api/buyer/checkout', { items, shipping_address: { name: 'Lina Buyer', phone: '+966500000000', country_code: 'SA', city: 'Riyadh', line1: 'Street 1' } });
    await shop.post(`/api/buyer/orders/${order.id}/demo-pay`);
    assert.equal((await reels.get(`/api/buyer/orders/${order.id}`)).id, order.id);
    assert.ok((await seller.get('/api/seller/orders')).some((o) => JSON.stringify(o).includes(order.id)), 'Seller has the order');
    assert.ok(JSON.stringify(await admin.get('/api/admin/orders')).includes(order.id), 'Admin has the order');
  });

  await t.test('Warehouse receives the parcel and ships; Shop shows the carrier and tracking, then delivered', async () => {
    await admin.post('/api/admin/staff', { name: 'Wei Staff', email: 'wh@example.test', password: 'staffpass1', role: 'warehouse' });
    await warehouse.signIn('wh@example.test', 'staffpass1');
    // The supplier's side (purchase and domestic tracking) is outside this journey: put the expected parcel in place.
    const o = db.orders.get(order.id);
    db.orders.update(o.id, { sub_orders: o.lines.map((l) => ({ seller_id: l.seller_id, status: 'WAIT_BUYER_CONFIRM_GOODS', manual: true })) });
    db.parcels.insert({ order_id: o.id, seller_id: o.lines[0].seller_id, tracking: 'SF100200300', status: 'expected' });
    const got = await warehouse.post('/api/warehouse/receive', { tracking: 'SF100200300', location: 'A-01', weight_g: 850 });
    assert.equal(got.matched, true);
    assert.equal((await warehouse.post('/api/warehouse/receive', { tracking: 'SF100200300' })).duplicate, true, 'a second scan is no second parcel');
    assert.equal((await warehouse.get('/api/warehouse/overview')).orders.find((x) => x.id === order.id).can_ship, true);
    await warehouse.post(`/api/warehouse/orders/${order.id}/ship`, { carrier: 'DHL Express', tracking: 'JD0140000001', weight_g: 900 });
    const seen = await shop.get(`/api/buyer/orders/${order.id}`);
    assert.equal(seen.status, 'shipped'); assert.ok(JSON.stringify(seen).includes('JD0140000001'));
    assert.ok(!JSON.stringify(await warehouse.get('/api/warehouse/overview')).includes('buyer@example.test'), 'the warehouse never gets the email');
    await warehouse.post(`/api/warehouse/orders/${order.id}/delivered`);
    assert.equal((await shop.get(`/api/buyer/orders/${order.id}`)).status, 'delivered');
  });

  await t.test('each role stays inside its app', async () => {
    for (const app of [shop, reels, seller]) { await app.get('/api/warehouse/overview', 403); await app.get('/api/admin/orders', 403); }
    await warehouse.get('/api/admin/orders', 403); await shop.get('/api/seller/orders', 403); await warehouse.get('/api/buyer/cart', 403);
    for (const p of ['/api/me', '/api/buyer/cart', '/api/seller/orders', '/api/admin/orders', '/api/warehouse/overview']) await guest.get(p, 401);
  });

  await t.test('signing out of one app leaves the other signed in; a new password signs out the others', async () => {
    const third = await new App().signIn('buyer@example.test', 'buyerpass1', 'shop');
    await third.post('/api/auth/logout'); await third.get('/api/me', 401); await reels.get('/api/me');
    await shop.post('/api/buyer/password', { current: 'buyerpass1', password: 'buyerpass2' });
    await reels.get('/api/me', 401);
    await guest.post('/api/auth/login', { email: 'buyer@example.test', password: 'buyerpass1' }, 401);
    await reels.signIn('buyer@example.test', 'buyerpass2', 'shop'); await reels.get('/api/me');
  });
});
