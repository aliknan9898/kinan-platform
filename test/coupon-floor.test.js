'use strict';
/* Discount codes never sell supplier-shipped products under their cost; other products keep the full discount. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-')); delete process.env.STRIPE_SECRET_KEY;
const db = require('../src/db');
const L = require('../src/services/landed');
const G = require('../src/services/growth');
const F = require('../src/services/couponFloor');
const { shippingQuote } = require('../src/services/shippingQuote');
const kinan = require('../src/services/buyforme').systemSeller().id;
const buyer = { id: 'floor-buyer' };
const addr = { name: 'B', phone: '+35699999999', country_code: 'GB', city: 'London', line1: 'St 1', postal_code: 'SW1A 1AA' };
let n = 0;
const add = (over = {}) => { n++; return db.listings.insert({ seller_id: kinan, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(n), title: `P${n}`, currency: 'usd', last_synced_at: Date.now(),
  images: ['https://x/1.jpg'], sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, skus: [{ mp_sku_id: `S${n}`, price: 30, stock: 50, cost_sale: 20 }], ...over }); };
const line = (l, cc, qty = 1) => F.linesOf([{ listing_id: l.id, mp_sku_id: l.skus[0].mp_sku_id, qty }], cc, 'USD')[0];
const sum = (lines) => Math.round(lines.reduce((a, x) => a + x.price * x.qty, 0) * 100) / 100;
G.saveCoupon({ code: 'HALF', kind: 'percent', value: 50 }); G.saveCoupon({ code: 'TINY', kind: 'fixed', value: 0.05 });

test('one AliExpress product: a 50% code stops at the break-even of the country', () => {
  for (const cc of ['GB', 'MT', 'US', 'SA']) {
    const l = add(); const x = line(l, cc); const r = G.couponFor('HALF', buyer, x.price, { lines: [x], country: cc });
    const left = x.price - r.discount; const floor = L.breakEven(l, l.skus[0], cc);
    assert.ok(r.discount > 0 && r.limited, cc);
    assert.ok(left >= floor - 1e-6 && left < floor + 0.02, `${cc}: ${left} against a cost of ${floor}`);
  }
});

test('several pieces and products: the cart after its consolidation saving still covers its parcels', () => {
  const a = add(); const b = add(); const lines = [line(a, 'MT', 3), line(b, 'MT', 1)];
  const r = G.couponFor('HALF', buyer, sum(lines), { lines, country: 'MT' });
  const paid = sum(lines) + L.consolidate(lines, 'MT').adjustment - r.discount;
  const units = (x) => [{ cost: L.unitCost(x.listing, x.sku, 'MT'), qty: x.qty, line: x.listing.id }];
  const floor = L.parcelPrice(units(lines[0]), 'MT', 0).price + L.parcelPrice(units(lines[1]), 'MT', 0, { fixed: false }).price;
  assert.ok(paid >= floor - 0.011 && paid < floor + 0.03, `${paid} against ${floor}`);
});

test('a mixed cart: the other products keep their full share of the discount', () => {
  const x = line(add(), 'GB'); const own = add({ source: 'manual', fulfillment: 'warehouse' });
  const lines = [x, { listing: own, sku: own.skus[0], price: 40, qty: 1 }];
  const r = G.couponFor('HALF', buyer, x.price + 40, { lines, country: 'GB' });
  assert.ok(Math.abs(r.discount - (20 + F.supplierRoom([x], 'GB').room)) < 0.02);
  const only = G.couponFor('HALF', buyer, 40, { lines: [lines[1]], country: 'GB' });
  assert.deepStrictEqual([only.discount, only.limited], [20, undefined]);
});

test('CJ and Banggood: the same floor, for one item and for several from one warehouse', () => {
  for (const over of [{ source: 'cj', cj_from: 'CN' }, { source: 'cj', cj_from: 'DE' }, { source: 'banggood', bg_warehouse: 'CN' }]) {
    const a = add(over); const b = add(over);
    for (const cc of ['GB', 'MT']) {
      const x = line(a, cc); const r = G.couponFor('HALF', buyer, x.price, { lines: [x], country: cc });
      const left = x.price - r.discount; const floor = L.breakEven(a, a.skus[0], cc);
      assert.ok(r.limited && left >= floor - 1e-6 && left < floor + 0.02, `${over.source} ${cc}: ${left} against ${floor}`);
      const lines = [line(a, cc, 2), line(b, cc)]; const many = G.couponFor('HALF', buyer, sum(lines), { lines, country: cc });
      const paid = sum(lines) + L.consolidate(lines, cc).adjustment - many.discount;
      const cost = L.parcelPrice(lines.map((y) => ({ cost: L.unitCost(y.listing, y.sku, cc), qty: y.qty, line: y.listing.id })), cc, 0, { origin: L.originOf(a, a.skus[0]) }).price;
      assert.ok(paid >= cost - 0.02, `${over.source} ${cc}: ${paid} against ${cost}`);
    }
  }
  // with a high margin there is room: the code gives all it promises
  process.env.KINAN_NET_MARGIN_PCT = '70';
  try { const l = add({ source: 'cj', cj_from: 'CN' }); const x = line(l, 'US'); const r = G.couponFor('HALF', buyer, x.price, { lines: [x], country: 'US' }); assert.ok(r.discount > 0); } finally { delete process.env.KINAN_NET_MARGIN_PCT; }
});

test('small codes are untouched, points keep their value, and a code that can give nothing is refused, not used up', () => {
  const x = line(add(), 'GB'); const cart = { lines: [x], country: 'GB' };
  assert.strictEqual(G.couponFor('TINY', buyer, x.price, cart).discount, 0.05);
  db.coupons.insert({ code: 'PTS-ABC', kind: 'fixed', value: 15, min_subtotal: 0, active: true, owner_id: buyer.id, points: 1500, max_uses: 1, uses: 0, used_by: [] });
  assert.strictEqual(G.couponFor('PTS-ABC', buyer, x.price, cart).discount, 15);
  const atCost = { ...x, price: L.breakEven(x.listing, x.sku, 'GB') - 0.01 };
  assert.throws(() => G.couponFor('HALF', buyer, atCost.price, { lines: [atCost], country: 'GB' }), /already at their lowest price/);
});

test('a seller\'s copy of a Kinan product: only Kinan\'s own share can be given away', () => {
  const s = db.sellers.insert({ shop_name: 'S', status: 'active' }); const l = add({ seller_id: s.id, from_kinan: 'lst_x', skus: [{ mp_sku_id: 'C', price: 60, stock: 5, cost_sale: 20 }] });
  const share = require('../src/services/kinanCatalog').lineCost(l, l.skus[0]) - L.breakEven(l, l.skus[0], 'GB');
  const r = G.couponFor('HALF', buyer, 60, { lines: [{ listing: l, sku: l.skus[0], price: 60, qty: 1 }], country: 'GB' });
  assert.ok(r.discount > 0 && r.discount <= share + 1e-6);
});

test('checkout gives exactly the discount the checkout page showed', async () => {
  const l = add(); const items = [{ listing_id: l.id, mp_sku_id: l.skus[0].mp_sku_id, qty: 2 }];
  const lines = F.linesOf(items, 'GB', 'USD'); const shown = G.couponFor('HALF', buyer, sum(lines), { lines, country: 'GB' });
  const q = await shippingQuote({ items, country_code: 'GB', postal_code: addr.postal_code });
  const expected = Math.round((sum(lines) + q.fee - (q.consolidation_saving || 0) - shown.discount) * 100) / 100;
  const o = await require('../src/services/orders').checkout(buyer, { items, shipping_address: addr, coupon: 'HALF', currency: 'USD', expected_total: expected });
  assert.strictEqual(o.coupon_discount, shown.discount); assert.strictEqual(o.total, expected);
  assert.ok(shown.discount < sum(lines) * 0.2, 'far from half');
});
