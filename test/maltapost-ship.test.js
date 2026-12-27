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

test('offers from Malta: the sum of the parcels, handed in by the sender, never one without a price', async () => {
  const q = await quotes.compare(ship(), { list: [P] });
  assert.equal(q.options.length, 1); const [o] = q.options;
  assert.equal(o.shipping_minor, 1900); assert.equal(o.duties_taxes_minor, 0); assert.equal(o.dropoff, true); assert.equal(o.door_to_door, false); assert.equal(q.door_to_door, false);
  assert.equal(o.cost_minor, undefined);
  assert.equal((await quotes.compare(ship({ from: { country: 'GB', city: 'London' }, to: { country: 'MT', city: 'Valletta' } }), { list: [P] })).options.length, 0, 'not from Malta');
});

test('a first price question without an answer is asked again, and other origins do not ask MaltaPost', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const fake = global.fetch; let asked = 0;
  t.after(() => { global.fetch = fake; });
  global.fetch = (url, opt) => { asked += 1; return asked === 1 ? new Promise(() => {}) : fake(url, opt); };
  const pending = quotes.compare(ship({ parcels: [box] }), { list: [P] });
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
  assert.equal(asked, 1); t.mock.timers.tick(5000);
  assert.equal((await pending).options.length, 1); assert.equal(asked, 2);

  // A refusal is final and is told at once
  global.fetch = async () => { asked += 1; return new Response('{}', { status: 401 }); };
  await assert.rejects(quotes.compare(ship({ parcels: [box] }), { list: [P] }), (e) => e.status === 503); assert.equal(asked, 3);

  // Nothing is asked, so MaltaPost gets no credit for an answer, and an outage of the others is said
  const down = { id: 'other', quote: async () => { throw new Error('bad response'); } };
  await assert.rejects(quotes.compare(ship({ from: { country: 'GB', city: 'London' } }), { list: [P, down] }), (e) => e.status === 503); assert.equal(asked, 3);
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

const london = { from: { country: 'MT', city: 'Valletta' }, to: { country: 'GB', city: 'London', postal_code: 'W1A 1AA' }, parcels: [box, box], goods: { value: 20.01, description: 'Shirts' } };
test('outside the EU: offered without duties, said everywhere, and accepted by the customer before paying', async () => {
  const q = await quotes.compare(london, { list: [P] }); const [o] = q.options;
  assert.equal(o.dap, true); assert.equal(o.incoterm, 'DAP'); assert.equal(o.duties_taxes_minor, 0); assert.equal(o.price_minor, 1900);
  const r = { ...receiver, phone: '+44 20 0000 0000', postal_code: 'W1A 1AA' };
  const req = { quote_id: q.quote_id, option_id: o.id, sender, receiver: r, accept_terms: true, no_prohibited: true };
  await assert.rejects(B.create(req, { id: 'buyer1' }), (e) => Boolean(e.details.accept_duties && e.details['customs.origin'] && e.details['customs.content_type']));
  const v = await B.create({ ...req, accept_duties: true, customs: { content_type: 'Gift', origin: 'cn' } }, { id: 'buyer1' });
  assert.equal(v.incoterm, 'DAP'); await B.demoPay(v.ref, v.token);
  const id = db.ship_bookings.find((x) => x.ref === v.ref).id; orders.length = 0;
  await assert.rejects(B.bookAuto(id, boss), /HS code/); assert.equal(orders.length, 0);
  await B.bookAuto(id, boss, { hs_code: '6109.10' });
  assert.deepEqual(orders.map((x) => x.contents[0].itemValue), [10.01, 10], 'together exactly the declared value');
  assert.equal(orders[0].contentType, 'Gift'); assert.equal(orders[0].contents[0].itemHSTariffNumber, '610910'); assert.equal(orders[0].contents[0].itemCountryOfOrigin, 'CN');
  assert.match(B.invoice(v.ref, v.token, 'ar').body.toString('latin1').slice(0, 5), /%PDF-/);
});

test('worldwide from Malta only; never the USA through eSellers, never a restricted country', async () => {
  const to = (country, extra) => quotes.compare({ ...london, to: { country, city: 'City' }, ...extra }, { list: [P] });
  assert.equal((await to('JP')).options.length, 1);
  assert.equal((await to('US')).options.length, 0);
  await assert.rejects(to('JP', { from: { country: 'GB', city: 'London' } }), (e) => /only from Malta/.test(e.details['to.country']));
  for (const c of ['RU', 'KP', 'IR', 'SY', 'LY']) await assert.rejects(to(c), (e) => Boolean(e.details['to.country']), c);
  const dhl = { id: 'x', quote: async () => { throw new Error('must not be asked'); } };
  assert.equal((await quotes.compare({ ...london, to: { country: 'JP', city: 'Tokyo' } }, { list: [P, dhl] })).partial, false);
  const list = require('../src/countries').postalCountries(); const codes = list.map(([c]) => c);
  assert.equal(new Set(codes).size, codes.length); for (const [c, en, ar] of list) assert.ok(en && ar && en !== c && ar !== c, c);
  const M = require('../src/services/maltapost');
  await assert.rejects(M.rates({ weight_g: 500, country: 'US' }), /sendyouritem/);
  await assert.rejects(M.rates({ weight_g: 500, country: 'RU' }), /cannot ship/);
  assert.equal(P.check({ ...receiver, country: 'AE', postal_code: '' })['receiver.postal_code'], undefined);
});
