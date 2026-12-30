// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
'use strict';
process.env.CHARM_PRICES = '0';
/* Saved items: the price when saved, and Undo after removing one. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'saved-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example' });
delete process.env.STRIPE_SECRET_KEY;

const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');
let base; let a; let b; const ids = [];
async function api(method, p, body, token) {
  const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, body: await res.json().catch(() => null) };
}
const login = async (e, p) => (await api('POST', '/api/auth/login', { email: e, password: p })).body.token;
const saved = async (t) => (await api('GET', '/api/buyer/wishlist', null, t)).body;
const price = (id, v) => db.listings.update(id, (l) => ({ ...l, skus: l.skus.map((s) => ({ ...s, price: v })) }));
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  const boss = await login('boss@x.com', 'adminpass1');
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'S' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const sel = await login('s@x.com', 'sellerpass');
  for (const title of ['Lamp', 'Chair']) {
    const p = (await api('POST', '/api/seller/products/manual', { title, category: 'home', weight_kg: 0.5, images: [PNG], variants: [{ name: 'One', price: 50, stock: 5 }] }, sel)).body;
    await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss); ids.push(p.id);
  }
  for (const n of ['a', 'b']) await api('POST', '/api/auth/register', { role: 'buyer', email: `${n}@x.com`, password: 'buyerpass1', name: n });
  a = await login('a@x.com', 'buyerpass1'); b = await login('b@x.com', 'buyerpass1');
});
test.after(() => server.close());

test('undo brings an item back as it was: the price when saved, and its place in the list', async () => {
  for (const id of ids) await api('POST', `/api/buyer/wishlist/${id}`, null, a);
  const before = await saved(a);
  price(ids[0], 40);
  await api('DELETE', `/api/buyer/wishlist/${ids[0]}`, null, a);
  assert.deepEqual((await saved(a)).map((x) => x.listing_id), [ids[1]]);
  assert.equal((await api('POST', `/api/buyer/wishlist/${ids[0]}`, null, a)).status, 200);
  const after = await saved(a);
  assert.deepEqual(after.map((x) => x.listing_id), before.map((x) => x.listing_id));
  const back = after.find((x) => x.listing_id === ids[0]);
  assert.equal(back.price_when_saved, 50); assert.equal(back.price, 40);
  assert.equal(back.saved_at, before.find((x) => x.listing_id === ids[0]).saved_at);
});

test('undo also works for an item that is paused, but nobody else can save it', async () => {
  db.listings.update(ids[1], { status: 'paused' });
  await api('DELETE', `/api/buyer/wishlist/${ids[1]}`, null, a);
  assert.equal((await api('POST', `/api/buyer/wishlist/${ids[1]}`, null, b)).status, 404, 'another customer');
  assert.equal((await api('POST', `/api/buyer/wishlist/${ids[1]}`, null, a)).status, 200);
  assert.equal((await api('POST', `/api/buyer/wishlist/${ids[1]}`, null, a)).status, 200, 'twice is harmless');
  assert.equal((await saved(a)).filter((x) => x.listing_id === ids[1]).length, 1);
  db.listings.update(ids[1], { status: 'active' });
});

test('after ten minutes it is a new save, at the price of now', async (t) => {
  await api('DELETE', `/api/buyer/wishlist/${ids[0]}`, null, a);
  const real = Date.now; t.after(() => { Date.now = real; }); Date.now = () => real() + 11 * 60e3;
  await api('POST', `/api/buyer/wishlist/${ids[0]}`, null, a);
  Date.now = real;
  assert.equal((await saved(a)).find((x) => x.listing_id === ids[0]).price_when_saved, 40);
});

test('the page: cards, a filter only when something got cheaper, undo, and six languages', () => {
  const root = path.join(__dirname, '..'); const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  const all = read('public/assets/route-account.js'); const page = all.slice(all.indexOf('async function savedPage'), all.indexOf('// ---------- Kinan points'));
  assert.match(page, /drops \? `<div class="kn-chips/); assert.match(page, /actionLabel: t\('Undo'\)/); assert.match(page, /esc\(T\(x\)\)/);
  assert.match(read('public/assets/core.js'), /h\.startsWith\('#\/saved'\)/, 'the Account tab stays marked');
  assert.match(read('public/assets/kinan-3d.css'), /\.sv-heart \{[^}]*width: 44px; height: 44px/);
  const seed = JSON.parse(read('src/services/uiSeed.json')).text; const ar = read('public/assets/i18n.js');
  for (const k of ['Cheaper by', 'since you saved it', 'Price dropped', 'We email you when it is back', 'Remove from saved items']) { assert.equal(seed[k].filter(Boolean).length, 4, k); assert.ok(ar.includes(`'${k}': '`), k); }
});
