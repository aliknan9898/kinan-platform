// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship: NextSmartShip prices from the China warehouse. No network: the provider reads a table. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-nss-'));
for (const k of Object.keys(process.env)) if (/^(KINAN_SHIP_MODE|EASYPOST_|DHL_|ARAMEX_|EUROSENDER_|EASYSHIP_|MALTAPOST_|NSS_|EU_IOSS|UK_VAT)/.test(k)) delete process.env[k];

const ship = require('../src/ship/quotes');
const nss = require('../src/ship/nssProvider');
const { toEurMinor } = require('../src/ship/ddp');
const { isMarket } = require('../src/countries');
const body = (to, parcel = {}, from = 'CN', n = 1) => ({ from: { country: from, city: 'A' }, to: { country: to, city: 'B' }, goods: { value: 10, description: 'Ceramic mug' },
  parcels: Array(n).fill({ weight_kg: 0.5, length_cm: 15, width_cm: 12, height_cm: 10, ...parcel }) });
const check = (...a) => ship.compareInternal(body(...a), { list: [nss] });

test('a checked country gets the table price, per parcel, with duties added apart', async () => {
  const [one] = (await check('SA')).options;
  assert.deepEqual([one.id, one.cost_minor, one.days_min, one.days_max, one.incoterm, one.dropoff], ['nss:economic', toEurMinor(17.30, 'USD'), 7, 11, 'DDP', true]);
  assert.equal(one.price_minor, one.shipping_minor + one.duties_taxes_minor);
  assert.equal((await check('SA', {}, 'CN', 2)).options[0].cost_minor, 2 * one.cost_minor);
});

test('no guess: unchecked country, other origin, heavier or bulky parcel', async () => {
  for (const args of [['JO'], ['DE'], ['SA', {}, 'MT'], ['SA', { weight_kg: 0.51 }], ['SA', { length_cm: 40 }]]) assert.equal((await check(...args)).options.length, 0, JSON.stringify(args));
});

test('UK: offered only with a UK VAT number, because NSS leaves the VAT to the seller', async () => {
  const out = await check('GB'); assert.equal(out.options.length, 0); assert.equal(out.excluded.not_ddp, 1);
  process.env.UK_VAT_NUMBER = 'GB123456789';
  try { assert.equal((await check('GB')).options.length, 1); } finally { delete process.env.UK_VAT_NUMBER; }
});

test('every country in the table is a Kinan market', () => { for (const c of Object.keys(nss.RATES)) assert.ok(isMarket(c), c); });

test('staff see it in the price check; customers are never offered it and it does not count as a bookable carrier', async () => {
  Object.assign(process.env, { NSS_CLIENT_ID: 'fake', NSS_CLIENT_SECRET: 'fake' });
  const realFetch = global.fetch; global.fetch = async () => { throw new Error('no network in tests'); };
  try {
    assert.equal(ship.adminView().live_providers, 0);
    assert.equal(ship.publicConfig().demo, true, 'NSS alone does not open live mode');
    process.env.EUROSENDER_API_KEY = 'es_fake';
    global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ options: { serviceTypes: [] } }) });
    assert.equal(ship.adminView().live_providers, 1);
    assert.deepEqual((await ship.compareInternal(body('SA'))).options.map((o) => o.id), ['nss:economic']);
    assert.deepEqual((await ship.compare(body('SA'))).options, []);
  } finally { global.fetch = realFetch; for (const k of ['NSS_CLIENT_ID', 'NSS_CLIENT_SECRET', 'EUROSENDER_API_KEY']) delete process.env[k]; }
});
