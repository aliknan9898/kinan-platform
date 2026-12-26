// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship: Eurosender and Easyship quotes. No network: fetch is stubbed with answers shaped like the public API docs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-agg-'));
for (const k of Object.keys(process.env)) if (/^(KINAN_SHIP_MODE|EASYPOST_|DHL_|ARAMEX_|EUROSENDER_|EASYSHIP_|EU_IOSS|UK_VAT)/.test(k)) delete process.env[k];

const ship = require('../src/ship/quotes');
const euro = require('../src/ship/eurosenderProvider');
const easy = require('../src/ship/easyshipProvider');
const parcel = { weight_kg: 2, length_cm: 30.2, width_cm: 20, height_cm: 10 };
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });
const body = (from, to, n = 1) => ({ from: { country: from, city: 'A', postal_code: '1000' }, to: { country: to, city: 'B', postal_code: '2000' }, parcels: Array(n).fill(parcel), goods: { value: 100, description: 'Cotton T-shirts' } });
const realFetch = global.fetch;
async function run(env, impl, fn) {
  Object.assign(process.env, env); global.fetch = impl;
  try { return await fn(); } finally { global.fetch = realFetch; for (const k of Object.keys(env)) delete process.env[k]; }
}
const ES = { EUROSENDER_API_KEY: 'es_fake' };
const EY = { EASYSHIP_API_TOKEN: 'ey_fake' };
const esService = (o) => ({ name: 'selection', serviceSubtype: 'door_to_door', courierId: 7, edt: '2-4', price: { original: { currencyCode: 'EUR', gross: 20, net: 16 } }, ...o });
const eyRate = (o) => ({ courier_service: { id: 'aaaa-1', name: 'FedEx International Priority', umbrella_name: 'FedEx' }, currency: 'EUR', total_charge: 50, shipment_charge_total: 50, min_delivery_time: 2, max_delivery_time: 5, available_handover_options: ['free_pickup', 'dropoff'], incoterms: 'DDP', ...o });

test('Eurosender: request, gross price, parcel services only, door to door only', async () => {
  let seen;
  await run({ ...ES, EUROSENDER_TEST: '1' }, async (url, o) => {
    seen = { url, key: o.headers['x-api-key'], b: JSON.parse(o.body) };
    return reply({ options: { serviceTypes: [esService(), esService({ name: 'freight' }), esService({ courierId: 8, serviceSubtype: 'shop_to_door' }), esService({ courierId: 9, edt: '' })] } });
  }, async () => {
    const out = await ship.compareInternal(body('DE', 'MT', 2));
    assert.deepEqual(out.options.map((o) => [o.id, o.cost_minor, o.days_min, o.days_max]), [['eurosender:selection-door_to_door-7', 2000, 2, 4]]);
    assert.equal(out.excluded.not_door_to_door, 1);
  });
  assert.equal(seen.url, 'https://sandbox-api.eurosender.com/v1/quotes'); assert.equal(seen.key, 'es_fake');
  assert.equal(seen.b.parcels.packages.length, 2);
  assert.equal(new Set(seen.b.parcels.packages.map((p) => p.parcelId)).size, 2);
  assert.deepEqual([seen.b.parcels.packages[0].length, seen.b.parcels.packages[0].value], [31, 50], 'whole centimetres and euros');
});

test('Eurosender: across a customs border the terms are unconfirmed; a prepaid-tax number is not the carrier\'s confirmation', async () => {
  const impl = async () => reply({ options: { serviceTypes: [esService()] } });
  await run(ES, impl, async () => { const o = await ship.compareInternal(body('GB', 'MT')); assert.deepEqual(o.options.map((x) => [x.incoterm, x.bookable]), [[null, false]]); });
  await run({ ...ES, EU_IOSS_NUMBER: 'IM1234567890' }, impl, async () => assert.equal((await ship.compareInternal(body('GB', 'MT'))).options[0].bookable, false));
});

test('Eurosender delivery time: days, hours, unknown', () => {
  assert.deepEqual(['2-4', '3 days', '24-48h', '1 - 2 working days', '', null, '2026-12-24'].map(euro.parseDays), [[2, 4], [3, 3], [1, 2], [1, 2], null, null, null]);
});

test('Easyship: DDP request; each rate keeps the Incoterm Easyship returned; only an included pickup counts', async () => {
  let seen;
  await run(EY, async (url, o) => {
    seen = { url, auth: o.headers.Authorization, b: JSON.parse(o.body) };
    return reply({ rates: [eyRate(), eyRate({ courier_service: { id: 'b', name: 'DDU' }, incoterms: 'DDU' }), eyRate({ courier_service: { id: 'c', name: 'Paid' }, available_handover_options: ['paid_pickup'] }), eyRate({ courier_service: { id: 'd', name: 'Drop' }, available_handover_options: ['dropoff'] })] });
  }, async () => {
    const out = await ship.compareInternal(body('GB', 'US'));
    assert.deepEqual(out.options.map((o) => [o.id, o.cost_minor, o.incoterm]).sort(), [['easyship:aaaa-1', 5000, 'DDP'], ['easyship:b', 5000, 'DAP']]);
    assert.deepEqual(out.excluded, { switched_off: 0, not_door_to_door: 2, not_ddp: 0 });
  });
  assert.equal(seen.url, 'https://public-api.easyship.com/2024-09/rates?per_page=100'); assert.equal(seen.auth, 'Bearer ey_fake');
  assert.deepEqual([seen.b.incoterms, seen.b.calculate_tax_and_duties, seen.b.shipping_settings.output_currency], ['DDP', true, 'EUR']);
});

test('Easyship: duties are not charged twice, and the cost is never understated when the total is unclear', () => {
  assert.equal(easy.shippingCharge({ total_charge: 80, shipment_charge_total: 50, import_duty_charge: 10, import_tax_charge: 20 }), 50);
  assert.equal(easy.shippingCharge({ total_charge: 50, shipment_charge_total: 50, import_duty_charge: 10, import_tax_charge: 20 }), 50);
  assert.equal(easy.shippingCharge({ total_charge: 80, import_duty_charge: 30 }), 80);
});

test('one service failing keeps the other; admin shows status without keys and can switch an offer off', async () => {
  const warn = console.warn; const lines = []; console.warn = (m) => lines.push(m);
  try {
    await run({ ...ES, ...EY }, async (url) => (url.includes('eurosender') ? reply({ message: 'bad' }, 422) : reply({ rates: [eyRate()] })), async () => {
      const out = await ship.compareInternal(body('GB', 'US'));
      assert.equal(out.partial, true); assert.equal(out.options.length, 1);
      const v = ship.saveSettings({ disabled: ['easyship:aaaa-1', 'eurosender:selection-door_to_door-7'] }, null);
      assert.equal(v.live_providers, 2); assert.ok(!/es_fake|ey_fake/.test(JSON.stringify(v) + lines.join()));
      const after = await ship.compareInternal(body('GB', 'US'));
      assert.equal(after.options.length, 0); assert.equal(after.excluded.switched_off, 1);
    });
  } finally { console.warn = warn; }
});
