// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* "Live prices only": no order on a guessed or old price. CJ is a local fake; demo payments; temporary database. */
Object.assign(process.env, { CHARM_PRICES: '0', EU_DUTY_EUR: '0', EU_IMPORT_HANDLING: '0' });
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'live-'));
Object.assign(process.env, { CJ_API_KEY: 'CJ123@api@abcdef123456', CJ_MIN_GAP_MS: '0', XMAS_AUTO: '0', AI_AUTO_REVIEW: 'off' });
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL', 'SFC_RATES_ENABLED', 'PAYMENTS_PAUSED', 'ANTHROPIC_API_KEY', 'GEMINI_API_KEY']) delete process.env[k];

let fee = 4; let freight = 'ok'; let product = 'ok'; let asked = 0;
const ok = (data) => ({ status: 200, json: async () => ({ code: 200, result: true, message: 'Success', data }) });
const bad = () => ({ status: 200, json: async () => ({ code: 1600500, result: false, message: 'System busy' }) });
global.fetch = async (url) => {
  const p = new URL(String(url)).pathname.replace('/api2.0/v1', '');
  if (p === '/authentication/getAccessToken') return ok({ openId: 1, accessToken: 't', accessTokenExpiryDate: new Date(Date.now() + 9e9).toISOString(), refreshToken: 'r', refreshTokenExpiryDate: new Date(Date.now() + 9e9).toISOString() });
  if (p === '/logistic/freightCalculate') { asked += 1; return freight === 'ok' ? ok([{ logisticName: 'CJPacket', logisticPrice: fee, logisticAging: '5-9' }]) : freight === 'none' ? ok([]) : bad(); }
  if (p === '/product/query') return product === 'ok' ? ok({ pid: 'P1', productNameEn: 'Lamp', productSku: 'S', bigImage: 'https://x.example/a.jpg', productWeight: 200, sellPrice: 5, variants: [{ vid: 'V1', variantSku: 'S1', variantKey: 'One', variantSellPrice: 5, inventories: [{ countryCode: 'CN', totalInventory: 50 }] }] }) : bad();
  throw new Error(`offline ${p}`);
};
const db = require('../src/db');
const orders = require('../src/services/orders');
const shipping = require('../src/services/shipping');
const live = require('../src/services/livePrices');
const E = require('../src/services/eligibility');
const { shippingQuote } = require('../src/services/shippingQuote');

const seller = db.sellers.insert({ shop_name: 'Atlas', status: 'active', kyc: { state: 'approved' } });
const buyer = db.users.insert({ email: 'b@x.test', role: 'buyer', name: 'B', status: 'active' });
const address = { name: 'C', phone: '+35699999999', country_code: 'GB', city: 'London', line1: '1 St', postal_code: 'E1 1AA' };
const lamp = db.listings.insert({ seller_id: seller.id, title: 'Lamp', status: 'active', source: 'cj', fulfillment: 'direct', cj_pid: 'P1', cj_from: 'CN', currency: 'usd', images: ['https://x.example/a.jpg'], skus: [{ mp_sku_id: '1', cj_vid: 'V1', price: 60, cost_sale: 5, stock: 10, props: 'One' }], last_synced_at: Date.now() });
const mug = db.listings.insert({ seller_id: seller.id, title: 'Mug', status: 'active', source: 'manual', fulfillment: 'warehouse', images: [], weight_kg: 0.5, skus: [{ mp_sku_id: '1', price: 10, stock: 9, props: '' }], last_synced_at: Date.now() });
const buy = (l) => orders.checkout(buyer, { items: [{ listing_id: l.id, mp_sku_id: '1', qty: 1 }], shipping_address: address });
const quote = (l) => shippingQuote({ items: [{ listing_id: l.id, mp_sku_id: '1', qty: 1 }], country_code: 'GB' });
const code = (c) => (e) => e.status === 409 && e.code === c;
const realNow = Date.now; let shift = 0; Date.now = () => realNow() + shift;
const later = (min) => { shift += min * 60e3; };

test('off by default: a supplier that does not answer still gives the fixed estimate', async () => {
  assert.equal(live.on(), false); assert.equal(live.warehouseOn(), false);
  freight = 'down'; assert.equal((await quote(lamp)).cj.estimated, true); freight = 'ok';
  assert.equal((await quote(mug)).fee, shipping.priceFor(0.5, 'GB').fee);
});

test('on: the price is asked again after 10 minutes and the order charges the new one', async () => {
  shipping.saveSettings({ live_only: true }); assert.equal(live.on(), true); assert.equal(live.warehouseOn(), false);
  assert.equal((await quote(lamp)).cj.fee, 4); const n = asked;
  await quote(lamp); assert.equal(asked, n, 'the cart does not ask twice in a row');
  fee = 6.5; later(11);
  const o = await buy(lamp);
  assert.equal(o.cj_shipping.fee, 6.5); assert.equal(o.cj_shipping.estimated, false); assert.ok(o.live_prices_at);
});

test('on: no answer about shipping, cost or stock means no order', async () => {
  const before = db.orders.all().length;
  later(11); freight = 'down';
  await assert.rejects(quote(lamp), code('LIVE_PRICE_UNAVAILABLE')); await assert.rejects(buy(lamp), code('LIVE_PRICE_UNAVAILABLE'));
  freight = 'none'; await assert.rejects(buy(lamp), code('NO_DELIVERY_METHOD'));
  freight = 'ok'; product = 'down'; later(11);
  await assert.rejects(buy(lamp), code('LIVE_PRICE_UNAVAILABLE'));
  product = 'ok'; assert.equal(db.orders.all().length, before);
  assert.ok((await buy(lamp)).id, 'works again as soon as the supplier answers');
});

test('AliExpress shipping is asked again before its all-inclusive price is accepted', async () => {
  const l = { id: 'lst_ae', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '9', title: 'Cable', skus: [{ mp_sku_id: '1', ae_sku_id: 's' }] }; db.listings.insert(l);
  let calls = 0; let answer = { options: [{ method: 'STD', fee: 2, min: 5, max: 9 }], origin: 'CN', currency: 'USD' };
  E._setVerifier('aliexpress', async () => { calls += 1; if (!answer) throw new Error('down'); return answer; });
  await live.refreshAliExpress(l, l.skus[0], 'GB'); await live.refreshAliExpress(l, l.skus[0], 'GB'); assert.equal(calls, 1);
  const L = require('../src/services/landed');
  assert.equal(L.aeShip(l, 'GB', l.skus[0]), 2, 'the live price is the one used');
  later(11); answer = { ...answer, origin: null, options: [{ method: 'STD', fee: 3.4, min: 5, max: 9 }] }; await live.refreshAliExpress(l, l.skus[0], 'GB');
  assert.equal(L.aeShip(l, 'GB', l.skus[0]), 3.4, 'also when the answer does not name the warehouse');
  later(11); answer = { ...answer, origin: 'ES' }; await assert.rejects(live.refreshAliExpress(l, l.skus[0], 'GB'), code('LIVE_PRICE_UNAVAILABLE'), 'an answer for another warehouse is not a price');
  later(11); answer = null; await assert.rejects(live.refreshAliExpress(l, l.skus[0], 'GB'), code('LIVE_PRICE_UNAVAILABLE'));
});

test('a failed check is repeated at the next order, not held against the product for 10 minutes', async () => {
  db.listings.update(lamp.id, { last_synced_at: Date.now(), sync_error: 'System busy' });
  assert.ok((await buy(lamp)).id); assert.equal(db.listings.get(lamp.id).sync_error, null);
});

test('warehouse switch: zone and country prices are refused, supplier items are not touched', async () => {
  assert.ok((await buy(mug)).id, 'the supplier switch alone leaves the warehouse as it is');
  shipping.saveSettings({ live_warehouse: true }); assert.equal(live.on(), true, 'the other switch is kept');
  await assert.rejects(quote(mug), code('ADDRESS_NEEDED'), 'no postcode yet: said plainly, no alarm'); await assert.rejects(buy(mug), code('LIVE_PRICE_UNAVAILABLE'));
  assert.equal(live.assertWarehouse({ fee: 9, carrier: 'SFC' }).fee, 9); assert.ok((await buy(lamp)).id);
});
