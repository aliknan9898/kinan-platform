// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* MaltaPost is Kinan's own business: no customer or seller output names it or links to it, staff still see it. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'internal-carrier-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'BREVO_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TRACK17_API_KEY']) delete process.env[k];
const db = require('../src/db');
const mailer = require('../src/mailer'); const push = require('../src/push');
const N = require('../src/services/carriers/publicNames');
const orders = require('../src/services/orders');
const NO = /malta/i;

const number = 'RR123456785MT';
const track = { status: 5, events: [{ at: '2026-12-25 10:00', text: 'Accepted by MaltaPost', place: 'Valletta, Malta' }, { at: '2026-12-25 11:00', text: 'In transit', place: 'Berlin' }] };
const buyer = db.users.insert({ role: 'buyer', email: 'b@example.test', name: 'Test', status: 'active' });
const line = { line_no: 1, title: 'Lamp', qty: 1, price: 10, cost_cny: 10, seller_id: 's1', listing_id: 'l1' };
const base = { buyer_id: buyer.id, status: 'shipped', currency: 'eur', subtotal: 10, shipping_fee: 0, total: 10, timeline: [], shipping_address: { name: 'T', line1: '1 Road', city: 'Berlin', country: 'Germany', country_code: 'DE' } };
const shipment = db.shipments.insert({ carrier: 'MaltaPost', tracking: number, url: `https://www.maltapost.com/track?n=${number}`, shipped_at: Date.now(), track });
const boxed = db.orders.insert({ ...base, lines: [line], shipment_id: shipment.id, sub_orders: [] });
const direct = db.orders.insert({ ...base, lines: [{ ...line, direct: true }], sub_orders: [{ direct: true, seller_id: 's1', line_nos: [1], status: 'AE_SHIPPED', logistics: [{ carrier: 'Malta Post', tracking: number }], track }] });

test('order page, public tracking and seller view name no internal carrier and link nowhere outside', () => {
  const T = require('../src/services/publicTrack');
  for (const v of [orders.buyerView(boxed), orders.buyerView(direct), T.view(boxed), T.view(direct), orders.sellerView(direct, 's1')]) {
    const s = JSON.stringify(v).replaceAll(number, 'NUMBER');
    assert.doesNotMatch(s, NO); assert.match(s, /Kinan Delivery/); assert.match(s, /NUMBER/); assert.doesNotMatch(s, /17track/);
  }
  assert.equal(orders.buyerView(boxed).tracking.url, null);
  assert.equal(orders.buyerView(boxed).tracking.track.events[1].place, 'Berlin', 'other places stay');
  assert.equal(orders.decorate(direct).sub_orders[0].logistics[0].carrier, 'Malta Post', 'staff see the real carrier');
});

test('the shipping and progress emails and notifications name no internal carrier', (t) => {
  const mail = t.mock.method(mailer, 'send', async () => ({})); const phone = t.mock.method(push, 'toUser', () => {});
  const notify = require('../src/notify');
  notify.orderShipped(boxed, [{ carrier: 'MaltaPost', number }]);
  notify.trackingStage(direct, direct.sub_orders[0], 5, null);
  const all = JSON.stringify([...mail.mock.calls, ...phone.mock.calls].map((c) => c.arguments));
  assert.ok(mail.mock.callCount() >= 1); assert.match(all, /Kinan Delivery/); assert.doesNotMatch(all, NO); assert.doesNotMatch(all, /— null/);
  notify.orderShipped(boxed, [{ carrier: 'DHL Express', number: '1234567890' }]);
  assert.match(JSON.stringify(mail.mock.calls.at(-1).arguments), /DHL Express 1234567890 — https:/, 'other carriers keep their link');
});

test('the public carrier directory and number search leave it out; staff keep it', () => {
  const C = require('../src/services/carriers/catalog');
  assert.equal(C.list({ q: 'maltapost' }).total, 0);
  assert.ok(!C.detect(number).candidates.some((c) => NO.test(c.name)));
  assert.ok(C.adminOverview().carriers.some((c) => c.key === 'maltapost'));
});

test('customer pages and texts of Kinan Ship and the shop never say MaltaPost', () => {
  for (const f of ['public/ship.html', 'public/shop.html', 'public/assets/ship.js', 'public/assets/i18n-ship.js', 'public/assets/route-orders.js', 'public/assets/common.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), /malta\s*post|بريد مالطا|from malta|مالطا فقط/i, f);
  }
  assert.equal(N.service('MaltaPost', 'MaltaPost Tracked Malta'), 'Kinan Delivery Tracked'); assert.equal(N.service('DHL', 'Malta Express'), 'Malta Express');
});
