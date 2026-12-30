// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
'use strict';
/* Shipment and customs page: repeats what checkout stored, and promises "nothing to pay" only when every item is covered.
   No network, no real payments (demo mode, temporary database). */
process.env.CHARM_PRICES = '0';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-customs-'));
delete process.env.DATABASE_URL; delete process.env.STRIPE_SECRET_KEY;
const db = require('../src/db');
const orders = require('../src/services/orders');
const { summary } = require('../src/services/importSummary');

const kinan = require('../src/services/buyforme').systemSeller().id;
const cents = (v) => Math.round(v * 100);
const product = (title, cost) => db.listings.insert({ seller_id: kinan, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '7', title, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['https://ae01.alicdn.com/x.jpg'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: cost, stock: 50 }] });
const addr = { name: 'Test Buyer', phone: '+4930123456', line1: 'Teststr 1', city: 'Berlin', country_code: 'DE', postal_code: '10115' };
async function buy(cost, qty, currency = 'USD') {
  const l = product('Item', cost); const sku = require('../src/services/catalog').buyerListing(l.id, 'DE').skus[0].mp_sku_id;
  return orders.checkout({ id: 'customs-buyer' }, { items: [{ listing_id: l.id, mp_sku_id: sku, qty }], shipping_address: addr, currency });
}
const adds = (c, total) => assert.equal(cents(c.paid.goods) + cents(c.paid.duty) + cents(c.paid.handling) + cents(c.paid.tax) + cents(c.paid.import_fee), cents(total), 'the rows add up to the total');
const own = { line_no: '1', listing_id: 'k', seller_id: kinan, direct: true, cost_sale: 5, qty: 1, price: 20 };
const shop = { line_no: '2', listing_id: 's', seller_id: 'sel_x', direct: true, cost_sale: 5, qty: 1, price: 20 };
const stock = { line_no: '3', listing_id: 'w', seller_id: 'sel_x', qty: 1, price: 20 };
const cons = { extra: 0, tax_status: 'verified', parcels: [{ duty: 3, tax: 4, handling: 2, fees: 9 }] };

test('a real order of Kinan’s own product: covered, and the rows are the stored ones', async () => {
  const o = await buy(6, 3); const c = orders.buyerView(o).customs; const [p] = o.consolidation.parcels;
  assert.equal(c.cover, 'all'); assert.equal(c.estimated, false);
  assert.deepEqual([c.paid.duty, c.paid.handling, c.paid.tax, c.paid.import_fee], [p.duty, p.handling, p.tax, 0]);
  adds(c, o.total);
});

test('charged in euro: the rows are in euro too and add up', async () => {
  const o = { status: 'paid', lines: [{ ...own }], total: 50, subtotal: 50, shipping_fee: 0, consolidation: cons, charge: { currency: 'eur', rate: 0.9, total: 45 }, id: 'ord_12345678' };
  const v = orders.buyerView(o);
  assert.equal(v.currency, 'eur'); assert.equal(v.customs.paid.duty, 2.7); adds(v.customs, 45);
});

test('a bigger parcel’s extra charge is not counted twice', async () => {
  const o = await buy(90, 2);
  assert.ok(o.import_fee > 0 && o.consolidation.extra === o.import_fee);
  const c = orders.buyerView(o).customs;
  assert.equal(c.paid.import_fee, 0); adds(c, o.total);
});

test('“nothing to pay” only when every item is covered', () => {
  const s = (o) => summary({ status: 'paid', total: 100, ...o });
  const paidShop = { import_fee: 6, import_detail: { lines: 1 } };
  assert.equal(s({ lines: [own], consolidation: cons }).cover, 'all');
  assert.equal(s({ lines: [stock] }).cover, 'none', 'warehouse shipping has no import charges in it');
  assert.equal(s({ lines: [shop] }).cover, 'none');
  assert.equal(s({ lines: [shop], ...paidShop }).cover, 'all');
  const mixed = s({ lines: [own, stock], consolidation: cons });
  assert.equal(mixed.cover, 'part'); assert.deepEqual(mixed.lines.map((l) => l.covered), [true, false]);
  assert.equal(s({ lines: [shop, { ...shop, line_no: '4', listing_id: 's2' }], ...paidShop }).cover, 'unknown', 'one of two was charged: we do not know which');
  assert.equal(s({ lines: [own] }).cover, 'unknown', 'an older order without a record');
  assert.equal(s({ lines: [own] }).paid, null);
  assert.equal(s({ lines: [{ ...own, route_pricing: { price: 20 } }] }).cover, 'all', 'approved delivered price');
  assert.equal(s({ lines: [own], consolidation: { ...cons, tax_status: 'estimated' } }).estimated, true);
});

test('cancelled and refunded orders have none, and no cost or fee is given away', () => {
  for (const status of ['cancelled', 'refunded']) assert.equal(summary({ status, total: 9, lines: [own], consolidation: cons }), null);
  const c = summary({ status: 'paid', total: 100, lines: [own], consolidation: cons });
  assert.deepEqual(Object.keys(c).sort(), ['cover', 'estimated', 'lines', 'paid', 'payer']);
  assert.deepEqual(Object.keys(c.paid).sort(), ['duty', 'goods', 'handling', 'import_fee', 'tax']);
  assert.deepEqual(Object.keys(c.lines[0]).sort(), ['covered', 'line_no']);
});

test('the page has a route, and its texts exist in all six languages', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const js = read('public/assets/route-orders.js'); const core = read('public/assets/core.js');
  assert.match(js, /export \{[^}]*customsPage/); assert.ok(core.includes('\\/customs$/, customsPage]'));
  const ar = read('public/assets/i18n.js'); const seed = JSON.parse(read('src/services/uiSeed.json')).text;
  const page = js.slice(js.indexOf('const COVER = {'), js.indexOf('async function orderDetail('));
  const texts = [...page.matchAll(/(?:\bt\(|KinanLang\.t\(|pill\(|row\()'([^']+)'/g)].map((m) => m[1])
    .concat([...page.matchAll(/^ {2}\w+: \['([^']+)', '([^']+)'/gm)].flatMap((m) => [m[1], m[2]]))
    .concat(['What you pay', 'What you paid', 'Estimated for your country when you ordered. This is not a VAT invoice.', 'Worked out when you ordered. This is not a VAT invoice.']);
  assert.ok(texts.length > 25);
  for (const k of new Set(texts)) {
    assert.ok(ar.includes(`'${k}':`), `Arabic: ${k}`);
    if (!['Order', 'Qty', 'Total', 'Deliver to'].includes(k)) assert.equal(seed[k]?.length, 4, `fr/de/it/es: ${k}`);
  }
});

test('cart quote: one item that is not covered takes the promise away, on the website and in the app', async (t) => {
  const { server } = require('../src/server');
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const post = (p, items) => fetch(`http://127.0.0.1:${server.address().port}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, country_code: 'DE' }) }).then((r) => r.json());
  const seller = db.sellers.insert({ status: 'active', shop_name: 'S' });
  const base = { status: 'active', currency: 'usd', last_synced_at: Date.now(), images: [] };
  const warehouse = db.listings.insert({ ...base, seller_id: seller.id, source: 'manual', title: 'Sofa', weight_kg: 1, skus: [{ mp_sku_id: 'W1', props: 'One', price: 20, stock: 9 }] });
  const ownItem = { listing_id: product('Cap', 6).id, mp_sku_id: 'S1', qty: 1 }; const wh = { listing_id: warehouse.id, mp_sku_id: 'W1', qty: 1 };
  const shopItem = { listing_id: db.listings.insert({ ...db.listings.get(ownItem.listing_id), id: undefined, seller_id: seller.id, title: 'Shop cap' }).id, mp_sku_id: 'S1', qty: 1 };
  for (const [items, cover, not, promise, ddp] of [
    [[ownItem], 'all', [], true, true], [[wh], 'none', [0], undefined, false], [[ownItem, wh], 'part', [1], undefined, false], [[wh, ownItem], 'part', [0], undefined, false],
    [[shopItem], 'all', [], undefined, true], [[shopItem, wh], 'part', [1], undefined, false], [[ownItem, { listing_id: 'gone', mp_sku_id: 'x', qty: 1 }], 'unknown', [1], undefined, false]
  ]) {
    const q = await post('/api/shipping/quote', items); const name = `${cover}: ${items.map((x) => x.listing_id).join('+')}`;
    assert.equal(q.import_cover, cover, name); assert.deepEqual(q.import_not_covered, not, name); assert.equal(q.taxes_included, promise, name);
    const app = await post('/api/v1/checkout/estimate-shipping', items);
    assert.equal(app.taxes_included, promise === true, name); assert.equal(app.ddp, ddp, name); assert.equal(app.import_cover, cover, name);
  }
});

test('the cart and checkout read the promise from the cover, in all six languages', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  for (const f of ['route-cart', 'route-checkout']) assert.match(read(`public/assets/${f}.js`), /importNote\(q, items\)/);
  assert.match(read('public/assets/route-checkout.js'), /all && q\.taxes_included \? KinanLang\.t\('Import duty and taxes are included in the prices above/);
  const ar = read('public/assets/i18n.js'); const seed = JSON.parse(read('src/services/uiSeed.json')).text;
  for (const k of ['Import charges are included for some items only.', 'Customs may ask you to pay on delivery for:']) { assert.ok(ar.includes(`'${k}':`)); assert.equal(seed[k].length, 4); }
});
