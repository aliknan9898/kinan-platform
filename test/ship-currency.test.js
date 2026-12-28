// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A price in a currency without an exchange rate is never read as US dollars. No network. */
const test = require('node:test'); const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-fx-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|KINAN_SHIP_MODE|UPS_|EASYPOST_|DHL_|ARAMEX_)/.test(k)) delete process.env[k];
const db = require('../src/db'); const { config } = require('../src/config'); const { toEurMinor, offerEurMinor } = require('../src/ship/ddp');
const ship = require('../src/ship/quotes');
const real = global.fetch;
async function answering(env, json, fn) {
  Object.assign(process.env, env); global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(json), json: async () => json });
  try { return await fn(); } finally { global.fetch = real; for (const k of Object.keys(env)) delete process.env[k]; }
}
const shipment = () => ship.parseShipment({ from: { country: 'MT', city: 'A', postal_code: '1' }, to: { country: 'DE', city: 'B', postal_code: '2' }, parcels: [{ weight_kg: 1, length_cm: 10, width_cm: 10, height_cm: 10 }], goods: {} });

test('known currencies convert as before, in any letter case', () => {
  assert.equal(toEurMinor(100, 'EUR'), 10000); assert.equal(toEurMinor(100, 'USD'), 9300); assert.equal(toEurMinor(100, 'usd'), 9300); assert.equal(toEurMinor(100, 'GBP'), 11773);
  assert.equal(toEurMinor(0, 'HKD'), 0, 'no amount needs no rate');
});
test('no rate or no currency is an error, not dollars; in a list the offer is worth 0', () => {
  for (const c of ['HKD', 'SGD', 'CNY', 'XXX', '', null, undefined, 'CONSTRUCTOR', '__proto__']) { assert.throws(() => toEurMinor(100, c), { code: 'NO_RATE' }, String(c)); assert.equal(offerEurMinor(100, c), 0); }
});
test('a saved daily rate is used', () => {
  const doc = { id: 'set_fx', base: config.currency.toUpperCase(), rates: { CNY: 7 }, updated_at: Date.now() };
  if (db.settings.get('set_fx')) db.settings.update('set_fx', doc); else db.settings.insert(doc);
  const v = toEurMinor(700, 'CNY'); assert.ok(v > 9000 && v < 9400, String(v));
  assert.throws(() => toEurMinor(100, 'HKD'), { code: 'NO_RATE' });
});
test('EasyPost: only the offer without a rate is left out', () => answering({ EASYPOST_API_KEY: 'EZTK_fake' }, { rates: [['UPS', 'EUR'], ['FedEx', 'HKD']].map(([carrier, currency]) => ({ carrier, service: 'X', rate: '50.00', currency, delivery_days: 3 })) }, async () => {
  assert.deepEqual((await require('../src/ship/easypostProvider').quote(shipment())).map((o) => [o.carrier, o.cost_minor]), [['UPS', 5000]]);
}));
test('Aramex: its single price without a rate is an error staff can read', () => answering({ ARAMEX_USERNAME: 'u', ARAMEX_PASSWORD: 'p', ARAMEX_ACCOUNT: '1', ARAMEX_PIN: '1' }, { HasErrors: false, TotalAmount: { Value: 50, CurrencyCode: 'HKD' } }, async () => {
  await assert.rejects(require('../src/ship/aramexProvider').quote(shipment()), /no exchange rate for HKD/);
}));
test('DHL: a booked shipment keeps its tracking number when the charge has no rate', () => answering({ DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '1' }, { shipmentTrackingNumber: '123', shipmentCharges: [{ currencyType: 'BILLC', price: 90, priceCurrency: 'HKD' }] }, async () => {
  const p = { name: 'A', city: 'A', country: 'MT', line1: 'x', phone: '1' }; const s = shipment();
  const r = await require('../src/ship/dhlProvider').createShipment({ ref: 'KS1', option: { id: 'dhl:P' }, shipment: s, sender: p, receiver: { ...p, country: 'DE' } });
  assert.deepEqual([r.numbers, r.charge_minor], [['123'], null]);
}));
