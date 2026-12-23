// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Sanctioned and high-risk destinations are never offered as delivery countries and are refused at checkout. */
const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/countries');

const BLOCKED = ['AF', 'BY', 'BI', 'CF', 'TD', 'CG', 'CD', 'CU', 'ER', 'IQ', 'IR', 'MM', 'KP', 'RU', 'SO', 'SS', 'SD', 'SY', 'VE', 'YE'];

test('restricted countries are not delivery markets', () => {
  for (const cc of BLOCKED) {
    assert.strictEqual(C.isMarket(cc), false, `${cc} must not be a market`);
    assert.strictEqual(C.isPublicMarket(cc), false, `${cc} must not be public`);
    assert.strictEqual(C.countryCode(cc), null, `${cc} must not resolve`);
  }
  const listed = new Set(C.publicMarkets().map(([c]) => c));
  for (const cc of BLOCKED) assert.ok(!listed.has(cc), `${cc} must not be in the storefront list`);
  assert.strictEqual(C.countryCode('Syria'), null);
  assert.strictEqual(C.countryCode('العراق'), null);
});

test('other markets are unchanged', () => {
  for (const cc of ['GB', 'MT', 'DE', 'US', 'SA', 'AE', 'JO', 'LB', 'PS', 'EG', 'UA']) assert.ok(C.isPublicMarket(cc), cc);
});

test('isRestrictedDestination catches codes, free-text names and occupied Ukrainian regions', () => {
  assert.ok(C.isRestrictedDestination({ country_code: 'SY' }));
  assert.ok(C.isRestrictedDestination({ country: 'Syria' }));
  assert.ok(C.isRestrictedDestination({ country: 'سوريا' }));
  assert.ok(C.isRestrictedDestination({ country: 'iran' }));
  assert.ok(C.isRestrictedDestination({ country: 'Cuba' }));
  assert.ok(C.isRestrictedDestination({ country: 'CU' }));
  assert.ok(C.isRestrictedDestination({ country_code: 'UA', country: 'Ukraine', city: 'Sevastopol', line1: '1 Main St' }));
  assert.ok(C.isRestrictedDestination({ country: 'Ukraine', state: 'Donetsk Oblast', city: 'Mariupol', line1: 'x' }));
  assert.ok(C.isRestrictedDestination({ country_code: 'UA', city: 'Херсон', line1: 'x' }));
  assert.ok(!C.isRestrictedDestination({ country_code: 'UA', country: 'Ukraine', city: 'Kyiv', line1: '1 Main St' }));
  assert.ok(!C.isRestrictedDestination({ country_code: 'MT', country: 'Malta', city: 'Valletta', line1: 'x' }));
  assert.ok(!C.isRestrictedDestination({ country_code: 'JO', country: 'Jordan', city: 'Amman', line1: 'x' }));
});
