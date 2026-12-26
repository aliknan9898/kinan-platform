// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* EasyPost for Kinan Ship: offers without delivery days are kept with the carrier's typical range, EasyPost's own error
   text and per-carrier notes are reported, and the connection check never shows the key. No network; fake keys. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ep-check-'));
const KEY = 'EZTKfake0000000000000000000000';
process.env.EASYPOST_API_KEY = KEY;

const ep = require('../src/ship/easypostProvider');
const check = require('../src/ship/easypostCheck');
const realFetch = global.fetch;
test.after(() => { global.fetch = realFetch; });
const reply = (status, body) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

const ORDER = {
  rates: [
    { carrier: 'DHLExpress', service: 'ExpressWorldwideNonDoc', rate: '41.20', currency: 'USD', delivery_days: null, incoterm: 'DDP' },
    { carrier: 'FedEx', service: 'INTERNATIONAL_PRIORITY', rate: '45.00', currency: 'EUR', delivery_days: 3, incoterm: 'DDP' },
    { carrier: 'USPS', service: 'PriorityMailInternational', rate: '30.00', currency: 'EUR', delivery_days: 8 },
    { carrier: 'SomethingNew', service: 'X', rate: '10.00', currency: 'EUR', delivery_days: null }
  ],
  messages: [{ carrier: 'UPSDAP', type: 'rate_error', message: 'Origin country not supported\n for this account' }]
};

test('offers without delivery days keep the typical range; unknown carriers without days are dropped', async () => {
  global.fetch = async (url, opts) => {
    assert.equal(new URL(url).pathname, '/v2/orders');
    assert.equal(JSON.parse(opts.body).order.shipments[0].options.incoterm, 'DDP');
    return reply(200, ORDER);
  };
  const offers = await ep.quote(check.ROUTES[0][1]);
  const dhl = offers.find((o) => o.carrier === 'DHL Express');
  assert.deepEqual([dhl.days_min, dhl.days_max, dhl.days_typical, dhl.ddp, dhl.pickup], [2, 5, true, true, true]);
  const fedex = offers.find((o) => o.carrier === 'FedEx');
  assert.deepEqual([fedex.days_min, fedex.days_max, fedex.days_typical], [3, 3, false]);
  assert.ok(!offers.some((o) => o.carrier === 'SomethingNew'));
  assert.deepEqual(ep.notesOf(ORDER), ['UPSDAP: Origin country not supported for this account']);
});

test('EasyPost error text is kept (never the key)', async () => {
  global.fetch = async () => reply(422, { error: { code: 'ADDRESS.VERIFY.FAILURE', message: 'Unable to verify address.' } });
  await assert.rejects(ep.quote(check.ROUTES[0][1]), (e) => /EasyPost: HTTP 422 — Unable to verify address\./.test(e.message) && !e.message.includes(KEY));
});

test('connection check: carriers, shown and left-out offers per route, notes; the log never contains the key', async () => {
  global.fetch = async (url) => {
    const p = new URL(url).pathname;
    if (p === '/v2/carrier_accounts') return reply(200, [{ type: 'DhlExpressAccount', readable: 'DHL Express' }, { type: 'UspsAccount', readable: 'USPS' }]);
    return reply(200, ORDER);
  };
  const res = await check.run();
  assert.equal(res.key_mode, 'test');
  assert.equal(res.routes.length, check.ROUTES.length);
  const sa = res.routes[0];
  assert.equal(sa.rates, 4);
  assert.equal(sa.shown.length, 2, 'DHL Express and FedEx');
  assert.match(sa.left_out[0], /USPS/);
  const logs = []; const orig = console.log; console.log = (l) => logs.push(l);
  try { check.log(res); } finally { console.log = orig; }
  assert.ok(logs.some((l) => /GB→SA: rates=4 shown=2/.test(l)));
  assert.ok(logs.some((l) => /DHL Express ExpressWorldwideNonDoc €\d+\.\d\d 2-5d \(typical\)/.test(l)));
  assert.ok(!logs.join('\n').includes(KEY));

  // A test key cannot list carrier accounts: the rates are still checked
  global.fetch = async (url) => (new URL(url).pathname === '/v2/carrier_accounts' ? reply(403, { error: { message: 'This resource requires a production API Key to access.' } }) : reply(200, ORDER));
  const testKey = await check.run();
  assert.equal(testKey.error, null);
  assert.match(testKey.carriers_note, /production API Key/);
  assert.equal(testKey.routes[0].shown.length, 2);

  global.fetch = async () => reply(401, { error: { code: 'APIKEY.INACTIVE', message: 'This api key is no longer active.' } });
  const bad = await check.run();
  assert.match(bad.routes[0].error, /HTTP 401 — This api key is no longer active/);
});

test('without a key the check reports it and the start-up check does nothing', async () => {
  const k = process.env.EASYPOST_API_KEY; delete process.env.EASYPOST_API_KEY;
  try {
    assert.equal((await check.run()).error, 'EASYPOST_API_KEY is not set on this service');
    assert.equal(check.onStart(0), undefined);
  } finally { process.env.EASYPOST_API_KEY = k; }
});
