// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* MaltaPost as a Kinan Ship carrier, and the storage / consolidation of customer parcels. MaltaPost is a local fake; all people are fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'malta-ship-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'BREVO_API_KEY', 'TELEGRAM_BOT_TOKEN', 'EU_IOSS_NUMBER', 'UK_VAT_NUMBER', 'MALTAPOST_API_URL']) delete process.env[k];
process.env.MALTAPOST_API_KEY = 'test-key';
process.env.MALTA_WAREHOUSE = JSON.stringify({ recipient: 'Test Person', line1: '1 Test Street', city: 'Valletta', postal_code: 'VLT 1000', phone: '+356 2100 0000' });
const db = require('../src/db');
const quotes = require('../src/ship/quotes');
const P = require('../src/ship/maltapostProvider');
const B = require('../src/ship/bookings');
const W = require('../src/services/warehouse');

const realFetch = global.fetch; const orders = []; let onOrder;
global.fetch = async (url, opt = {}) => {
  if (!/maltapost\.com/.test(String(url))) return realFetch(url, opt);
  if (/\/rates/.test(url)) return new Response(JSON.stringify([{ Code: 'TRK', Description: 'Tracked', Rate: 9.5 }, { Code: 'LTR', Description: 'No price' }]));
  orders.push(JSON.parse(opt.body).items[0]);
  return onOrder ? onOrder() : new Response(JSON.stringify(`TES${orders.length}`));
};
test.after(() => { global.fetch = realFetch; });
const boss = { id: 'u1', email: 'boss@example.test' };
const box = { weight_kg: 1.2, length_cm: 20, width_cm: 15, height_cm: 10 };
const ship = (extra = {}) => ({ from: { country: 'MT', city: 'Valletta' }, to: { country: 'DE', city: 'Berlin', postal_code: '10115' }, parcels: [box, box], goods: { value: 20, description: 'Shirts' }, ...extra });
const sender = { name: 'Test Sender', phone: '+356 2100 0000', email: 's@example.test', line1: '1 Test Street', postal_code: 'VLT 1000' };
const receiver = { name: 'Test Receiver', phone: '+49 30 0000000', line1: '2 Test Road', postal_code: '10115' };
async function paid(over = {}) {
  const q = await quotes.compare(ship(), { list: [P] });
  const v = await B.create({ quote_id: q.quote_id, option_id: q.options[0].id, sender, receiver: { ...receiver, ...over }, accept_terms: true, no_prohibited: true }, { id: 'buyer1' });
  await B.demoPay(v.ref, v.token);
  return { v, id: db.ship_bookings.find((x) => x.ref === v.ref).id };
}

test('offers from Malta to the EU only: the sum of the parcels, handed in by the sender, never one without a price', async () => {
  const q = await quotes.compare(ship(), { list: [P] });
  assert.equal(q.options.length, 1); const [o] = q.options;
  assert.equal(o.shipping_minor, 1900); assert.equal(o.duties_taxes_minor, 0); assert.equal(o.dropoff, true); assert.equal(o.door_to_door, false); assert.equal(q.door_to_door, false);
  assert.equal(o.cost_minor, undefined);
  assert.equal((await quotes.compare(ship({ to: { country: 'GB', city: 'London', postal_code: 'W1A 1AA' } }), { list: [P] })).options.length, 0, 'a customs border');
  assert.equal((await quotes.compare(ship({ from: { country: 'GB', city: 'London' }, to: { country: 'MT', city: 'Valletta' } }), { list: [P] })).options.length, 0, 'not from Malta');
});

test('a name or address MaltaPost would refuse is corrected before payment', async () => {
  await assert.rejects(paid({ name: 'Single' }), (e) => e.status === 400 && /first name/.test(e.details['receiver.name']));
  await assert.rejects(paid({ line1: 'x'.repeat(51) }), (e) => Boolean(e.details['receiver.line1']));
  assert.deepEqual(P.splitName('Maria Anna Test'), { first_name: 'Maria Anna', last_name: 'Test' });
});

test('a paid booking gets one work order per parcel, then the label; the customer sees everything', async () => {
  const { v, id } = await paid(); orders.length = 0;
  const [a, b] = await Promise.allSettled([B.bookAuto(id, boss), B.bookAuto(id, boss)]);
  assert.equal(a.status, 'fulfilled'); assert.equal(b.reason.status, 409); assert.equal(orders.length, 2, 'two equal parcels, two work orders');
  assert.equal(orders[0].recipientSurname, 'Receiver'); assert.equal(orders[0].totalParcelWeight, 1200); assert.equal(orders[0].contents, undefined);
  await assert.rejects(B.bookAuto(id, boss), /exists already: TES1, TES2/);
  await assert.rejects(B.cancel(id, boss), /check with the carrier/);
  await assert.rejects(B.bookManual(id, { tracking: 'RR123456789MT', label_pdf: Buffer.from('<html>').toString('base64') }, boss), /PDF/);
  await B.bookManual(id, { tracking: 'RR123456789MT', label_pdf: Buffer.from('%PDF-1.4 test').toString('base64') }, boss);
  const link = await B.view(v.ref, v.token, { id: 'someone-else' }); assert.doesNotMatch(JSON.stringify(link), /Test Receiver|Test Road|Test Sender|example\.test/);
  const seen = await B.view(v.ref, v.token, { id: 'buyer1' });
  assert.equal(seen.receiver.line1, '2 Test Road'); assert.deepEqual(seen.work_orders, ['TES1', 'TES2']); assert.equal(seen.label_available, true);
  assert.match(seen.tracking.url, /maltapost\.com.*RR123456789MT/); assert.match(seen.status_label, /post office/);
  assert.match(B.label(v.ref, v.token).pdf.toString(), /^%PDF-/);
  assert.match(B.invoice(v.ref, v.token, 'en').body.toString('latin1').slice(0, 5), /%PDF-/);
  assert.throws(() => B.label(v.ref, 'wrong'), (e) => e.status === 404);
});

test('a lost answer stops until staff checked; a refund needs the same check', async () => {
  const { id } = await paid(); orders.length = 0;
  onOrder = () => { throw new TypeError('socket closed'); };
  await assert.rejects(B.bookAuto(id, boss), /Check the eSellers website/); onOrder = null;
  await assert.rejects(B.bookAuto(id, boss), /last try got no answer/); assert.equal(orders.length, 1);
  await assert.rejects(B.cancel(id, boss), /check with the carrier/);
  await B.bookAuto(id, boss, { again: true }); assert.equal(orders.length, 3);
  assert.equal((await B.cancel(id, boss, '', { checkedCarrier: true })).status, 'refunded');
});

test('MALTA_WAREHOUSE is a warehouse, closed to customers until an admin opens it', async () => {
  const C = require('../src/services/customerWarehouses');
  const m = (await C.staffList()).find((w) => w.key === 'malta'); assert.equal(m.name, 'KINAN Malta'); assert.equal(m.open, false);
  assert.equal((await C.addressesFor('KN1')).length, 0);
});

test('stored parcels of one customer share a box; others, other warehouses and boxed ones cannot', () => {
  const user = (n) => db.users.insert({ name: n, role: 'buyer', email: `${n}@example.test`, status: 'active', kinan_id: `KN${n}` }).id;
  const put = (tracking, customer_id, more = {}) => db.parcels.insert({ tracking, order_id: null, unmatched: true, status: 'received', customer_id, kinan_id: 'KN', warehouse_key: 'malta', warehouse_name: 'KINAN Malta', ...more }).id;
  const [a, b] = [user('a'), user('b')]; const [p1, p2, p3, p4] = [put('P1', a), put('P2', a), put('P3', b), put('P4', a, { warehouse_key: 'nss' })];
  assert.throws(() => W.combine({ parcel_ids: [p1, p1], weight_g: 5 }, boss), /at least 2/);
  assert.throws(() => W.combine({ parcel_ids: [p1, p3], weight_g: 5 }, boss), /one customer/);
  assert.throws(() => W.combine({ parcel_ids: [p1, p4], weight_g: 5 }, boss), /same warehouse/);
  const kb = W.combine({ parcel_ids: [p1, p2], weight_g: 900, location: 'M-1' }, boss);
  assert.match(kb.tracking, /^KB[0-9A-F]{8}$/); assert.equal(db.parcels.get(p1).box_id, kb.id);
  assert.throws(() => W.combine({ parcel_ids: [p1, p2], weight_g: 900 }, boss), /no longer in storage/);
  const row = W.storage().find((r) => r.recipient === 'a' && r.warehouse_name === 'KINAN Malta' && r.parcels.some((p) => p.id === kb.id));
  assert.equal(row.parcels.find((p) => p.id === kb.id).combined, 2);
  assert.throws(() => W.sendStored(kb.id, { carrier: 'MaltaPost' }, boss), /required/);
  W.sendStored(kb.id, { carrier: 'MaltaPost', tracking: 'rr 1 mt' }, boss);
  assert.equal(db.parcels.get(kb.id).sent.tracking, 'RR1MT');
  assert.ok(!W.storage().some((r) => r.parcels.some((p) => p.id === kb.id)));
});
