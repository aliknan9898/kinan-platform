// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship: the optional street, state and HS customs code reach the carriers, the booking and the invoice, and never
   the logs. No network; fake keys. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-address-'));
process.env.TAOBAO_APP_KEY = '';
for (const k of ['KINAN_SHIP_MODE', 'EASYPOST_API_KEY', 'DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_TEST', 'STRIPE_SECRET_KEY']) delete process.env[k];

const db = require('../src/db');
const ship = require('../src/ship/quotes');
const bookings = require('../src/ship/bookings');
const ep = require('../src/ship/easypostProvider');
const dhl = require('../src/ship/dhlProvider');
const aramex = require('../src/ship/aramexProvider');
const realFetch = global.fetch;
test.afterEach(() => { global.fetch = realFetch; });

const parcel = { weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 };
const body = (x = {}) => ({
  from: { country: 'GB', city: 'London', postal_code: 'NW1 2DB', line1: ' 96  Euston Road ' },
  to: { country: 'US', city: 'New York', postal_code: '10001', region: 'ny', line1: '421 8th Avenue' },
  parcels: [parcel], goods: { value: 60, description: 'Books', items: 1, hs_code: '4901.99' }, ...x
});
const details = (b) => { try { ship.parseShipment(b); return {}; } catch (e) { assert.equal(e.status, 400); return e.details; } };
const goods = (hs_code) => body({ goods: { value: 60, description: 'Books', hs_code } });
async function sent(provider, env, answer = {}) {
  const old = {}; for (const k of Object.keys(env)) { old[k] = process.env[k]; process.env[k] = env[k]; }
  let out;
  global.fetch = async (url, o) => { out = JSON.parse(o.body); return { ok: true, status: 200, text: async () => JSON.stringify(answer) }; };
  try { await provider.quote(ship.parseShipment(body())); } finally { for (const k of Object.keys(env)) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; } }
  return out;
}
const EP = { EASYPOST_API_KEY: 'EZTK_fake' };
const DHL = { DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '123456789' };
const ARAMEX = { ARAMEX_USERNAME: 'u', ARAMEX_PASSWORD: 'p', ARAMEX_ACCOUNT: '1', ARAMEX_PIN: '2' };

test('street, state and HS code are optional and cleaned', () => {
  const s = ship.parseShipment(body());
  assert.equal(s.from.line1, '96 Euston Road');
  assert.equal(s.to.region, 'NY');
  assert.equal(s.goods.hs_code, '490199');
  const bare = ship.parseShipment(body({ from: { country: 'GB', city: 'London', line1: ' ', region: 'XX1' }, goods: { value: 60, description: 'Books', hs_code: '' } }));
  assert.deepEqual(bare.from, { country: 'GB', city: 'London', postal_code: '' }, 'a state is ignored where addresses have none');
  assert.ok(!('hs_code' in bare.goods));
});

test('a wrong street, state or HS code is refused with a message on its own field', () => {
  for (const ok of ['610910', '6109.10', '6109 10 00', '6109100010', 610910, ' 0901.21 ']) assert.deepEqual(details(goods(ok)), {}, String(ok));
  for (const bad of ['6109', '61091', '6109101', '990000', '000000', '770000', 'shirts', '6109-10', '61091000100', true, {}, ['610910']]) assert.deepEqual(Object.keys(details(goods(bad))), ['goods.hs_code'], String(bad));
  assert.deepEqual(Object.keys(details(body({ to: { country: 'US', city: 'New York', region: 'New York', line1: 'x' } }))).sort(), ['to.line1', 'to.region']);
});

test('the price does not depend on the HS code: duties stay an estimate', async () => {
  const list = [{ id: 'x', quote: async () => [{ code: 'a', carrier: 'A', service: 'S', cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 2, pickup: true, ddp: true }] }];
  const a = await ship.compareInternal(body(), { list }); const b = await ship.compareInternal(goods(''), { list });
  assert.equal(a.options[0].price_minor, b.options[0].price_minor);
});

test('EasyPost, DHL and Aramex receive the full address; EasyPost also the HS code and a product identifier', async () => {
  const { order } = await sent(ep, EP, { rates: [] });
  assert.deepEqual(order.from_address, { street1: '96 Euston Road', city: 'London', zip: 'NW1 2DB', country: 'GB' });
  assert.deepEqual([order.to_address.street1, order.to_address.state], ['421 8th Avenue', 'NY']);
  assert.equal(order.customs_info.customs_items[0].hs_tariff_number, '490199');
  assert.ok(order.customs_info.customs_items[0].code, 'DHL eCommerce refuses a customs item without a product identifier');
  const d = (await sent(dhl, DHL, { products: [] })).customerDetails;
  assert.equal(d.shipperDetails.addressLine1, '96 Euston Road');
  assert.deepEqual([d.receiverDetails.addressLine1, d.receiverDetails.provinceCode], ['421 8th Avenue', 'NY']);
  const a = await sent(aramex, ARAMEX);
  assert.deepEqual([a.OriginAddress.Line1, a.DestinationAddress.Line1, a.DestinationAddress.StateOrProvinceCode], ['96 Euston Road', '421 8th Avenue', 'NY']);
});

test('a carrier that repeats the street in its message does not put it in the logs', async () => {
  const logs = []; const warn = console.warn; console.warn = (...x) => logs.push(x.join(' '));
  const old = process.env.EASYPOST_API_KEY; process.env.EASYPOST_API_KEY = 'EZTK_fake';
  try {
    global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ rates: [], messages: [{ carrier: 'UPS', message: 'No match for 421 8TH AVENUE (US)' }] }) });
    await ep.quote(ship.parseShipment(body()));
    const ok = { id: 'ok', quote: async () => [] }; const bad = { id: 'bad', quote: async () => { throw new Error('bad address 96 Euston Road'); } };
    await ship.compareInternal(body(), { list: [ok, bad] });
  } finally { console.warn = warn; if (old === undefined) delete process.env.EASYPOST_API_KEY; else process.env.EASYPOST_API_KEY = old; }
  assert.equal(logs.length, 2);
  assert.ok(!/8th avenue|euston/i.test(logs.join('\n')), logs.join('\n'));
  assert.match(logs.join('\n'), /\[street\]/);
});

test('the state and the HS code reach the booking, the DHL shipment, the label order and the invoice', async () => {
  process.env.KINAN_SHIP_MODE = 'demo';
  try {
    const q = await ship.compare(body());
    const person = { name: 'Test Person', phone: '+44 7700 900000', email: 'person@example.com', line1: '1 Test Street' };
    const r = await bookings.create({ quote_id: q.quote_id, option_id: q.options[0].id, sender: person, receiver: person, accept_terms: true, no_prohibited: true });
    const b = db.ship_bookings.find((x) => x.ref === r.ref);
    assert.equal(b.receiver.region, 'NY'); assert.ok(!('region' in b.sender));
    assert.equal(b.receiver.line1, '1 Test Street', 'the booking address wins over the one used for the prices');
    process.env.DHL_ACCOUNT = '123456789';
    const s = dhl.shipmentBody({ ...b, option: { ...b.option, id: 'dhl:P' } });
    assert.equal(s.customerDetails.receiverDetails.postalAddress.provinceCode, 'NY');
    assert.deepEqual(s.content.exportDeclaration.lineItems[0].commodityCodes, [{ typeCode: 'outbound', value: '490199' }, { typeCode: 'inbound', value: '490199' }]);
    let order; process.env.EASYPOST_API_KEY = 'EZTK_fake';
    global.fetch = async (url, o) => { order = JSON.parse(o.body).order; return { ok: true, status: 200, text: async () => '{}' }; };
    await ep.createOrder(b);
    assert.equal(order.to_address.state, 'NY');
    assert.equal(order.customs_info.customs_items[0].hs_tariff_number, '490199');
    await bookings.demoPay(r.ref, r.token);
    assert.equal(bookings.invoice(r.ref, r.token, 'ar').lang, 'ar');
    assert.equal(bookings.invoice(r.ref, r.token, 'en').lang, 'en');
  } finally { for (const k of ['KINAN_SHIP_MODE', 'DHL_ACCOUNT', 'EASYPOST_API_KEY']) delete process.env[k]; }
});

test('street fields follow the direction of what is typed, so "96 Euston Road" is not reversed on the Arabic page', () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/ship.html'), 'utf8');
  const fields = html.match(/<input name="(?:from|to|sender|receiver)\.line[12]"[^>]*>/g);
  assert.equal(fields.length, 6);
  for (const x of fields) assert.match(x, /dir="auto"/);
});
