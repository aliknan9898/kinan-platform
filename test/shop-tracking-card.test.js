// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// Parcel card guards: route panel, progress strip, carrier row, latest update; public tracking stays address-free.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('order page and public tracking render the parcel card', () => {
  const js = read('public/assets/route-orders.js');
  assert.match(js, /function parcelCard\(p\)/);
  assert.equal((js.match(/parcelCard\(\{/g) || []).length, 3, 'public tracking, separate parcels and the warehouse shipment');
  assert.doesNotMatch(js, /trackSteps\(/, 'the old step bar helper is gone from the shop');
  assert.match(js, /role="progressbar"/);
  assert.match(js, /data-copy=/);
  // no map host: the route panel is drawn locally
  assert.doesNotMatch(js, /tile|openstreetmap|googleapis\.com\/maps|mapbox/i);
});

test('the card masks the phone and hides a redacted address', () => {
  const js = read('public/assets/route-orders.js');
  assert.match(js, /a && !a\.redacted/);
  assert.match(js, /replace\(\/\\d\(\?=\(\?:\\D\*\\d\)\{4\}\)\/g, '•'\)/);
});

test('public tracking gives the shipping date and quoted days, never the address', () => {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'kinan-trkcard-'));
  const db = require('../src/db');
  const { view } = require('../src/services/orders/publicTrack');
  const s = db.shipments.insert({ carrier: 'ZTO', tracking: 'Z1', shipped_at: 1700000000000, track: { status: 5, events: [] } });
  const o = db.orders.insert({ status: 'shipped', shipment_id: s.id, shipping_quote: { days: '7–12' }, shipping_address: { name: 'Secret', line1: 'Hidden', phone: '+1' }, lines: [{ line_no: 1, title: 'A', qty: 1 }], timeline: [] });
  const v = view(o);
  assert.equal(v.parcels[0].shipped_at, 1700000000000);
  assert.equal(v.parcels[0].days, '7–12');
  assert.doesNotMatch(JSON.stringify(v), /Secret|Hidden/);
});

test('new card texts have Arabic translations', () => {
  const ar = read('public/assets/i18n.js');
  for (const k of ['In transit', 'Out for delivery today', 'Arriving today', 'Expected', 'Last stop', 'of the way', 'Carrier site', 'See all updates', 'Tracking number copied', 'Our warehouse', 'Deliver to']) {
    assert.ok(ar.includes(`'${k}':`), `missing Arabic for "${k}"`);
  }
});
