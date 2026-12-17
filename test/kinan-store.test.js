'use strict';
/* Kinan's own store: the owner and staff with the kinan_store role run the same shop in Seller Center; the staff
   cannot touch payouts, bank details, Stripe, terms or supplier payments, nor Admin. The store shows the KINAN logo. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-store-'));
Object.assign(process.env, { ADMIN_EMAIL: 'owner@x.com', ADMIN_PASSWORD: 'adminpass1', AI_AUTO_REVIEW: 'off' });
delete process.env.TELEGRAM_BOT_TOKEN;
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');

test('Kinan store: run by the owner and store staff, money stays with the owner', async (t) => {
  auth.bootstrapAdmin();
  // an earlier version marked the owner's personal shop official: that is cleared
  db.sellers.insert({ id: 'old_official', user_id: null, status: 'active', shop_name: 'Old system shop', system: true, official: true });
  await new Promise((r) => server.listen(0, r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, p, body, token, headers = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const login = async (email, password, app) => (await api('POST', '/api/auth/login', { email, password, ...(app ? { app } : {}) })).body.token;
  const owner = await login('owner@x.com', 'adminpass1');

  const store = (await api('GET', '/api/admin/kinan-store', null, owner)).body;
  assert.ok(store.id); assert.strictEqual(store.logo, '/assets/logo-main.png'); assert.deepStrictEqual(store.staff, []);
  assert.strictEqual(db.sellers.get(store.id).official, true);
  assert.strictEqual(store.id, require('../src/services/buyforme').systemSeller().id, 'the "Kinan" shop on product cards');
  assert.strictEqual(store.name, 'Kinan'); assert.strictEqual(db.sellers.get('old_official').official, false);
  assert.strictEqual((await api('GET', '/api/seller/me', null, owner)).body.id, store.id, 'the owner runs the same store');

  // the owner adds a store employee
  assert.strictEqual((await api('POST', '/api/admin/staff', { name: 'Sara', email: 'sara@x.com', password: 'storepass1', role: 'kinan_store' }, owner)).status, 201);
  const sara = await login('sara@x.com', 'storepass1', 'seller');
  assert.ok(sara, 'store staff sign in to Seller Center');
  const me = await api('GET', '/api/seller/me', null, sara);
  assert.strictEqual(me.status, 200); assert.strictEqual(me.body.id, store.id);
  // accept the terms as the owner, then the employee edits the shop
  const terms = await api('POST', '/api/seller/terms', { accept: true, version: auth.SELLER_TERMS_VERSION }, owner);
  assert.ok(terms.status < 300, JSON.stringify(terms.body));
  const edit = await api('PATCH', '/api/seller/me', { shop_name: 'Kinan Official' }, sara);
  assert.strictEqual(edit.status, 200, JSON.stringify(edit.body));
  assert.strictEqual(db.sellers.get(store.id).shop_name, 'Kinan Official');

  // never the money, the terms, or Admin
  for (const [m, p] of [['POST', '/api/seller/payouts'], ['POST', '/api/seller/payout-methods'], ['POST', '/api/seller/stripe/onboard'], ['POST', '/api/seller/terms'], ['POST', '/api/seller/orders/ord_x/pay']]) {
    const r = await api(m, p, {}, sara);
    assert.strictEqual(r.status, 403, `${m} ${p}: ${JSON.stringify(r.body)}`);
  }
  assert.strictEqual((await api('GET', '/api/admin/users', null, sara)).status, 403);
  assert.strictEqual((await api('GET', '/api/admin/kinan-store', null, sara)).status, 403);
  assert.strictEqual((await api('GET', '/api/admin/kinan-store', null, owner)).body.staff[0].email, 'sara@x.com');

  // the Kinan store has a shop page: official badge, cover, description, highlights; sections biggest first
  for (const [i, c] of ['home', 'home', 'home', 'beauty'].entries()) db.listings.insert({ id: `lst_k${i}`, seller_id: store.id, status: 'active', category: c, title: 'x', currency: 'USD', images: [], skus: [{ mp_sku_id: `k${i}`, price: 9, stock: 1 }] });
  const page = await api('GET', `/api/shops/${store.id}`);
  assert.strictEqual(page.status, 200, JSON.stringify(page.body));
  assert.strictEqual(page.body.official, true); assert.strictEqual(page.body.cover, '/assets/kinan-store-cover.jpg');
  assert.ok(page.body.description.startsWith("Kinan's official store")); assert.strictEqual(page.body.highlights.length, 4);
  assert.deepStrictEqual(page.body.sections.map((x) => x.category), ['home', 'beauty']);
  assert.strictEqual((await api('GET', '/api/shops/old_official')).status, 404, 'other system shops stay hidden');
  // a seller with no logo still shows none; the Kinan store shows the KINAN logo on product cards
  const catalog = require('../src/services/catalog');
  assert.strictEqual(catalog.logoUrl({ id: 's', shop_name: 'X' }), null);
  assert.strictEqual(catalog.logoUrl(db.sellers.get(store.id)), '/assets/logo-main.png');
});

test('the owner’s Gmail with a seller account (personal shop) opens the Kinan store, not that shop', () => {
  const store = auth.kinanStore();
  const u = db.users.insert({ email: 'owner@x.com', name: 'Owner', role: 'seller', status: 'active', pass: null, google_sub: 'g-owner-seller' });
  const personal = db.sellers.insert({ user_id: u.id, shop_name: 'Personal shop', status: 'active' });
  db.users.update(u.id, { seller_id: personal.id });
  const pub = auth.publicUser(db.users.get(u.id));
  assert.strictEqual(pub.owner, true);
  const ctx = auth.requireRole(pub, 'seller');
  assert.strictEqual(ctx.seller.id, store.id, 'Seller Center (website and app) runs the Kinan store');
  assert.strictEqual(ctx.user.seller_id, store.id);
  // A normal seller still gets their own shop
  const other = db.users.insert({ email: 'shop@x.com', name: 'Shop', role: 'seller', status: 'active', pass: null });
  const own = db.sellers.insert({ user_id: other.id, shop_name: 'Own', status: 'active' });
  db.users.update(other.id, { seller_id: own.id });
  assert.strictEqual(auth.requireRole(auth.publicUser(db.users.get(other.id)), 'seller').seller.id, own.id);
});
