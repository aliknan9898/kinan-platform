// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A Kinan Ship booking that needs attention: staff record the booking the carrier did make, or refund it, never both. Stripe is stubbed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-attention-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|STRIPE_|BREVO_|TELEGRAM_)/.test(k)) delete process.env[k];
Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk_test_fake', DHL_API_KEY: 'fake', DHL_API_SECRET: 'fake', DHL_ACCOUNT: '1', DHL_LABELS: '1', DHL_TEST: '1' });

const db = require('../src/db');
const B = require('../src/ship/bookings');
const terms = require('../src/ship/terms');
const ship = require('../src/ship');

const staff = { id: 'staff', email: 'staff@example.test' };
const shipment = { from: { country: 'GB', city: 'London', postal_code: 'SW1A 1AA' }, to: { country: 'AE', city: 'Dubai', postal_code: '' }, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 60, description: 'Books', items: 1 }, chargeable_kg: 2 };
const offer = { provider: 'dhl', carrier: 'DHL Express', service: 'EXPRESS', terms: terms.stated('DDP', 'DHL Express', 'test') };
let n = 0; const realFetch = global.fetch; let answer;
test.before(() => { global.fetch = async (url, o) => answer(new URL(url), o); });
test.after(() => { global.fetch = realFetch; });
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j), json: async () => j });
const timeout = () => { throw Object.assign(new Error('timed out'), { name: 'TimeoutError' }); };
const insert = (status = 'paid', extra = {}) => { n += 1; return db.ship_bookings.insert({
  ref: `KS0000000${n}`, token_hash: '00', status, demo: false, shipment, price_minor: 2500, currency: 'EUR', events: [],
  option: { id: 'dhl:P', carrier: 'DHL Express', service: 'EXPRESS', cost_minor: 2000, price_minor: 2500, days_min: 2, days_max: 2, incoterm: 'DDP', terms: terms.resolve(offer, shipment) },
  sender: { name: 'Test Sender', phone: '+44 7700 900000', email: null, line1: '1 Test Street', city: 'London', country: 'GB' }, receiver: { name: 'Test Receiver', phone: '+971 4 000 0000', line1: '2 Test Road', city: 'Dubai', country: 'AE' },
  payment: { provider: 'stripe', intent_id: `pi_test${n}`, paid_at: Date.now() }, ...extra }).id; };
const get = (id) => db.ship_bookings.get(id);

test('DHL booked it but the answer was lost: staff save its number and real cost', async () => {
  const id = insert();
  answer = (u) => (u.pathname.endsWith('/rates') ? reply({ products: [{ productCode: 'P', productName: 'EXPRESS', totalPrice: [{ currencyType: 'BILLC', price: 20, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: '2' }, detailedPriceBreakdown: [{ breakdown: [{ serviceCode: 'DD' }] }] }] }) : timeout());
  await assert.rejects(B.bookAuto(id, staff), { status: 502 });
  assert.deepEqual([get(id).status, get(id).purchase_unclear], ['attention', true]);
  const out = await B.bookManual(id, { tracking: '1234567890', cost_minor: 2150, incoterm: 'DDP' }, staff);
  assert.deepEqual([out.status, out.tracking.numbers, out.carrier_cost_minor, out.purchase_unclear], ['booked', ['1234567890'], 2150, false]);
  assert.match(out.events.at(-1).note, /after a check with the carrier/); assert.equal(out.events.at(-1).by, staff.email);
  assert.equal(ship.control().alerts.failed_bookings.some((b) => b.id === id), false);
  await assert.rejects(B.cancel(id, staff, '', { checkedCarrier: true }), { status: 409 }, 'a booked shipment is not refunded here');
});

test('staff must state the terms the customer accepted', async () => {
  const id = insert('attention');
  for (const incoterm of [undefined, 'DAP']) await assert.rejects(B.bookManual(id, { tracking: '1234567890', incoterm }, staff), (e) => e.status === 409 && /customer confirmed DDP/.test(e.message));
  await assert.rejects(B.bookManual(id, { incoterm: 'DDP' }, staff), { status: 400 });
  assert.equal(get(id).status, 'attention');
});

test('after a refund was started the parcel cannot be recorded as sent; the refund can be finished', async () => {
  const id = insert(); answer = timeout;
  await assert.rejects(B.cancel(id, staff), { status: 502 }); assert.equal(get(id).status, 'attention');
  await assert.rejects(B.bookManual(id, { tracking: '1234567890', incoterm: 'DDP' }, staff), (e) => e.status === 409 && /refund was started/.test(e.message));
  answer = (u) => { assert.equal(u.hostname, 'api.stripe.com'); return reply({ id: 're_1', status: 'succeeded' }); };
  assert.equal((await B.cancel(id, staff)).status, 'refunded');
});

test('closed or unpaid bookings stay closed to booking by hand', async () => {
  for (const s of ['pending_payment', 'cancelled', 'refunding', 'refunded', 'booked', 'delivered']) await assert.rejects(B.bookManual(insert(s), { tracking: '1234567890', incoterm: 'DDP' }, staff), { status: 409 }, s);
});
