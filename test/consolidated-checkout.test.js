'use strict';
/* All-inclusive prices + consolidation: the cart quote and the checkout agree to the cent, the customer gets the saving
   from grouping items into one parcel, a crossed value threshold is charged, and Kinan never drops under break-even.
   No network, no real payments (demo mode, temporary database). */
process.env.CHARM_PRICES = '0'; // exact prices below; charm prices have their own tests
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-consol-'));
delete process.env.DATABASE_URL; delete process.env.STRIPE_SECRET_KEY;
const db = require('../src/db');
const L = require('../src/services/money/landed');

const kinan = () => require('../src/services/orders/buyforme').systemSeller();
const product = (title, cost) => db.listings.insert({ seller_id: kinan().id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '7', title, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['https://ae01.alicdn.com/x.jpg'],
  skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: cost, stock: 50 }] });
const addr = { name: 'Test Buyer', phone: '+4930123456', line1: 'Teststr 1', city: 'Berlin', country_code: 'DE', postal_code: '10115' };

async function withServer(fn) {
  const { server } = require('../src/server');
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise((resolve) => server.close(resolve)); }
}
const quote = (base, items) => fetch(`${base}/api/shipping/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, country_code: 'DE' }) }).then((r) => r.json());

test('three of one item to Germany: one parcel, the saving is shown in the quote and taken off at checkout', async () => {
  const l = product('Cap', 6);
  const view = require('../src/services/catalog/catalog').buyerListing(l.id, 'DE');
  const unit = view.skus[0].price;
  assert.equal(unit, L.priceFor(l, l.skus[0], 'DE'), 'the product page shows the all-inclusive German price');
  assert.equal(view.taxes_included, true, 'the card carries the DDP flag the apps show as the badge');
  assert.equal(require('../src/services/catalog/catalog').buyerListing(l.id).taxes_included, undefined, 'no country: no duties-included claim');
  const items = [{ listing_id: l.id, mp_sku_id: view.skus[0].mp_sku_id, qty: 3 }];
  await withServer(async (base) => {
    const q = await quote(base, items);
    assert.equal(q.taxes_included, true);
    assert.ok(q.consolidation_saving > 5, `saving ${q.consolidation_saving}`);
    const expected = Math.round((unit * 3 + (q.fee || 0) - q.consolidation_saving) * 100) / 100;
    const order = await require('../src/services/orders/orders').checkout({ id: 'consol-buyer' }, { items, shipping_address: addr, expected_total: expected, currency: 'USD' });
    assert.equal(order.total, expected, 'quote and checkout agree');
    assert.equal(order.consolidation.saving, q.consolidation_saving);
    assert.equal(order.import_fee, undefined, 'no import charge on top: duty and VAT are in the price');
    // Kinan still keeps its margin on the real parcel
    const real = L.parcelPrice([{ cost: L.unitCost(l, l.skus[0], 'DE'), qty: 3, line: l.id }], 'DE', 0).price;
    assert.ok(order.total >= real, `${order.total} ≥ break-even ${real}`);
  });
});

test('a parcel that crosses the EU €150 threshold: the extra duty is charged, never lost', async () => {
  const l = product('Lamp', 90);
  const view = require('../src/services/catalog/catalog').buyerListing(l.id, 'DE');
  const items = [{ listing_id: l.id, mp_sku_id: view.skus[0].mp_sku_id, qty: 2 }];
  await withServer(async (base) => {
    const q = await quote(base, items);
    assert.ok(q.import_fee > 0, 'the ad valorem duty of the bigger parcel');
    assert.equal(q.consolidation_saving, undefined);
    const expected = Math.round((view.skus[0].price * 2 + q.fee) * 100) / 100;
    const order = await require('../src/services/orders/orders').checkout({ id: 'consol-buyer2' }, { items, shipping_address: addr, expected_total: expected, currency: 'USD' });
    assert.equal(order.total, expected);
    const real = L.parcelPrice([{ cost: L.unitCost(l, l.skus[0], 'DE'), qty: 2, line: l.id }], 'DE', 0).price;
    assert.ok(order.total >= real);
  });
});

test('mixed cart quotes warehouse and direct delivery estimates independently', async (t) => {
  const make = (source, fulfillment, warehouse) => db.listings.insert({
    seller_id: kinan().id, status: 'active', source, fulfillment, title: 'Test item', currency: 'usd',
    cj_from: warehouse, skus: [{ mp_sku_id: 'S1', price: 12, stock: 5 }]
  });
  const listings = [
    make('manual', 'warehouse'),
    make('cj', 'direct', 'DE'),
    make('cj', 'direct', 'CN'),
    make('manual', 'warehouse'),
    make('banggood', 'direct'),
    make('banggood', 'direct')
  ];
  t.mock.method(require('../src/services/suppliers/cj'), 'quote', async () => ({
    fee: 0, days: '3–5', days_by_warehouse: { DE: '3–5' }
  }));
  t.mock.method(require('../src/services/suppliers/banggood'), 'quote', async () => ({
    fee: 0, days: '11–15', methods: [{ listing_id: listings[4].id, mp_sku_id: 'S1', days: '11–15' }]
  }));
  await withServer(async (base) => {
    const q = await quote(base, listings.map((l) => ({ listing_id: l.id, mp_sku_id: 'S1', qty: 1 })));
    assert.deepEqual(q.delivery_groups, [
      { kind: 'warehouse', days: q.days, line_indexes: [0, 3] },
      { kind: 'direct', days: '3–5', line_indexes: [1] },
      { kind: 'direct', days: null, line_indexes: [2] },
      { kind: 'direct', days: '11–15', line_indexes: [4] },
      { kind: 'direct', days: null, line_indexes: [5] }
    ]);
  });
});
