'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { liveQuote } = require('../src/services/shipping/carriers/sfcRates');
const fallback = { country_code: 'GB', mode: 'weight', fee: 10 };
const items = [{ listing_id: 'p', mp_sku_id: 'a', qty: 2 }];
const address = { postal_code: 'SW1A 1AA' };
const env = { SFC_APP_KEY: 'demo+', SFC_API_TOKEN: 'demo&', SFC_CUSTOMER_CODE: 'demo',
  SFC_RATE_SERVICE: 'TEST', SFC_RATES_ENABLED: 'true', SFC_HANDLING_CNY: '0,0,0' };
const lookup = () => ({ status: 'active', skus: [{ mp_sku_id: 'a', weight_kg: 0.25, length_cm: 8, width_cm: 4, height_cm: 3 }] });
const rate = { currency: 'RMB', totalfee: '70.00', shiptypecode: 'TEST', deliverytime: '5-7' };
const response = r => ({ ok: true, json: async () => ({ rates: [r] }) });
const quote = (opts, addr = address) => liveQuote(items, addr, fallback, { env, lookup, cnyRate: 5, ...opts });
test('SFC uses only server dimensions and form-encoded credentials', async () => {
  let request;
  const result = await quote({ send: async (url, opts) => { request = { url, ...opts }; return response(rate); } });
  assert.equal(request.url, 'https://www.sfcservice.com/ishipsvc/http-api');
  assert.equal(request.body.get('apiName'), 'getRates');
  const data = JSON.parse(request.body.get('parameter'));
  assert.equal(data.HeaderRequest.token, 'demo&');
  assert.equal(data.ratesRequestInfo.height, '6');
  assert.equal(data.ratesRequestInfo.weight, '0.5');
  assert.equal(data.ratesRequestInfo.zip_code, address.postal_code);
  assert.equal(result.fee, 14);
  assert.equal(result.carrier, 'SFC');
  assert.equal(result.days, '5-7');
});
test('disabled, missing postcode and direct orders skip network', async () => {
  let calls = 0;
  const send = async () => { calls++; };
  assert.equal(await quote({ send, env: {} }), fallback);
  assert.equal(await quote({ send }, {}), fallback);
  assert.equal(await quote({ send, lookup: () => ({ status: 'active', fulfillment: 'direct' }) }), fallback);
  assert.equal(calls, 0);
});
test('bad currency, service, price or timeout preserve existing fee', async () => {
  for (const change of [{ currency: 'USD' }, { shiptypecode: 'OTHER' }, { totalfee: '0' }]) {
    assert.equal(await quote({ send: async () => response({ ...rate, ...change }) }), fallback);
  }
  assert.equal(await quote({ send: async () => { throw Error('timeout'); } }), fallback);
});

test('warehouse quote and order agree without a second zone settlement', async t => {
  const fs = require('node:fs');
  process.env.DATA_DIR = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-'));
  delete process.env.DATABASE_URL;
  delete process.env.STRIPE_SECRET_KEY;
  Object.assign(process.env, env, { CNY_PER_SALE_UNIT: '5', CHARM_PRICES: '0' });
  const db = require('../src/db');
  const shipping = require('../src/services/shipping/shipping');
  const seller = require('../src/services/orders/buyforme').systemSeller();
  const listing = db.listings.insert({ ...lookup(), source: 'manual', title: 'Test', seller_id: seller.id,
    fulfillment: 'warehouse', currency: 'usd', last_synced_at: Date.now(),
    skus: [{ ...lookup().skus[0], price: 20, stock: 5, props: 'Demo' }] });
  const lines = [{ ...items[0], listing_id: listing.id }];
  const addr = { ...address, name: 'Test Buyer', phone: '+442071234567', line1: 'Test Road', city: 'London', country_code: 'GB' };
  const mock = t.mock.method(global, 'fetch', async () => response(rate));
  const q = await shipping.checkoutQuote(lines, addr);
  assert.equal(q.fee, 14);
  const order = await require('../src/services/orders/orders').checkout({ id: 'demo' },
    { items: lines, shipping_address: addr, currency: 'USD' });
  assert.equal(order.shipping_carrier, 'SFC');
  assert.equal(order.shipping_fee, q.fee);
  assert.equal(shipping.settleAfterWeighing(order, 2000), null);
  assert.equal(mock.mock.callCount(), 2);
});

test('warehouse counters distinguish verified rates from zone estimates', async () => {
  const { usage } = require('../src/services/shipping/carriers/sfcRates');
  const before = usage();
  await quote({ send: async () => response(rate) });
  await quote({ env: {} });
  assert.deepEqual(usage(), { live: before.live + 1, fallback: before.fallback + 1 });
});
