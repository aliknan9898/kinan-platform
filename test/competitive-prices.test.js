'use strict';
/* Competitive prices for EU/UK customers: the price shown is for the warehouse that really ships (EU stock: no EU
   import duty), EU-stock products come first, 2+ pieces cost less each, and the quote says what the price includes. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cp-'));
const db = require('../src/db');
const catalog = require('../src/services/catalog');
const L = require('../src/services/landed');
const kinan = () => require('../src/services/buyforme').systemSeller().id;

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
  const cart = require('../src/services/charm').shopPrice(db.listings.get(l.id), es, 'MT', require('../src/services/deals').priceOf(db.listings.get(l.id), es, 'MT')).price;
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
  const src = fs.readFileSync(path.join(__dirname, '../src/server.js'), 'utf8');
  assert.match(src, /included: \{ duty: r2\(incl\.duty\), handling: r2\(incl\.handling\), tax: r2\(incl\.tax\) \}/);
});
