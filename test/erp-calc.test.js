// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* ERP logistics arithmetic and pure rules (no database). Expected values are worked by hand in the comments. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/erp/calc');
const { addressFingerprint, nextStatus } = require('../src/erp/consolidation');
const { groupIdFor } = require('../src/erp/ledger');

const CARD = { volumetric_divisor: 8000, weight_step_kg: '0.050', base_fee_usd: '3.2000', per_kg_rate_usd: '9.5000', repack_fee_per_parcel_usd: '0.5000', consolidation_box_fee_usd: '1.0000' };

test('decimal parsing is exact and rounds half-up', () => {
  assert.strictEqual(C.scaled('0.0505', 3), 51n);
  assert.strictEqual(C.scaled('0.0504', 3), 50n);
  assert.strictEqual(C.scaled(0.1 + 0.2, 2), 30n);           // float noise does not leak in
  assert.strictEqual(C.scaled('12', 4), 120000n);
  assert.strictEqual(C.fixed(51n, 3), '0.051');
  assert.strictEqual(C.fixed(120000n, 4), '12.0000');
  for (const bad of ['-1', '1e5', 'abc', '', null, NaN, -0.5]) assert.throws(() => C.scaled(bad, 2), RangeError, String(bad));
});

test('volumetric and chargeable weight round UP', () => {
  assert.strictEqual(C.volumetricGrams(25, 20, 10, 8000), 625n);        // 5000 cm³ / 8000 = 0.625 kg
  assert.strictEqual(C.volumetricGrams('10.01', 10, 10, 8000), 126n);   // 0.125125 kg → 126 g
  assert.strictEqual(C.chargeableGrams(620n, 625n, '0.050'), 650n);     // max 625 g → next 50 g step
  assert.strictEqual(C.chargeableGrams(700n, 625n, '0.050'), 700n);     // already on a step
  assert.strictEqual(C.chargeableGrams(1n, 0n, '0.050'), 50n);
  assert.throws(() => C.chargeableGrams(0n, 0n, '0.050'), RangeError);
});

test('package quote: shipping, repack, box fee, packaging and GBP total', () => {
  // chargeable 0.650 kg; shipping 3.20 + 9.50 × 0.65 = 9.375; repack 2 × 0.50 + box 1.00 = 2.00; packaging 0.45
  // total 11.825 USD × 0.79 = 9.34175 → £9.34
  const q = C.quotePackage({ card: CARD, dims: { l: 25, w: 20, h: 10 }, actualWeightKg: '0.62', parcelCount: 2, packagingCostUsd: '0.45', fxUsdToGbp: '0.79' });
  assert.deepStrictEqual(q, {
    volumetric_divisor: 8000, actual_weight_kg: '0.620', volumetric_weight_kg: '0.625', chargeable_weight_kg: '0.650',
    shipping_cost_usd: '9.3750', repack_total_fee_usd: '2.0000', packaging_cost_usd: '0.4500', fx_usd_to_gbp: '0.79000000',
    total_usd: '11.8250', total_logistics_cost_gbp: '9.34'
  });
  // one parcel: no consolidation box fee → 9.375 + 0.50 + 0.45 = 10.325 × 0.79 = 8.15675 → £8.16
  const one = C.quotePackage({ card: CARD, dims: { l: 25, w: 20, h: 10 }, actualWeightKg: 0.62, parcelCount: 1, packagingCostUsd: 0.45, fxUsdToGbp: 0.79 });
  assert.strictEqual(one.repack_total_fee_usd, '0.5000');
  assert.strictEqual(one.total_logistics_cost_gbp, '8.16');
  assert.throws(() => C.quotePackage({ card: CARD, dims: { l: 1, w: 1, h: 1 }, actualWeightKg: 1, parcelCount: 0, fxUsdToGbp: 0.79 }), RangeError);
  assert.throws(() => C.quotePackage({ card: CARD, dims: { l: 1, w: 1, h: 1 }, actualWeightKg: 1, parcelCount: 1, fxUsdToGbp: 0 }), RangeError);
});

test('allocation: whole pennies that always add up to the total', () => {
  const sum = (xs) => xs.reduce((a, x) => a + C.scaled(x.amount_gbp, 2), 0n);
  const even = C.allocatePence('10.00', [{ id: 'a', basis: 1 }, { id: 'b', basis: 1 }, { id: 'c', basis: 1 }]);
  assert.deepStrictEqual(even.map((x) => x.amount_gbp), ['3.34', '3.33', '3.33']);
  const weighted = C.allocatePence('9.34', [{ id: 'a', basis: '0.620' }, { id: 'b', basis: '0.300' }]);
  assert.deepStrictEqual(weighted.map((x) => x.amount_gbp), ['6.29', '3.05']); // 6.2945… / 3.0456… → largest remainder to b
  assert.strictEqual(sum(weighted), 934n);
  assert.deepStrictEqual(C.allocatePence('0.01', [{ basis: 0 }, { basis: 0 }]).map((x) => x.amount_gbp), ['0.01', '0.00']);
  for (let i = 0; i < 200; i++) {
    const total = (Math.floor(Math.random() * 100000) / 100).toFixed(2);
    const parts = Array.from({ length: 1 + (i % 7) }, () => ({ basis: (Math.random() * 5).toFixed(3) }));
    assert.strictEqual(sum(C.allocatePence(total, parts)), C.scaled(total, 2));
  }
});

test('address fingerprint: country, postcode, street and the last 9 phone digits', () => {
  const a = { name: 'Ali K', line1: '1 High Street', line2: 'Flat 2', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB', phone: '+44 7700 900123' };
  const fp = addressFingerprint(a);
  assert.match(fp, /^[0-9a-f]{64}$/);
  // formatting, country prefix of the phone, city and recipient name do not matter
  assert.strictEqual(addressFingerprint({ ...a, line1: '1, HIGH  street', line2: 'flat 2.', postal_code: 'sw1a1aa', country_code: 'gb', phone: '07700-900123', name: 'Someone', city: 'LONDON' }), fp);
  assert.notStrictEqual(addressFingerprint({ ...a, line1: '2 High Street' }), fp);
  assert.notStrictEqual(addressFingerprint({ ...a, line2: 'Flat 3' }), fp);
  assert.notStrictEqual(addressFingerprint({ ...a, postal_code: 'SW1A 2AA' }), fp);
  assert.notStrictEqual(addressFingerprint({ ...a, phone: '+44 7700 900124' }), fp);
  assert.notStrictEqual(addressFingerprint({ ...a, country_code: 'IE' }), fp);
  assert.throws(() => addressFingerprint({ ...a, country_code: '' }), /country_code/);
  assert.throws(() => addressFingerprint({ ...a, line1: '', line2: '' }), /line1/);
});

test('release rule: all parcels in AND window over → READY; SLA passed with parcels missing → EXCEPTION_HOLD', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const g = (o) => ({ status: 'COLLECTING', expected_parcel_count: 2, arrived_parcel_count: 0, carrier_locked: false,
    merge_window_until: new Date('2026-12-11T00:00:00Z'), max_sla_deadline: new Date('2026-12-15T00:00:00Z'), ...o });
  assert.strictEqual(nextStatus(g({}), now), 'COLLECTING');
  assert.strictEqual(nextStatus(g({ arrived_parcel_count: 2 }), now), 'COLLECTING');                       // all in, window open
  assert.strictEqual(nextStatus(g({ merge_window_until: now }), now), 'WAITING_PARCELS');
  assert.strictEqual(nextStatus(g({ merge_window_until: now, arrived_parcel_count: 2 }), now), 'READY_FOR_REPACK');
  assert.strictEqual(nextStatus(g({ merge_window_until: now, arrived_parcel_count: 3 }), now), 'READY_FOR_REPACK'); // extra parcel
  assert.strictEqual(nextStatus(g({ status: 'WAITING_PARCELS', arrived_parcel_count: 2 }), now), 'COLLECTING'); // window re-opened by a merge
  assert.strictEqual(nextStatus(g({ status: 'WAITING_PARCELS', merge_window_until: now, max_sla_deadline: now }), now), 'EXCEPTION_HOLD');
  assert.strictEqual(nextStatus(g({ merge_window_until: now, max_sla_deadline: now, arrived_parcel_count: 2 }), now), 'READY_FOR_REPACK'); // complete wins
  assert.strictEqual(nextStatus(g({ expected_parcel_count: 0, merge_window_until: now }), now), 'WAITING_PARCELS');
  for (const s of ['READY_FOR_REPACK', 'DISPATCHED', 'EXCEPTION_HOLD']) assert.strictEqual(nextStatus(g({ status: s, merge_window_until: now }), now), s);
});

test('ledger group ids are stable UUIDs per key', () => {
  const id = groupIdFor('stripe:pi_123:sale');
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.strictEqual(groupIdFor('stripe:pi_123:sale'), id);
  assert.notStrictEqual(groupIdFor('stripe:pi_123:refund'), id);
  assert.throws(() => groupIdFor(''), RangeError);
});
