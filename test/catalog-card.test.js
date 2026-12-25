'use strict';
/* Product lists: view=card sends only what a card shows, browsing never changes stored products,
   and paging walks the whole catalogue without gaps or repeats (endless scrolling relies on it). */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'catalog-card-'));
const db = require('../src/db');
const catalog = require('../src/services/catalog/catalog');

db.sellers.insert({ id: 's1', status: 'active', shop_name: 'Kinan', user_id: 'u1' });
for (let i = 0; i < 60; i += 1) {
  db.listings.insert({ id: `l${i}`, seller_id: 's1', status: 'active', title: `Product ${i}`, title_ar: `منتج ${i}`, description: 'long text '.repeat(200), currency: 'USD',
    images: [`https://img.test/${i}a.jpg`, `https://img.test/${i}b.jpg`], skus: [{ mp_sku_id: `k${i}a`, props: 'Color:Red', price: 10 + i, stock: 5 }, { mp_sku_id: `k${i}b`, props: 'Color:Blue', price: 12 + i, stock: 5 }],
    category: 'home', created_at: 1_700_000_000_000 + i });
}

test('view=card: the card fields only, one image, same prices as the full view', () => {
  const full = catalog.browse({ limit: 5 }).items; const card = catalog.browse({ limit: 5, view: 'card' }).items;
  assert.deepStrictEqual(card.map((p) => p.id), full.map((p) => p.id));
  for (const [i, p] of card.entries()) {
    assert.strictEqual(p.min_price, full[i].min_price); assert.strictEqual(p.title_ar, full[i].title_ar);
    assert.deepStrictEqual(p.images, full[i].images.slice(0, 1)); assert.deepStrictEqual(p.shop, full[i].shop);
    for (const k of ['description', 'description_ar', 'skus', 'option_groups']) assert.ok(!(k in p), `${k} is not sent for a card`);
  }
  assert.ok(JSON.stringify(card).length * 5 < JSON.stringify(full).length, 'a card list is a fraction of the full one');
});

test('browsing reads products without changing them', () => {
  const before = JSON.stringify(db.listings.all());
  catalog.browse({ limit: 100000 }); catalog.browse({ limit: 24, sort: 'price_asc', view: 'card' }); catalog.browse({ q: 'product 1', limit: 10 });
  assert.strictEqual(JSON.stringify(db.listings.all()), before);
});

test('paging 24 at a time returns every product once, newest first', () => {
  const seen = []; let total = 0;
  for (let offset = 0; offset < 100; offset += 24) { const d = catalog.browse({ limit: 24, offset, view: 'card' }); total = d.total; seen.push(...d.items.map((p) => p.id)); if (d.items.length < 24) break; }
  assert.strictEqual(total, 60); assert.strictEqual(seen.length, 60); assert.strictEqual(new Set(seen).size, 60);
  assert.strictEqual(seen[0], 'l59');
});

test('catalogue index refreshes after seller and listing changes', () => {
  assert.strictEqual(catalog.categoryCounts().home, 60);
  db.sellers.update('s1', { status: 'paused' });
  try {
    assert.strictEqual(catalog.categoryCounts().home, undefined);
    assert.strictEqual(catalog.browse().total, 0);
  } finally {
    db.sellers.update('s1', { status: 'active' });
  }
  db.listings.update('l59', { status: 'paused' });
  try {
    assert.strictEqual(catalog.categoryCounts().home, 59);
    assert.strictEqual(catalog.browse({ limit: 1 }).items[0].id, 'l58');
  } finally {
    db.listings.update('l59', { status: 'active' });
  }
});

test('cards show the delivery time for the shopper country, the same as the product page', () => {
  db.listings.update('l3', { fulfillment: 'direct', sourcing: { gb_min: 5, gb_days: 9 } });
  const page = catalog.browse({ limit: 100, view: 'card', country: 'GB' }).items;
  const l3 = page.find((p) => p.id === 'l3');
  const d = catalog.delivery('l3', 'GB');
  assert.deepStrictEqual(l3.eta, [d.min_days, d.max_days]); assert.deepStrictEqual(l3.eta, [5, 9]); assert.strictEqual(l3.eta_known, true);
  assert.ok(page.every((p) => Array.isArray(p.eta) && p.eta[0] > 0 && p.eta[0] <= p.eta[1]), 'every card has a delivery time');
  assert.ok(!('eta' in catalog.browse({ limit: 5, view: 'card' }).items[0]), 'no country: no estimate');
  assert.deepStrictEqual(catalog.many('l30,l31', 'GB').items[0].eta, catalog.browse({ limit: 100, view: 'card', country: 'GB' }).items.find((p) => p.id === 'l30').eta, 'recently viewed / wishlist cards too');
});

test('many(): only the asked products, same visibility rules as the catalogue, in the asked order', () => {
  const ids = catalog.browse({ limit: 3, view: 'card' }).items.map((p) => p.id);
  assert.ok(ids.length >= 2);
  const r = catalog.many([...ids].reverse().concat('lst_missing_1').join(','));
  assert.deepStrictEqual(r.items.map((p) => p.id), [...ids].reverse(), 'asked order, unknown ids dropped');
  const hidden = db.listings.insert({ id: 'lst_hidden_x', seller_id: 's1', status: 'private', title: 'Hidden', currency: 'USD', images: [], skus: [{ mp_sku_id: 'hx', price: 1, stock: 1 }] });
  assert.deepStrictEqual(catalog.many(`${hidden.id},${ids[0]}`).items.map((p) => p.id), [ids[0]], 'a product the catalogue hides stays hidden');
});
