// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A carrier purchase in progress, or cut off by a restart, never leads to a second booking or a forgotten one. DHL is stubbed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-interrupted-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|STRIPE_|BREVO_|TELEGRAM_)/.test(k)) delete process.env[k];
Object.assign(process.env, { DHL_API_KEY: 'fake', DHL_API_SECRET: 'fake', DHL_ACCOUNT: '1', DHL_LABELS: '1', DHL_TEST: '1' });

const db = require('../src/db');
const B = require('../src/ship/bookings');
const terms = require('../src/ship/terms');
const ship = require('../src/ship');
const exceptions = require('../src/services/exceptions');

const staff = { id: 'staff', email: 'staff@example.test' };
const shipment = { from: { country: 'GB', city: 'London', postal_code: 'SW1A 1AA' }, to: { country: 'AE', city: 'Dubai', postal_code: '' }, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 60, description: 'Books', items: 1 }, chargeable_kg: 2 };
const offer = { provider: 'dhl', carrier: 'DHL Express', service: 'EXPRESS', terms: terms.stated('DDP', 'DHL Express', 'test') };
let n = 0;
function paid(extra = {}) {
  n += 1;
  return db.ship_bookings.insert({
    ref: `KS0000000${n}`, token_hash: '00', status: 'paid', demo: false, shipment, price_minor: 2500, currency: 'EUR', events: [],
    option: { id: 'dhl:P', carrier: 'DHL Express', service: 'EXPRESS', cost_minor: 2000, price_minor: 2500, days_min: 2, days_max: 2, incoterm: 'DDP', terms: terms.resolve(offer, shipment) },
    sender: { name: 'Test Sender', phone: '+44 7700 900000', email: null, line1: '1 Test Street', city: 'London', country: 'GB' }, receiver: { name: 'Test Receiver', phone: '+971 4 000 0000', line1: '2 Test Road', city: 'Dubai', country: 'AE' },
    payment: { provider: 'demo', intent_id: 'demo_x', paid_at: Date.now() }, ...extra
  });
}
const listed = (id) => ({ control: ship.control().alerts.failed_bookings.some((b) => b.id === id), exceptions: JSON.stringify(exceptions.list()).includes(`ship:${id}`) });

test('a booking by hand is refused while the carrier is being asked, and the bought label is kept', async () => {
  const realFetch = global.fetch; let release; let asked; let shipments = 0;
  const held = new Promise((resolve) => { release = resolve; }); const started = new Promise((resolve) => { asked = resolve; });
  const reply = (j) => ({ ok: true, status: 200, text: async () => JSON.stringify(j) });
  global.fetch = async (url) => {
    const u = new URL(url); assert.equal(u.hostname, 'express.api.dhl.com', `unexpected call to ${u.hostname}`);
    if (u.pathname.endsWith('/rates')) return reply({ products: [{ productCode: 'P', productName: 'EXPRESS', totalPrice: [{ currencyType: 'BILLC', price: 20, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: '2' }, detailedPriceBreakdown: [{ breakdown: [{ serviceCode: 'DD' }] }] }] });
    shipments += 1; asked(); await held;
    return reply({ shipmentTrackingNumber: '1234567890', documents: [{ typeCode: 'label', content: 'JVBERi0=' }] });
  };
  try {
    const { id } = paid(); const auto = B.bookAuto(id, staff);
    await started;
    await assert.rejects(B.bookManual(id, { tracking: 'MANUAL12345' }, staff), (e) => e.status === 409 && /already being booked/.test(e.message));
    assert.deepEqual(listed(id), { control: false, exceptions: false }, 'a running purchase is not a problem yet');
    release();
    assert.equal((await auto).status, 'booked');
    const b = db.ship_bookings.get(id);
    assert.deepEqual([b.tracking.numbers, b.booked_via, b.buying, shipments], [['1234567890'], 'dhl', null, 1]);
  } finally { release(); global.fetch = realFetch; }
});

const cutOff = () => paid({ buying: { via: 'dhl', at: Date.now() - 11 * 60e3 } });

test('a purchase cut off by a restart is shown to staff and never bought again automatically', async () => {
  const { id } = cutOff();
  assert.deepEqual(listed(id), { control: true, exceptions: true });
  await assert.rejects(B.bookAuto(id, staff), { status: 409 });
  // The carrier did book it: staff record its number
  assert.equal((await B.bookManual(id, { tracking: '1234567890' }, staff)).status, 'booked');
  assert.equal(db.ship_bookings.get(id).buying, null);
  assert.deepEqual(listed(id), { control: false, exceptions: false });
});

test('a purchase cut off by a restart is refunded only after a check with the carrier', async () => {
  const { id } = cutOff();
  await assert.rejects(B.cancel(id, staff), (e) => e.status === 409 && /check with the carrier/.test(e.message));
  assert.equal(db.ship_bookings.get(id).status, 'paid');
  assert.equal((await B.cancel(id, staff, '', { checkedCarrier: true })).status, 'refunded');
  const running = paid({ buying: { via: 'dhl', at: Date.now() } });
  await assert.rejects(B.cancel(running.id, staff, '', { checkedCarrier: true }), { status: 409 }, 'never while the carrier is being asked');
});
