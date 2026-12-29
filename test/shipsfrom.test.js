'use strict';
/* AliExpress "Ships From": hidden from customers; Kinan picks the warehouse for each address. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-'));
const db = require('../src/db');
const SF = require('../src/services/shipsFrom');
const L = require('../src/services/landed');

const mk = () => db.listings.insert({ seller_id: require('../src/services/buyforme').systemSeller().id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '9', title: 'Lamp', currency: 'usd',
  images: ['https://x/1.jpg'], sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' },
  skus: [
    { mp_sku_id: 'R-CN', props: 'Red / China', opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: 'China' }], price: 9, cost_sale: 3, stock: 50, ae_sku_attr: 'a1' },
    { mp_sku_id: 'R-ES', props: 'Red / Spain', opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: 'Spain' }], price: 9, cost_sale: 4, stock: 10, ae_sku_attr: 'a2' },
    { mp_sku_id: 'B-CN', props: 'Blue / China', opts: [{ name: 'Color', value: 'Blue' }, { name: 'Ships From', value: 'China' }], price: 9, cost_sale: 3, stock: 50, ae_sku_attr: 'a3' }
  ] });

test('the shop shows one option per colour, without the warehouse', () => {
  const l = mk();
  const vis = SF.visibleSkus(l);
  assert.deepStrictEqual(vis.map((s) => s.props).sort(), ['Blue', 'Red']);
  assert.strictEqual(vis.find((s) => s.props === 'Red').stock, 60);
  const v = require('../src/services/catalog').buyerListing(l.id);
  assert.strictEqual(v.skus.length, 2);
  assert.ok(!(v.option_groups || []).some((g) => /ship/i.test(g.name)));
});

test('Kinan picks the warehouse: EU address → Spain, UK → cheapest (China)', () => {
  const l = mk(); const red = l.skus[0];
  assert.strictEqual(SF.pick(l, red, 'MT').mp_sku_id, 'R-ES');
  assert.strictEqual(SF.pick(l, red, 'DE').mp_sku_id, 'R-ES');
  assert.strictEqual(SF.pick(l, red, 'GB').mp_sku_id, 'R-CN');
  assert.strictEqual(SF.pick(l, l.skus[2], 'MT').mp_sku_id, 'B-CN'); // blue only in China
  // Kinan's own product: duty and tax are in the price — no EU import duty when it leaves from Spain, duty from China
  assert.strictEqual(L.importCharges([{ listing_id: l.id, mp_sku_id: 'B-CN', qty: 1 }], 'MT').fee, 0, 'nothing added at checkout');
  assert.strictEqual(L.consolidate([{ listing: l, sku: l.skus[1], qty: 1 }], 'MT').parcels[0].mode, 'free');
  assert.strictEqual(L.consolidate([{ listing: l, sku: l.skus[2], qty: 1 }], 'MT').parcels[0].mode, 'flat');
});

test('every warehouse copy of an option has the same price (the dearer one), so the margin holds', () => {
  const l = mk();
  L.repriceKinan({ ids: [l.id] });
  const s = db.listings.get(l.id).skus;
  assert.strictEqual(s[0].price, s[1].price);
  assert.ok(s[1].price >= L.minPrice(l, s[1]));
});

test('a local warehouse that is much dearer for the customer is not used; a slightly dearer one is', () => {
  const withLocal = (from, cost, over = {}) => { const l = mk(); return db.listings.update(l.id, { ...over, skus: [
    { ...l.skus[0], cost_sale: 20 }, { ...l.skus[1], mp_sku_id: 'R-NEAR', opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: from }], cost_sale: cost }] }); };
  const chosen = (l, cc) => SF.pick(l, l.skus[0], cc).mp_sku_id;
  // from China the EU adds €3 duty and a €2 fee: a local copy that costs a little more is still the better price
  assert.strictEqual(chosen(withLocal('Spain', 24), 'MT'), 'R-NEAR');
  assert.strictEqual(chosen(withLocal('Spain', 60), 'MT'), 'R-CN');
  assert.strictEqual(chosen(withLocal('United Kingdom', 22), 'GB'), 'R-NEAR');
  assert.strictEqual(chosen(withLocal('United Kingdom', 40), 'GB'), 'R-CN');
  const dear = withLocal('Spain', 60);
  assert.ok(L.priceFor(dear, SF.pick(dear, dear.skus[0], 'MT'), 'MT') < L.priceFor(dear, dear.skus[1], 'MT') * 0.7);
  // China sold out: the local copy, whatever it costs · a seller's own product: as before
  assert.strictEqual(SF.pick({ ...dear, skus: [{ ...dear.skus[0], stock: 0 }, dear.skus[1]] }, dear.skus[0], 'MT').mp_sku_id, 'R-NEAR');
  assert.strictEqual(chosen(withLocal('Spain', 60, { seller_id: 'sel_other' }), 'MT'), 'R-NEAR');
});
