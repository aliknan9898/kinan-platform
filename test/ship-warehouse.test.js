// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship and the warehouse joined: sending stored parcels and announcing inbound ones. The carrier is a local fake; all people are fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-wh-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'BREVO_API_KEY', 'TELEGRAM_BOT_TOKEN', 'EU_IOSS_NUMBER', 'UK_VAT_NUMBER', 'MALTAPOST_API_URL']) delete process.env[k];
process.env.MALTAPOST_API_KEY = 'test-key';
process.env.MALTA_WAREHOUSE = JSON.stringify({ recipient: 'Test Person', line1: '1 Test Street', city: 'Valletta', postal_code: 'VLT 1000', phone: '+356 2100 0000' });
const db = require('../src/db');
const quotes = require('../src/ship/quotes');
const P = require('../src/ship/maltapostProvider');
const B = require('../src/ship/bookings');
const W = require('../src/services/shipping/warehouse');
const S = require('../src/services/shipping/storedShip');

const realFetch = global.fetch;
global.fetch = async (url, opt) => {
  if (!/maltapost\.com/.test(String(url))) return realFetch(url, opt);
  return new Response(JSON.stringify([{ Code: 'TRK', Description: 'Tracked', Rate: 9.5 }]));
};
test.after(() => { global.fetch = realFetch; });

const boss = { id: 'u1', email: 'boss@example.test' };
const person = (n) => db.users.insert({ name: n, role: 'buyer', email: `${n}@example.test`, status: 'active', kinan_id: `KN0000000${n}` });
const A = person('A'); const C = person('C');
let n = 0;
const put = (user = A, more = {}) => db.parcels.insert({ tracking: `IN${++n}`, order_id: null, unmatched: true, status: 'received', customer_id: user.id, kinan_id: user.kinan_id, warehouse_key: 'malta', warehouse_name: 'KINAN Malta', location: 'SHELF-9', ...more });
const SIZE = { weight_g: 1200, length_cm: 20, width_cm: 15, height_cm: 10 };
const receiver = { name: 'Test Receiver', phone: '+49 30 0000000', line1: '2 Test Road', postal_code: '10115' };
const ask = { to: { country: 'DE', city: 'Berlin', postal_code: '10115' }, goods: { value: 20, description: 'Shirts' } };
const quote = async (p, user = A, extra = {}) => quotes.compare(await S.shipmentFor({ ...ask, stored_parcel: p.id, ...extra }, user), { stored_parcel_id: p.id, list: [P] });
const book = (q, user = A, extra = {}) => B.create({ quote_id: q.quote_id, option_id: q.options[0].id, receiver, accept_terms: true, no_prohibited: true, ...extra }, user);
const row = (v) => db.ship_bookings.find((b) => b.ref === v.ref);

test('a parcel is offered only to its customer, and only once measured', async () => {
  const p = put();
  assert.equal((await S.forCustomer(C)).length, 0); assert.deepEqual(await S.forCustomer(null), []);
  const [mine] = await S.forCustomer(A); assert.equal(mine.can_ship, false); assert.equal(mine.waiting, 'measure');
  assert.doesNotMatch(JSON.stringify(mine), /SHELF-9|Test Street/);
  await assert.rejects(quote(p), /not measured/);
  assert.throws(() => S.measure(p.id, { ...SIZE, width_cm: 0 }, boss), (e) => e.status === 400);
  S.measure(p.id, SIZE, boss);
  assert.equal((await S.forCustomer(A)).find((x) => x.id === p.id).can_ship, true);
  await assert.rejects(quote(p, C), (e) => e.status === 404); await assert.rejects(quote(p, null), (e) => e.status === 404);
});

test('origin, weight, size and sender come from the warehouse, whatever the request says', async () => {
  const p = put(A, SIZE);
  const q = await quote(p, A, { from: { country: 'GB', city: 'London' }, parcels: [{ weight_kg: 0.1, length_cm: 1, width_cm: 1, height_cm: 1 }] });
  await assert.rejects(book(q, C), (e) => e.status === 404, 'another account cannot use the quote');
  const v = await book(q, A, { sender: { name: 'Someone Else', phone: '+44 1', email: 'x@example.test', line1: 'Elsewhere' } });
  const b = row(v);
  assert.equal(b.shipment.from.country, 'MT'); assert.equal(b.shipment.parcels[0].weight_kg, 1.2);
  assert.equal(b.sender.name, 'Test Person'); assert.equal(b.sender.line1, '1 Test Street'); assert.equal(b.sender.email, A.email.toLowerCase());
  assert.doesNotMatch(JSON.stringify(await B.view(v.ref, v.token, A)), /1 Test Street|Test Person/, 'the private address stays private');
});

test('one parcel, one booking: no second booking, box or manual sending while it is held', async () => {
  const p = put(A, SIZE); const other = put(A, SIZE);
  const [q1, q2] = [await quote(p), await quote(p)];
  const done = await Promise.allSettled([book(q1), book(q2)]);
  assert.deepEqual(done.map((x) => x.status).sort(), ['fulfilled', 'rejected']);
  assert.equal(db.ship_bookings.all((b) => b.stored_parcel_id === p.id).length, 1);
  assert.throws(() => W.combine({ parcel_ids: [p.id, other.id], weight_g: 2400 }, boss), /booked with Kinan Ship/);
  assert.throws(() => W.sendStored(p.id, { carrier: 'X', tracking: 'Y1' }, boss), /booked with Kinan Ship/);
  assert.throws(() => S.measure(p.id, SIZE, boss), /booked with Kinan Ship/);
  assert.throws(() => W.receive({ tracking: p.tracking, weight_g: 5000, update: true }, boss), /booked with Kinan Ship/);
  await B.cancel(db.ship_bookings.find((b) => b.stored_parcel_id === p.id).id, boss);
  assert.equal((await S.forCustomer(A)).find((x) => x.id === p.id).can_ship, true, 'cancelled: free again');
});

test('measured again after the prices were shown: the old prices cannot be booked', async () => {
  const p = put(A, SIZE); const q = await quote(p);
  S.measure(p.id, { ...SIZE, weight_g: 5000 }, boss);
  await assert.rejects(book(q), (e) => e.status === 410);
  assert.equal(S.bookingOf(db.parcels.get(p.id)), null);
});

test('paid → carrier booked → label → handed over with the booking’s own tracking number', async () => {
  const p = put(A, SIZE); const v = await book(await quote(p)); const { id } = row(v);
  assert.throws(() => S.handOver(p.id, boss), /not booked yet/);
  await B.demoPay(v.ref, v.token);
  const seen = W.storage().flatMap((r) => r.parcels).find((x) => x.id === p.id).booking;
  assert.equal(seen.ref, v.ref); assert.equal(seen.status, 'paid'); assert.doesNotMatch(JSON.stringify(seen), /price|cost|payment"|Test Receiver|Test Road/);
  assert.throws(() => S.label(p.id, 0), (e) => e.status === 404);
  await B.bookManual(id, { tracking: 'RR123456789MT', label_pdf: Buffer.from('%PDF-1.4 test').toString('base64') }, boss);
  assert.match(S.label(p.id, 0).pdf.toString(), /^%PDF-/);
  const view = await B.view(v.ref, v.token, A);
  assert.match(view.status_label, /our warehouse hands/); assert.equal(view.label_available, false);
  assert.throws(() => B.label(v.ref, v.token), (e) => e.status === 404, 'the label shows the warehouse address: staff only');
  assert.equal(row(v).customer.name, 'A', 'the invoice names the customer, not the warehouse');
  assert.throws(() => W.assign(p.id, db.orders.insert({ buyer_id: A.id, status: 'paid', lines: [] }).id), /booked with Kinan Ship/);
  S.handOver(p.id, boss);
  const sent = db.parcels.get(p.id); assert.equal(sent.status, 'packed'); assert.equal(sent.sent.tracking, 'RR123456789MT'); assert.equal(sent.sent.booking, v.ref);
  assert.throws(() => S.handOver(p.id, boss), (e) => e.status === 409);
  assert.ok(!(await S.forCustomer(A)).some((x) => x.id === p.id));
});

test('a refund frees the parcel; so does a booking nobody paid, after a day', async () => {
  const p = put(A, SIZE); const v = await book(await quote(p)); await B.demoPay(v.ref, v.token);
  S.releaseUnpaid(Date.now() + 48 * 3600e3); assert.equal(row(v).status, 'paid', 'paid bookings are kept');
  await B.cancel(row(v).id, boss); assert.equal(S.bookingOf(db.parcels.get(p.id)), null);
  const v2 = await book(await quote(p));
  assert.equal(S.releaseUnpaid(), 0); assert.equal(S.releaseUnpaid(Date.now() + 25 * 3600e3), 1);
  assert.equal(row(v2).status, 'cancelled'); assert.equal(S.bookingOf(db.parcels.get(p.id)), null);
});

test('a booking sent to our warehouse is expected there, and the scan files it by itself', async () => {
  const base = { ref: 'KSTEST01', user_id: A.id, tracking: { carrier: 'DHL', numbers: ['jd 014'] }, receiver: { name: 'Test Person', line1: '1 Test Street', city: 'Valletta', country: 'MT' } };
  assert.equal(await S.expectAtWarehouse(base), 1); assert.equal(await S.expectAtWarehouse(base), 0, 'announced once');
  const p = db.parcels.find((x) => x.tracking === 'JD014'); assert.equal(p.status, 'expected'); assert.equal(p.customer_id, A.id); assert.equal(p.warehouse_key, 'malta');
  assert.throws(() => W.receive({ tracking: 'JD014', kinan_id: C.kinan_id }, boss), /another customer/);
  W.receive({ tracking: 'JD014', weight_g: 900 }, boss);
  assert.ok((await S.forCustomer(A)).some((x) => x.id === p.id));
  const named = { ...base, tracking: { carrier: 'DHL', numbers: ['JD015'] }, receiver: { ...base.receiver, line1: `1 Test Street ${C.kinan_id}` } };
  await S.expectAtWarehouse(named); assert.equal(db.parcels.find((x) => x.tracking === 'JD015').customer_id, C.id, 'the ID on the address wins');
  assert.equal(await S.expectAtWarehouse({ ...base, tracking: { carrier: 'DHL', numbers: ['JD016'] }, receiver: { ...base.receiver, line1: '9 Other Street' } }), 0);
});
