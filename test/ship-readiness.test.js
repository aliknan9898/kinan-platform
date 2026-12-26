// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship go-live checklist and the DHL connection check: no network (fetch is replaced), fake keys only, and
   neither the check result, the log lines nor the checklist ever contain a key or the account number. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-ready-'));
for (const k of ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_TEST', 'DHL_LABELS', 'DHL_TRACKING_API_KEY', 'EASYPOST_API_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET']) delete process.env[k];

const readiness = require('../src/ship/readiness');
const dhlCheck = require('../src/ship/dhlCheck');
const realFetch = global.fetch;
test.after(() => { global.fetch = realFetch; });
const reply = (status, body) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const item = (r, id) => r.items.find((x) => x.id === id);

const SECRET = ['fakeDhlKey123', 'fakeDhlSecret456', '999888777', 'fakeTrackKey789'];

test('without DHL keys: not ready, DHL items say what is missing, no check is run', async () => {
  let calls = 0;
  global.fetch = async () => { calls++; return reply(500, {}); };
  const r = await readiness.check();
  assert.equal(r.ready, false);
  assert.deepEqual(item(r, 'dhl_rates'), { id: 'dhl_rates', state: 'todo', missing: ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT'] });
  assert.equal(item(r, 'dhl_booking').state, 'todo');
  assert.equal(item(r, 'dhl_tracking').state, 'todo');
  assert.equal(item(r, 'stripe').mode, 'demo');
  assert.equal(item(r, 'easypost').state, 'info', 'EasyPost is optional');
  assert.equal(calls, 0);
});

test('with DHL keys: the check quotes every sample route (UK and China) and accepts the tracking key on 404', async () => {
  process.env.DHL_API_KEY = SECRET[0]; process.env.DHL_API_SECRET = SECRET[1]; process.env.DHL_ACCOUNT = SECRET[2];
  process.env.DHL_TEST = '1'; process.env.DHL_TRACKING_API_KEY = SECRET[3];
  const origins = [];
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.pathname.endsWith('/rates')) {
      const b = JSON.parse(opts.body);
      origins.push(b.customerDetails.shipperDetails.countryCode);
      assert.deepEqual(b.valueAddedServices, [{ serviceCode: 'DD' }], 'every sample route is DDP');
      if (b.customerDetails.shipperDetails.countryCode === 'CN') return reply(400, { detail: 'Account not allowed for this origin' });
      return reply(200, { products: [{ productCode: 'P', productName: 'EXPRESS WORLDWIDE', totalPrice: [{ currencyType: 'BILLC', price: 40, priceCurrency: 'EUR' }], detailedPriceBreakdown: [{ currencyType: 'BILLC', breakdown: [{ name: 'DUTY TAX PAID', serviceCode: 'DD', price: 15 }] }], deliveryCapabilities: { totalTransitDays: 3 } }] });
    }
    assert.equal(u.hostname, 'api-eu.dhl.com');
    assert.equal(opts.headers['DHL-API-Key'], SECRET[3]);
    return reply(404, { title: 'No result found' });
  };
  const logged = [];
  const orig = console.log; console.log = (l) => logged.push(l);
  let r;
  try { r = await readiness.check(); } finally { console.log = orig; }
  assert.deepEqual(origins.sort(), ['CN', 'GB', 'GB', 'GB']);
  const rates = item(r, 'dhl_rates');
  assert.equal(rates.state, 'todo', 'one route failed');
  assert.equal(rates.env, 'test');
  assert.deepEqual(rates.routes.map((x) => x.ok), [true, true, true, false]);
  assert.match(rates.routes[3].error, /Account not allowed for this origin/);
  assert.equal(item(r, 'dhl_tracking').state, 'ok');
  assert.equal(item(r, 'dhl_booking').state, 'todo', 'booking stays off until DHL_LABELS=1');
  assert.ok(logged.some((l) => /^\[dhl-check\] Kinan Shop CN→GB: ERROR/.test(l)));
  const all = JSON.stringify(r) + JSON.stringify(dhlCheck.last()) + logged.join('\n');
  for (const s of SECRET) assert.ok(!all.includes(s), 'no key or account number is shown');
});

test('all routes priced + labels on: DHL items are done; a refused tracking key is reported', async () => {
  process.env.DHL_LABELS = '1';
  global.fetch = async (url) => new URL(url).pathname.endsWith('/rates')
    ? reply(200, { products: [{ productCode: 'P', productName: 'EXPRESS WORLDWIDE', totalPrice: [{ price: 40, priceCurrency: 'EUR' }], detailedPriceBreakdown: [{ currencyType: 'BILLC', breakdown: [{ name: 'DUTY TAX PAID', serviceCode: 'DD', price: 15 }] }], deliveryCapabilities: { totalTransitDays: 3 } }] })
    : reply(401, { detail: 'Invalid API key' });
  const orig = console.log; console.log = () => {};
  let r;
  try { r = await readiness.check(); } finally { console.log = orig; }
  assert.equal(item(r, 'dhl_rates').state, 'ok');
  assert.equal(item(r, 'dhl_booking').state, 'ok');
  assert.deepEqual([item(r, 'dhl_tracking').state, item(r, 'dhl_tracking').checked], ['todo', false]);
  assert.equal(r.ready, false, 'Stripe and email are still missing');
});

test('admin routes exist and are admin-only', () => {
  const src = require('./support/server-source').serverSource();
  assert.match(src, /r\('GET', '\/api\/admin\/ship\/readiness', ADMIN,/);
  assert.match(src, /r\('POST', '\/api\/admin\/ship\/readiness\/check', ADMIN,/);
  assert.match(src, /require\('\.\/ship\/dhlCheck'\)\.onStart\(\)/);
});
