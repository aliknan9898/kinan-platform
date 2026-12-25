'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { inventory, probe } = require('../src/services/shipping/carriers/sfcCheck');
const env = { SFC_APP_KEY: 'example', SFC_API_TOKEN: 'private-test', SFC_CUSTOMER_CODE: 'abc',
  SFC_RATE_SERVICE: 'TEST', SFC_RATES_ENABLED: 'true', SFC_HANDLING_CNY: '0,0,0' };
const response = data => ({ ok: true, json: async () => data });
test('missing configuration and unsupported service never trigger rate requests', async () => {
  let calls = 0;
  const send = async () => { calls++; return response([{ method_code: 'OTHER' }]); };
  assert.equal((await probe({}, send)).missing.length, 4);
  assert.equal((await probe(env, send)).status, 'Configured service missing');
  assert.equal(calls, 1);
});
test('read-only diagnostics use fixed parcels and redact errors and prices', async () => {
  const calls = [];
  const report = await probe(env, async (_, { body }) => {
    const name = body.get('apiName');
    calls.push(name);
    if (name === 'getShipTypes') return response([{ method_code: 'TEST' }]);
    const info = JSON.parse(body.get('parameter')).ratesRequestInfo;
    if (info.country === 'LY') return response({ rates: [] });
    if (info.country === 'GB') throw Error(env.SFC_API_TOKEN);
    return response({ rates: [{ currency: 'CNY', totalfee: '123.45', shiptypecode: 'TEST' }] });
  });
  assert.deepEqual(calls, ['getShipTypes', ...Array(12).fill('getRates')]);
  assert.equal(report.routes.filter(r => r.status === 'Live rate received').length, 8);
  assert.equal(report.routes.filter(r => r.status === 'No verified rate').length, 2);
  assert.doesNotMatch(JSON.stringify(report), /private-test|123\.45/);
});
test('seller measurements are validated, persisted and counted only for warehouse variants', () => {
  process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-check-'));
  delete process.env.DATABASE_URL;
  const catalog = require('../src/services/catalog/catalog');
  const seller = { id: 'demo', status: 'active' };
  const b = { title: 'Sample', images: ['https://example.com/image.jpg'], variants: [{ price: 20 }],
    length_cm: '20', height_cm: '5', width_cm: '10', weight_kg: '0.5' };
  for (const width_cm of ['', -1, 'bad', Infinity]) assert.throws(() => catalog.publishManual(seller, { ...b, width_cm }));
  const listing = catalog.publishManual(seller, b);
  assert.equal(listing.width_cm, 10);
  assert.deepEqual(inventory([listing, { ...listing, fulfillment: 'direct' }, { ...listing, weight_kg: null }]),
    { warehouse: 2, variants: 2, measured: 1 });
});
