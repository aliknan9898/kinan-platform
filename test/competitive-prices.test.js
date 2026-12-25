'use strict';
/* Competitive prices for EU/UK customers: the price shown is for the warehouse that really ships (EU stock: no EU
   import duty), EU-stock products come first, 2+ pieces cost less each, and the quote says what the price includes. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-'));
const db = require('../src/db');
const catalog = require('../src/services/catalog/catalog');
const L = require('../src/services/money/landed');
const kinan = () => require('../src/services/orders/buyforme').systemSeller().id;

const ae = (title, at) => db.listings.insert({ seller_id: kinan(), status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '9', title, currency: 'usd', created_at: at,
  images: ['https://x/1.jpg'], sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' },
  skus: [
    { mp_sku_id: `${title}-CN`, props: 'Red / China', opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: 'China' }], price: 9, cost_sale: 5, stock: 50, ae_sku_attr: 'a1' },
    { mp_sku_id: `${title}-ES`, props: 'Red / Spain', opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: 'Spain' }], price: 9, cost_sale: 5.5, stock: 10, ae_sku_attr: 'a2' }
  ] });
const cj = (title, from, at) => db.listings.insert({ seller_id: kinan(), status: 'active', source: 'cj', cj_from: from, fulfillment: 'direct', title, currency: 'usd', created_at: at,
  images: ['https://x/2.jpg'], skus: [{ mp_sku_id: `${title}-1`, props: '', price: 9, cost_sale: 5, stock: 40, cj_vid: 'v1' }] });

test('EU customer: the product page and cards show the EU-warehouse price (no EU import duty), as the cart charges', () => {
  const l = ae('Lamp', Date.now() - 5000);
  L.repriceKinan({ ids: [l.id] });
  const v = catalog.buyerListing(l.id, 'MT');
  const shown = v.skus[0].price;
  const es = db.listings.get(l.id).skus[1];
  const cart = require('../src/services/money/charm').shopPrice(db.listings.get(l.id), es, 'MT', require('../src/services/catalog/deals').priceOf(db.listings.get(l.id), es, 'MT')).price;
  assert.strictEqual(shown, cart, 'page price = cart price');
  const fromChina = L.minPrice(db.listings.get(l.id), db.listings.get(l.id).skus[0], 'MT');
  assert.ok(shown < fromChina - 4, `EU stock ${shown} is well under the China price ${fromChina}`);
  assert.ok(shown >= L.minPrice(db.listings.get(l.id), es, 'MT') - 1e-9, 'never under the margin price');
});

test('EU and UK customers see products that ship from inside their customs area first', () => {
  for (const x of db.listings.all()) db.listings.remove(x.id);
  const now = Date.now();
  cj('NewChina', 'CN', now); cj('OldGermany', 'DE', now - 10000); cj('UkOne', 'GB', now - 5000);
  const titles = (cc) => catalog.browse({ country: cc, limit: 10 }).items.map((p) => p.title);
  assert.deepStrictEqual(titles('MT'), ['OldGermany', 'NewChina', 'UkOne'], 'EU stock first, then newest first');
  assert.deepStrictEqual(titles('GB'), ['UkOne', 'NewChina', 'OldGermany']);
  assert.deepStrictEqual(titles('US'), ['NewChina', 'UkOne', 'OldGermany'], 'elsewhere: newest first as before');
});

test('2 or more of a China-shipped product cost less each (import charges once per line), as the cart charges', async () => {
  const l = cj('Mug', 'CN', Date.now());
  L.repriceKinan({ ids: [l.id] });
  const v = catalog.buyerListing(l.id, 'MT');
  const s = v.skus[0];
  assert.ok(s.each2 > 0 && s.each2 < s.price * 0.8, `each from 2: ${s.each2} vs ${s.price}`);
  const fresh = db.listings.get(l.id);
  const cons = L.consolidate([{ listing: fresh, sku: fresh.skus[0], qty: 2 }], 'MT');
  assert.ok(Math.abs((s.price * 2 + cons.adjustment) / 2 - s.each2) < 0.011, 'same saving as the cart');
  assert.ok(s.each2 * 2 >= L.parcelPrice([{ cost: L.unitCost(fresh, fresh.skus[0], 'MT'), qty: 2, line: l.id }], 'MT', undefined, { origin: 'CN' }).price - 0.02, 'margin kept');
  const uk = catalog.buyerListing(l.id, 'GB').skus[0];
  assert.ok(!uk.each2, 'no fixed import charges to the UK under £135: no multi-buy line');
});

test('the quote says what the price includes: duty, EU handling fee, VAT', () => {
  const l = db.listings.all((x) => x.title === 'Mug')[0];
  const parcels = L.consolidate([{ listing: l, sku: l.skus[0], qty: 1 }], 'MT').parcels;
  assert.ok(parcels[0].duty > 3 && parcels[0].handling > 2 && parcels[0].tax > 0, JSON.stringify(parcels[0]));
  const src = require('./support/server-source').serverSource();
  assert.match(src, /included: \{ duty: r2\(incl\.duty\), handling: r2\(incl\.handling\), tax: r2\(incl\.tax\) \}/);
});

test('Malta uses the fresh AliExpress quote for the selected warehouse variant, including free shipping', () => {
  const l = ae('Malta route lamp', Date.now());
  const [china, spain] = l.skus;
  const E = require('../src/services/catalog/eligibility');
  const currency = require('../src/config').config.currency.toUpperCase();
  const baseline = catalog.buyerListing(l.id, 'MT').skus[0].price;
  const write = (s, fields) => E.writeRecord(l.id, 'MT', s.mp_sku_id, 'ae_direct', {
    state: 'eligible', max_days: 5, origin: 'ES', currency, expires_at: Date.now() + 3600000, ...fields
  });

  write(spain, { fee: 0, origin: 'CN' });
  assert.equal(L.aeShip(l, 'MT', spain), 2, 'different warehouse');
  write(spain, { fee: 0, currency: 'INVALID' });
  assert.equal(L.aeShip(l, 'MT', spain), 2, 'different currency');
  write(spain, { fee: 0, expires_at: Date.now() - 1 });
  assert.equal(L.aeShip(l, 'MT', spain), 2, 'expired quote');
  write(spain, { fee: 1 });
  const version = E.version();
  write(spain, { fee: 0 });
  assert.notEqual(E.version(), version, 'a price-only change invalidates catalog caches');
  assert.equal(L.aeShip(l, 'MT', spain), 0);
  assert.equal(L.aeShip(l, 'MT', china), 2, 'price stays tied to the selected variant');
  assert.equal(L.aeShip(l, 'DE', spain), 2, 'price stays tied to the destination');

  const price = catalog.buyerListing(l.id, 'MT').skus[0].price;
  const cart = require('../src/services/money/charm').shopPrice(l, spain, 'MT', require('../src/services/catalog/deals').priceOf(l, spain, 'MT')).price;
  assert.equal(price, cart);
  assert.ok(price < baseline);
  assert.ok(price >= L.breakEven(l, spain, 'MT'));
  console.log(`Malta fixture (base sale currency): ${baseline} -> ${price}`);
});

test('Malta catalog cards compare the deal and regular price including the same shipping cost', () => {
  const l = db.listings.insert({ seller_id: kinan(), status: 'active', fulfillment: 'warehouse',
    title: 'Malta warehouse deal', images: ['https://x/1.jpg'], currency: 'usd', weight_kg: 0.1,
    skus: [{ mp_sku_id: 'warehouse-deal', props: '', price: 10, stock: 10 }] });
  db.settings.insert({ id: 'deals', ends: Date.now() + 60000, items: [{ id: l.id, pct: 20 }] });
  const product = catalog.buyerListing(l.id, 'MT');
  const [card] = catalog.browse({ country: 'MT', ids: [l.id], view: 'card' }).items;
  assert.ok(card.ship_fee > 0);
  assert.equal(card.was_min_price, Math.round((product.was_min_price + card.ship_fee) * 100) / 100);
  assert.ok(card.was_min_price > card.delivered_price);
  assert.ok(card.deal.pct < product.deal.pct);
});

test('a configured deal disappears when the margin floor leaves the price unchanged', () => {
  const l = ae('Malta price floor', Date.now());
  const original = catalog.buyerListing(l.id, 'MT');
  db.settings.update('deals', { items: [{ id: l.id, pct: 10 }], min_margin: 10 });
  const product = catalog.buyerListing(l.id, 'MT');
  assert.equal(product.min_price, original.min_price);
  assert.equal(product.deal, undefined);
  assert.equal(product.was_min_price, undefined);
});
