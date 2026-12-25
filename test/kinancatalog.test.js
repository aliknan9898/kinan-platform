// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Sellers add products from the Kinan catalogue (suppliers hidden); supplier imports are for Kinan only. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kcat-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', ADMIN_GOOGLE_EMAILS: 'boss@x.com', KINAN_WHOLESALE_PCT: '10' });
process.env.SELLER_SUPPLIER_IMPORTS = '0';
const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j };
}

test('Kinan catalogue: browse without suppliers, add at own price, Kinan price as seller cost, supplier imports closed', async () => {
  const kinan = require('../src/services/orders/buyforme').systemSeller();
  const src = db.listings.insert({ seller_id: kinan.id, source: 'cj', fulfillment: 'direct', status: 'active', title: 'LED Desk Lamp', cj_pid: 'P1', cj_from: 'GB', source_link: 'https://cjdropshipping.com/p1', images: ['https://img.example/1.jpg'], collections: ['home'],
    skus: [{ mp_sku_id: 'cj_V1', cj_vid: 'V1', props: 'White', price: 19.99, cost_sale: 10, stock: 40 }], sourcing: { gb_days: 5, eu_days: 8, quality: 9 } });
  const reg = await api('POST', '/api/auth/register', { role: 'seller', email: 's1@x.com', password: 'sellerpass1', shop_name: 'Lina', accept_terms: true });
  const sid = reg.body.seller_id || db.sellers.find((s) => s.shop_name === 'Lina').id;
  db.sellers.update(sid, { status: 'active', verified_manually: true, kyc: { state: 'verified' } });
  const tok = (await api('POST', '/api/auth/login', { email: 's1@x.com', password: 'sellerpass1', app: 'seller' })).body.token;
  const me = await api('GET', '/api/seller/me', null, tok);
  assert.strictEqual(me.body.supplier_imports ?? me.body.shop?.supplier_imports, false);
  // supplier imports are closed for sellers
  assert.strictEqual((await api('POST', '/api/seller/products/cj/preview', { ref: 'P1' }, tok)).status, 403);
  assert.strictEqual((await api('POST', '/api/seller/products/aliexpress/preview', { link: '1005000000000001' }, tok)).status, 403);
  assert.strictEqual((await api('GET', '/api/cj/search?q=lamp', null, tok)).status, 403);
  // browse: no supplier details
  const b = await api('GET', '/api/seller/kinan-catalog', null, tok);
  assert.strictEqual(b.status, 200, JSON.stringify(b.body)); assert.strictEqual(b.body.total, 1);
  const it = b.body.items[0];
  const kp = require('../src/services/catalog/kinanCatalog').lineCost(db.listings.get(it.id), db.listings.get(it.id).skus[0]);
  assert.ok(kp >= 11, 'at least cost + 10%'); assert.strictEqual(it.kinan_price, kp); assert.strictEqual(it.delivery_days, 5);
  assert.doesNotMatch(JSON.stringify(b.body), /cj|CJ|cjdropshipping|source_link|cost_sale/);
  // price must be above the Kinan price
  assert.strictEqual((await api('POST', `/api/seller/kinan-catalog/${src.id}`, { prices: { cj_V1: 10.5 } }, tok)).status, 400);
  const add = await api('POST', `/api/seller/kinan-catalog/${src.id}`, { prices: { cj_V1: 24.99 } }, tok);
  assert.strictEqual(add.status, 200, JSON.stringify(add.body));
  assert.strictEqual(add.body.status, 'active'); assert.strictEqual(add.body.source, 'kinan');
  assert.doesNotMatch(JSON.stringify(add.body), /cjdropshipping|cj_vid|cost_sale|"P1"/);
  assert.strictEqual((await api('POST', `/api/seller/kinan-catalog/${src.id}`, { prices: { cj_V1: 30 } }, tok)).status, 409, 'once per shop');
  // a link to a seller's copy leads to the Kinan original
  const viaCopy = await api('GET', `/api/seller/kinan-catalog/${add.body.id}`, null, tok);
  assert.strictEqual(viaCopy.status, 200); assert.strictEqual(viaCopy.body.id, src.id);
  // the seller's product list hides the supplier too
  const mine = await api('GET', '/api/seller/products', null, tok);
  assert.doesNotMatch(JSON.stringify(mine.body), /cjdropshipping|cj_vid|cost_sale/);
  assert.strictEqual(mine.body[0].skus[0].kinan_price, kp);
  // the copy still ships through the supplier internally
  const copy = db.listings.get(add.body.id);
  assert.strictEqual(copy.cj_pid, 'P1'); assert.strictEqual(copy.from_kinan, src.id); assert.strictEqual(copy.seller_id, sid);
  assert.strictEqual(require('../src/services/catalog/kinanCatalog').lineCost(copy, copy.skus[0]), kp);
  // price change below the Kinan price is refused
  assert.strictEqual((await api('PATCH', `/api/seller/products/${copy.id}`, { prices: { cj_V1: 9 } }, tok)).status, 400);
  assert.strictEqual((await api('PATCH', `/api/seller/products/${copy.id}`, { prices: { cj_V1: 22 } }, tok)).status, 200);

  // The Kinan original disappears from the storefront and carts while sellers can still import it.
  assert.equal((await api('GET', `/api/catalog/${src.id}`)).status, 404);
  assert.equal((await api('GET', `/api/catalog/${copy.id}`)).body.shop.name, 'Lina');
  assert.equal((await api('GET', `/api/catalog/many?ids=${src.id},${copy.id}`)).body.items.length, 1);
  assert.equal((await api('POST', '/api/cart/check', { country: 'GB', items: [{ listing_id: src.id, mp_sku_id: 'cj_V1' }] })).body.ok, false);

  const other = await api('POST', '/api/auth/register', { role: 'seller', email: 's2@x.com', password: 'sellerpass2', shop_name: 'Second Shop', accept_terms: true });
  db.sellers.update(other.body.seller_id || db.sellers.find((s) => s.shop_name === 'Second Shop').id, { status: 'active' });
  const second = (await api('POST', '/api/auth/login', { email: 's2@x.com', password: 'sellerpass2', app: 'seller' })).body.token;
  const notice = await api('GET', `/api/seller/kinan-catalog/${copy.id}`, null, second);
  assert.equal(notice.body.id, src.id);
  assert.equal(notice.body.retail_price, null);
  assert.deepEqual(notice.body.competing_offers.map(({ shop_name, price }) => [shop_name, price]), [['Lina', 22]]);
  const anotherCopy = await api('POST', `/api/seller/kinan-catalog/${src.id}`, { prices: { cj_V1: 27 } }, second);
  assert.equal(anotherCopy.status, 200, 'the notice does not block the second seller');
  assert.equal((await api('GET', `/api/catalog/${anotherCopy.body.id}`)).body.shop.name, 'Second Shop');

  const E = require('../src/services/catalog/eligibility');
  const route = E.routeOf(src);
  E.writeRecord(src.id, 'GB', 'cj_V1', route, { state: 'eligible', max_days: 5, expires_at: Date.now() + 86400e3 });
  assert.equal(E.variantState(copy, copy.skus[0], 'GB').state, 'eligible');
  E.writeRecord(copy.id, 'GB', 'cj_V1', route, { state: 'unavailable' });
  assert.equal(E.variantState(copy, copy.skus[0], 'GB').state, 'unavailable');

  db.listings.update(copy.id, { status: 'paused' });
  assert.equal((await api('GET', `/api/catalog/${src.id}`)).status, 404);
  db.sellers.update(anotherCopy.body.seller_id, { status: 'paused' });
  assert.equal((await api('GET', `/api/catalog/${src.id}`)).status, 200);

});

test('seller catalogue pages and adds never deep-copy the whole Kinan catalogue', (t) => {
  const catalogue = require('../src/services/catalog/kinanCatalog');
  const kinan = require('../src/services/orders/buyforme').systemSeller();
  const seller = { id: 'seller_memory_test', status: 'active' };
  const products = Array.from({ length: 25 }, (_, quality) => db.listings.insert({
    seller_id: kinan.id, source: 'cj', status: 'active', title: `Travel Mug ${quality}`,
    collections: ['travel'], keywords: ['thermal'], sourcing: { quality },
    skus: [{ mp_sku_id: 'mug', cost_sale: 4, price: 12, stock: 5 }]
  }));
  t.mock.method(db.listings, 'all', () => assert.fail('must not deep-copy the catalogue'));
  const first = catalogue.browse(seller, { q: 'travel thermal', dept: 'travel' });
  const second = catalogue.browse(seller, { q: 'travel thermal', dept: 'travel', page: 2 });
  assert.strictEqual(first.total, 25);
  assert.strictEqual(first.items.length, 24);
  assert.strictEqual(first.items[0].id, products[24].id);
  assert.deepStrictEqual(second.items.map(({ id }) => id), [products[0].id]);
  db.listings.update(products[0].id, { status: 'paused' });
  assert.throws(() => catalogue.add(seller, products[0].id), /not in the Kinan catalogue/);
});
