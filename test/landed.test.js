'use strict';
/* Landed-cost pricing: 10% net on AliExpress (5% on other suppliers) after supplier price, AliExpress shipping, import duty and tax of the destination, and card
   fees; consolidation of a cart into the parcels it ships in; sellers' products keep the EU import charge at checkout. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ld-'));
const db = require('../src/db');
const L = require('../src/services/landed');

const kinan = () => require('../src/services/buyforme').systemSeller();
const ae = (over = {}) => db.listings.insert({ seller_id: kinan().id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '1', title: 'Cap', currency: 'usd',
  sourcing: { gb_fee: 1.99, eu_fee: 1.99, from: 'CN' }, skus: [{ mp_sku_id: 'A', price: 4.57, stock: 9, cost_sale: 6.78 }], ...over });

test('without a destination: AliExpress keeps 10% net after supplier price, shipping and card fees (no import taxes)', () => {
  const l = ae(); const s = l.skus[0];
  // (6.78 + 1.99 + 0.35) / (1 - 0.10 - 0.04) = 10.60 → 10.99
  assert.strictEqual(L.minPrice(l, s), 10.6);
  assert.strictEqual(L.priceFor(l, s), 10.99);
  const net = L.minPrice(l, s) * 0.96 - 0.35 - (6.78 + 1.99);
  assert.ok(Math.abs(net / L.minPrice(l, s) - 0.10) < 0.002, `net ${net}`);
});

// What Kinan keeps from a price P to `cc` after supplier, shipping, card fees, tax and duty, as a share of P
function keptShare(l, s, cc, P) {
  const T = require('../src/services/taxes').profile(cc);
  const tax = P * T.vat / (100 + T.vat);
  const r = L.parcelPrice([{ cost: L.unitCost(l, s, cc), qty: 1, line: l.id }], cc, L.marginOf(l), { origin: L.originOf(l, s) });
  const duty = r.mode === 'ad_valorem' ? (P / (1 + T.vat / 100)) * T.duty / 100 : r.duty;
  return (P * 0.96 - 0.35 - L.unitCost(l, s, cc) - tax - duty - (r.fees - 0.35)) / P;
}

test('all-inclusive price per country keeps exactly 10% net on AliExpress after duty, tax and fees', () => {
  const l = ae(); const s = l.skus[0];
  for (const cc of ['GB', 'DE', 'MT', 'FR', 'US', 'SA', 'AE', 'AU', 'CA', 'TR', 'EG', 'LY', 'NO', 'CH']) {
    const P = L.minPrice(l, s, cc);
    assert.ok(Math.abs(keptShare(l, s, cc, P) - 0.10) < 0.003, `${cc}: kept ${keptShare(l, s, cc, P)} of ${P}`);
    assert.ok(L.priceFor(l, s, cc) >= P && String(L.priceFor(l, s, cc)).endsWith('.99'));
  }
  // UK: 20% VAT, no duty under £135 · Germany: 19% VAT + €3 duty per line + €2 handling fee · US: 30% duty, no VAT
  assert.strictEqual(L.parcelPrice([{ cost: 8.77, qty: 1, line: 'x' }], 'GB').mode, 'free');
  assert.strictEqual(L.parcelPrice([{ cost: 8.77, qty: 1, line: 'x' }], 'DE').mode, 'flat');
  assert.strictEqual(L.parcelPrice([{ cost: 8.77, qty: 1, line: 'x' }], 'US').mode, 'ad_valorem');
  assert.ok(L.minPrice(l, s, 'DE') > L.minPrice(l, s, 'GB'));
  // over the EU €150 threshold the €3 flat duty gives way to the normal ad valorem duty
  assert.strictEqual(L.parcelPrice([{ cost: 150, qty: 1, line: 'x' }], 'DE').mode, 'ad_valorem');
});

test('the 10% margin is for AliExpress only: CJ, Banggood and sellers\' own products keep the general 5%', () => {
  const cj = ae({ title: 'CJ', source: 'cj', cj_from: 'CN' }); const bg = ae({ title: 'BG', source: 'banggood' });
  const seller = db.sellers.insert({ shop_name: 'M', status: 'active' });
  const theirs = ae({ title: 'Theirs', seller_id: seller.id }); const copy = ae({ title: 'Copy', seller_id: seller.id, from_kinan: 'lst_x' });
  assert.deepStrictEqual([ae(), copy, cj, bg, theirs].map(L.marginOf), [0.1, 0.1, 0.05, 0.05, 0.05]);
  for (const l of [cj, bg]) assert.ok(Math.abs(keptShare(l, l.skus[0], 'GB', L.minPrice(l, l.skus[0], 'GB')) - 0.05) < 0.003);
  // a cart with both suppliers: each parcel keeps its own margin
  const a = ae(); const units = (l) => [{ cost: L.unitCost(l, l.skus[0], 'DE'), qty: 1, line: l.id }];
  const r = L.consolidate([a, cj].map((listing) => ({ listing, sku: listing.skus[0], qty: 1 })), 'DE');
  const needed = L.parcelPrice(units(a), 'DE', 0.10).price + L.parcelPrice(units(cj), 'DE', 0.05, { fixed: false }).price;
  assert.ok(Math.abs(L.minPrice(a, a.skus[0], 'DE') + L.minPrice(cj, cj.skus[0], 'DE') + r.adjustment - needed) < 0.03);
  process.env.AE_NET_MARGIN_PCT = '12';
  try { assert.strictEqual(L.marginOf(a), 0.12); assert.strictEqual(L.marginOf(cj), 0.05); } finally { delete process.env.AE_NET_MARGIN_PCT; }
});

test('shipped from inside the customs area: tax only, no duty or customs fees', () => {
  const eu = ae({ title: 'From ES', source: 'cj', cj_from: 'ES', skus: [{ mp_sku_id: 'E', price: 9, stock: 9, cost_sale: 8.77 }] });
  const cn = ae({ title: 'From CN', skus: [{ mp_sku_id: 'C', price: 9, stock: 9, cost_sale: 6.78 }] });
  // same cost to Kinan (CN item: 6.78 + 1.99 shipping), but no €3 duty or €2 fee from Spain
  assert.ok(L.minPrice(eu, eu.skus[0], 'DE') < L.minPrice(cn, cn.skus[0], 'DE'));
});

test('consolidation: one parcel per supplier warehouse, EU duty once per item line, fees and card fixed fee once', () => {
  const a = ae({ title: 'Cap A' }); const cj1 = ae({ title: 'CJ 1', source: 'cj', cj_from: 'CN', skus: [{ mp_sku_id: 'J', price: 9, stock: 9, cost_sale: 5 }] });
  const cj2 = ae({ title: 'CJ 2', source: 'cj', cj_from: 'CN', skus: [{ mp_sku_id: 'K', price: 9, stock: 9, cost_sale: 4 }] });
  const one = L.consolidate([{ listing: a, sku: a.skus[0], qty: 1 }], 'DE');
  assert.strictEqual(one.adjustment, 0, 'one unit: exactly the product page price');
  const three = L.consolidate([{ listing: a, sku: a.skus[0], qty: 3 }], 'DE');
  assert.ok(three.adjustment < -10, 'three of the same item: €3 duty and €2 fee once, card fixed fee once');
  assert.strictEqual(three.parcels.length, 1);
  const mixed = L.consolidate([{ listing: a, sku: a.skus[0], qty: 1 }, { listing: cj1, sku: cj1.skus[0], qty: 1 }, { listing: cj2, sku: cj2.skus[0], qty: 1 }], 'DE');
  assert.strictEqual(mixed.parcels.length, 2, 'the two CJ items travel together, the AliExpress item apart');
  assert.ok(mixed.adjustment < 0);
  // crossing a value threshold costs more than the one-unit prices assumed: the difference is charged, never lost
  const big = ae({ title: 'Lamp', skus: [{ mp_sku_id: 'B', price: 99, stock: 9, cost_sale: 90 }] });
  const over = L.consolidate([{ listing: big, sku: big.skus[0], qty: 2 }], 'DE');
  assert.strictEqual(over.parcels[0].mode, 'ad_valorem');
  const unit = L.minPrice(big, big.skus[0], 'DE');
  const needed = L.parcelPrice([{ cost: L.unitCost(big, big.skus[0], 'DE'), qty: 2, line: big.id }], 'DE', 0.10).price;
  assert.ok(Math.abs(unit * 2 + over.adjustment - needed) < 0.02);
});

test('sellers\' own products: EU import charges at checkout as before; Kinan\'s own products: none (in the price)', () => {
  const seller = db.sellers.insert({ shop_name: 'S2', status: 'active' });
  const s1 = ae({ seller_id: seller.id, title: 'Seller cap' }); const s2 = ae({ seller_id: seller.id, title: 'Seller gloves' });
  const own = ae({ title: 'Kinan cap' });
  const items = [s1, s2, own].map((l) => ({ listing_id: l.id, qty: 1 }));
  const mt = L.importCharges(items, 'MT');
  assert.strictEqual(mt.lines, 2);
  assert.ok(mt.fee > 2 * 3 * 1.18 + 2.55);
  assert.strictEqual(L.importCharges([{ listing_id: own.id, qty: 1 }], 'MT').fee, 0);
  assert.strictEqual(L.importCharges(items, 'GB').fee, 0);
});

test('repricing Kinan products and the checkout guard', () => {
  const l = ae({ title: 'Underpriced' });
  const r = L.repriceKinan({ ids: [l.id] });
  assert.strictEqual(r.changed, 1);
  assert.strictEqual(db.listings.get(l.id).skus[0].price, 10.99);
  // a seller's own underpriced supplier product is refused at checkout
  const seller = db.sellers.insert({ shop_name: 'S', status: 'active' });
  const sl = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', title: 'Seller cap', sourcing: { gb_fee: 2 }, skus: [{ mp_sku_id: 'X', price: 5, stock: 3, cost_sale: 6 }] });
  const g = L.guard([{ direct: true, listing_id: sl.id, mp_sku_id: 'X', price: 5, qty: 1 }], 'MT');
  assert.strictEqual(g.length, 1); assert.strictEqual(g[0].own, false);
  assert.strictEqual(L.guard([{ direct: true, listing_id: sl.id, mp_sku_id: 'X', price: 20, qty: 1 }], 'MT').length, 0);
});

test('Kinan\'s own product at checkout: the guard uses the all-inclusive break-even of the country', () => {
  const l = ae({ title: 'Guarded' });
  const s = l.skus[0];
  const be = L.breakEven(l, s, 'DE');
  assert.ok(be > 10.99, 'the pre-tax price does not cover German VAT and duty');
  assert.strictEqual(L.guard([{ direct: true, listing_id: l.id, mp_sku_id: 'A', price: 10.99, qty: 1 }], 'DE').length, 1);
  assert.strictEqual(L.guard([{ direct: true, listing_id: l.id, mp_sku_id: 'A', price: L.priceFor(l, s, 'DE'), qty: 1 }], 'DE').length, 0);
});

test('admin override of a country profile', () => {
  const T = require('../src/services/taxes');
  assert.strictEqual(T.profile('EG').status, 'estimated');
  const p = T.setOverride('EG', { duty: 10 }, { id: 'usr_admin' });
  assert.strictEqual(p.duty, 10); assert.strictEqual(p.status, 'override');
  assert.throws(() => T.setOverride('EG', { duty: -1 }), /Invalid duty/);
  assert.throws(() => T.setOverride('ZZ', { duty: 1 }), /Unknown country/);
  T.setOverride('EG', { remove: true });
  assert.strictEqual(T.profile('EG').duty, 20);
  assert.strictEqual(T.table().length, require('../src/countries').MARKETS.length);
});
