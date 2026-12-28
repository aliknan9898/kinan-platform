// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship bookings (src/ship/bookings.js): quote lock, booking, payment (demo here; Stripe in ship-booking-stripe.test.js),
   staff carrier booking, delivery, cancellation and refund. No network. All people and addresses are fake test data. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-book-'));
for (const k of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'EASYPOST_API_KEY', 'EASYPOST_LABELS', 'DHL_API_KEY', 'ARAMEX_USERNAME', 'EU_IOSS_NUMBER', 'UK_VAT_NUMBER', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];
Object.assign(process.env, { KINAN_SHIP_MODE: 'demo', PUBLIC_BASE_URL: 'https://kinan.example', ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });

const db = require('../src/db');
const auth = require('../src/auth');
const B = require('../src/ship/bookings');
const { server } = require('../src/server');
let base; let boss;
const realFetch = global.fetch;
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = (await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json()).token;
});
test.after(() => server.close());
async function api(method, p, body, token) {
  const res = await realFetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j, headers: res.headers };
}

const SHIPMENT = { from: { country: 'GB', city: 'London', postal_code: 'W1A 1AA' }, to: { country: 'MT', city: 'Valletta' }, parcels: [{ weight_kg: 3, length_cm: 30, width_cm: 20, height_cm: 15 }], goods: { value: 80, description: 'Cotton T-shirts', items: 1 } };
const SENDER = { name: 'Test Sender', phone: '+44 7700 900000', email: 'sender@example.com', line1: '1 Test Street', postal_code: 'W1A1AA' };
const RECEIVER = { name: 'Test Receiver', phone: '+356 2100 0000', line1: '2 Test Road', postal_code: 'VLT 1000' };
async function quote() { const q = await api('POST', '/api/ship/quotes', SHIPMENT); assert.equal(q.status, 200, JSON.stringify(q.body)); return q.body; }
const book = (q, extra = {}) => api('POST', '/api/ship/bookings', { quote_id: q.quote_id, option_id: q.options[0].id, sender: SENDER, receiver: RECEIVER, accept_terms: true, no_prohibited: true, ...extra });

test('a comparison is locked for 30 minutes and offers can only be booked from it', async () => {
  const q = await quote();
  assert.match(q.quote_id, /^shq_/); assert.ok(q.expires_at - Date.now() > 29 * 60e3);
  const stored = db.ship_quotes.get(q.quote_id);
  assert.equal(stored.options[0].price_minor, q.options[0].price_minor);
  assert.equal((await book(q, { option_id: 'demo:nope' })).status, 400, 'an offer that was not shown');
  assert.equal((await book({ ...q, quote_id: 'shq_missing' })).status, 410);
  db.ship_quotes.update(q.quote_id, { expires_at: Date.now() - 1 });
  assert.equal((await book(q)).status, 410, 'expired prices');
});

test('booking details are checked field by field; terms and prohibited goods must be confirmed', async () => {
  const q = await quote();
  const r = await api('POST', '/api/ship/bookings', { quote_id: q.quote_id, option_id: q.options[0].id, sender: { name: 'x', phone: 'abc', email: 'no', line1: '' , postal_code: 'ZZ1' }, receiver: {} });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.details).sort(), ['accept_terms', 'no_prohibited', 'receiver.line1', 'receiver.name', 'receiver.phone', 'sender.email', 'sender.line1', 'sender.name', 'sender.phone', 'sender.postal_code']);
  assert.ok(db.ship_quotes.get(q.quote_id), 'a refused booking keeps the quote');
});

test('demo flow: book → pay → staff book the carrier → delivered; the customer link shows no personal data', async () => {
  const q = await quote();
  const r = await book(q, { price_minor: 1 }); // a price in the request is ignored
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { ref, token } = r.body;
  assert.match(ref, /^KS[A-F0-9]{8}$/); assert.ok(token.length >= 30);
  assert.equal(r.body.status, 'pending_payment'); assert.equal(r.body.demo_payment, true);
  assert.equal(r.body.price_minor, q.options[0].price_minor);
  assert.equal(r.body.incoterm, 'DDP'); assert.equal(r.body.door_to_door, true);
  assert.ok(!db.ship_quotes.get(q.quote_id), 'one booking per comparison');
  assert.equal((await book(q)).status, 410);
  const stored = db.ship_bookings.find((b) => b.ref === ref);
  assert.ok(!JSON.stringify(stored).includes(token), 'only the token hash is stored');
  assert.equal(stored.receiver.postal_code, 'VLT 1000'); assert.equal(stored.sender.city, 'London');

  for (const [t, refx] of [['wrong', ref], [token, 'KS00000000'], [token, 'nope']]) assert.equal((await api('GET', `/api/ship/bookings/${refx}?t=${t}`)).status, 404);
  const v = await api('GET', `/api/ship/bookings/${ref}?t=${encodeURIComponent(token)}`);
  assert.equal(v.status, 200);
  const s = JSON.stringify(v.body);
  for (const secret of ['Test Sender', 'Test Receiver', '7700', 'Test Street', 'sender@example.com']) assert.ok(!s.includes(secret), secret);

  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/book`, { tracking: '1Z999AA10123456784' }, boss)).status, 409, 'not paid yet');
  const paid = await api('POST', `/api/ship/bookings/${ref}/demo-pay`, { t: token });
  assert.equal(paid.body.status, 'paid');
  assert.equal((await api('POST', `/api/ship/bookings/${ref}/demo-pay`, { t: token })).body.status, 'paid', 'twice is harmless');

  assert.equal((await api('GET', '/api/admin/ship/bookings')).status, 401);
  const list = (await api('GET', '/api/admin/ship/bookings?status=paid', null, boss)).body.bookings;
  assert.ok(list.some((b) => b.ref === ref && b.sender.name === 'Test Sender' && !('token_hash' in b)));
  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/book`, {}, boss)).status, 400);
  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/book`, { tracking: '1Z999AA10123456784', label_url: 'http://x' }, boss)).status, 400, 'https labels only');
  const booked = await api('POST', `/api/admin/ship/bookings/${stored.id}/book`, { tracking: '1Z 999AA1 0123456784', label_url: 'https://labels.example/l.pdf', cost_minor: 1500 }, boss);
  assert.equal(booked.status, 200, JSON.stringify(booked.body));
  assert.deepEqual(booked.body.tracking.numbers, ['1Z999AA10123456784']);
  assert.equal(booked.body.carrier_cost_minor, 1500);
  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/cancel`, {}, boss)).status, 409, 'the carrier is booked: no refund here');

  const cv = (await api('GET', `/api/ship/bookings/${ref}?t=${encodeURIComponent(token)}`)).body;
  assert.equal(cv.status, 'booked'); assert.equal(cv.label_available, true);
  assert.equal(cv.tracking.numbers[0], '1Z999AA10123456784');
  const lab = await api('GET', `/api/ship/bookings/${ref}/label?t=${encodeURIComponent(token)}`);
  assert.equal(lab.status, 302); assert.equal(lab.headers.get('location'), 'https://labels.example/l.pdf');
  assert.equal((await api('GET', `/api/ship/bookings/${ref}/label?t=bad`)).status, 404);

  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/delivered`, {}, boss)).body.status, 'delivered');
  assert.equal((await api('POST', `/api/admin/ship/bookings/${stored.id}/delivered`, {}, boss)).status, 409);
  assert.deepEqual(db.ship_bookings.get(stored.id).events.map((e) => e.status), ['pending_payment', 'paid', 'booked', 'delivered']);
});

test('cancel: unpaid → cancelled; paid → refunded once; a booking in progress cannot be cancelled', async () => {
  const a = (await book(await quote())).body;
  const ida = db.ship_bookings.find((b) => b.ref === a.ref).id;
  assert.equal((await api('POST', `/api/admin/ship/bookings/${ida}/cancel`, { reason: 'customer asked' }, boss)).body.status, 'cancelled');
  assert.equal((await api('POST', `/api/ship/bookings/${a.ref}/demo-pay`, { t: a.token })).body.status, 'cancelled', 'a cancelled booking cannot be paid');

  const b = (await book(await quote())).body;
  await api('POST', `/api/ship/bookings/${b.ref}/demo-pay`, { t: b.token });
  const idb = db.ship_bookings.find((x) => x.ref === b.ref).id;
  const out = await api('POST', `/api/admin/ship/bookings/${idb}/cancel`, {}, boss);
  assert.equal(out.body.status, 'refunded');
  assert.equal((await api('POST', `/api/admin/ship/bookings/${idb}/cancel`, {}, boss)).status, 409, 'never refunded twice');

  db.ship_bookings.update(idb, { status: 'attention', purchase_unclear: true });
  assert.equal((await api('POST', `/api/admin/ship/bookings/${idb}/cancel`, {}, boss)).status, 409, 'a failed label purchase must be checked first');
});

test('bookings are closed to customers while Kinan Ship is closed', async () => {
  const prev = process.env.KINAN_SHIP_MODE; delete process.env.KINAN_SHIP_MODE;
  try {
    assert.equal((await api('POST', '/api/ship/bookings', {})).status, 404);
    assert.equal((await api('GET', '/api/ship/bookings/KS00000000?t=x')).status, 404);
  } finally { process.env.KINAN_SHIP_MODE = prev; }
});

test('EasyPost automatic booking: off without EASYPOST_LABELS, stops when the price rose, buys once otherwise', async () => {
  const q = await quote();
  const r = (await book(q)).body; await api('POST', `/api/ship/bookings/${r.ref}/demo-pay`, { t: r.token });
  const id = db.ship_bookings.find((x) => x.ref === r.ref).id;
  // Pretend the quote was an EasyPost FedEx offer
  db.ship_bookings.update(id, (b) => ({ ...b, option: { ...b.option, id: 'easypost:FedEx-INTERNATIONAL_PRIORITY', carrier: 'FedEx', cost_minor: 4000 } }));
  assert.equal((await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss)).status, 409, 'labels switched off');

  process.env.EASYPOST_API_KEY = 'EZTK_fake'; process.env.EASYPOST_LABELS = '1';
  const calls = [];
  let price = '46.00'; let currency = 'EUR';
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.hostname !== 'api.easypost.com') return realFetch(url, opts);
    calls.push(u.pathname);
    const body = JSON.parse(opts.body);
    if (u.pathname === '/v2/orders') {
      assert.equal(body.order.from_address.street1, '1 Test Street'); assert.equal(body.order.to_address.name, 'Test Receiver');
      assert.deepEqual(body.order.shipments.map((x) => x.options), body.order.shipments.map(() => ({ incoterm: 'DDP' }))); assert.ok(body.order.shipments.length >= 1);
      return { ok: true, status: 200, text: async () => JSON.stringify({ id: 'order_test123', rates: [{ carrier: 'FedEx', service: 'INTERNATIONAL_PRIORITY', rate: price, currency, incoterm: 'DDP' }] }) };
    }
    assert.deepEqual(body, { carrier: 'FedEx', service: 'INTERNATIONAL_PRIORITY' });
    return { ok: true, status: 200, text: async () => JSON.stringify({ shipments: [{ tracking_code: '794600000000', postage_label: { label_url: 'https://easypost-files.example/l.png' } }] }) };
  };
  try {
    const rose = await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss);
    assert.equal(rose.status, 409, '€46 > €40 + 10%');
    assert.equal(db.ship_bookings.get(id).status, 'attention');
    assert.deepEqual(calls, ['/v2/orders'], 'nothing bought');

    db.ship_bookings.update(id, { status: 'paid' }); price = '300.00'; currency = 'HKD'; calls.length = 0;
    assert.equal((await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss)).status, 409, 'no exchange rate: not comparable with the quote');
    assert.equal(db.ship_bookings.get(id).status, 'attention'); assert.deepEqual(calls, ['/v2/orders'], 'nothing bought');

    db.ship_bookings.update(id, { status: 'paid' }); price = '43.50'; currency = 'EUR'; calls.length = 0;
    const ok = await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.deepEqual([ok.body.status, ok.body.tracking.numbers, ok.body.carrier_cost_minor, ok.body.label_urls], ['booked', ['794600000000'], 4350, ['https://easypost-files.example/l.png']]);
    assert.deepEqual(calls, ['/v2/orders', '/v2/orders/order_test123/buy']);
    assert.equal((await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss)).status, 409, 'never bought twice');
  } finally { global.fetch = realFetch; delete process.env.EASYPOST_API_KEY; delete process.env.EASYPOST_LABELS; }
});

test('DHL automatic booking: DDP, collection from the sender, label + customs invoice stored, price checked first, never twice', async () => {
  const q = await quote();
  const r = (await book(q)).body; await api('POST', `/api/ship/bookings/${r.ref}/demo-pay`, { t: r.token });
  const id = db.ship_bookings.find((x) => x.ref === r.ref).id;
  db.ship_bookings.update(id, (b) => ({ ...b, option: { ...b.option, id: 'dhl:P', carrier: 'DHL Express', service: 'EXPRESS WORLDWIDE', cost_minor: 4000 } }));
  assert.equal((await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss)).status, 409, 'DHL booking switched off');

  Object.assign(process.env, { DHL_API_KEY: 'k_fake', DHL_API_SECRET: 's_fake', DHL_ACCOUNT: '950000000', DHL_TEST: '1', DHL_LABELS: '1' });
  const calls = []; let price = 46; let sent;
  const pdf = Buffer.from('%PDF-1.4 fake label').toString('base64'); const inv = Buffer.from('%PDF-1.4 fake invoice').toString('base64');
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.hostname !== 'express.api.dhl.com') return realFetch(url, opts);
    assert.ok(u.pathname.startsWith('/mydhlapi/test/'), 'test environment');
    assert.match(opts.headers.Authorization, /^Basic /);
    calls.push(u.pathname.replace('/mydhlapi/test', ''));
    const body = JSON.parse(opts.body);
    if (u.pathname.endsWith('/rates')) return { ok: true, status: 200, text: async () => JSON.stringify({ products: [{ productCode: 'P', productName: 'EXPRESS WORLDWIDE', totalPrice: [{ currencyType: 'BILLC', price, priceCurrency: 'EUR' }], detailedPriceBreakdown: [{ currencyType: 'BILLC', breakdown: [{ name: 'DUTY TAX PAID', serviceCode: 'DD', price: 15 }] }], deliveryCapabilities: { totalTransitDays: 2 } }] }) };
    sent = body;
    return { ok: true, status: 201, text: async () => JSON.stringify({ shipmentTrackingNumber: '1234567890', dispatchConfirmationNumbers: ['PRG201216000123'], shipmentCharges: [{ currencyType: 'BILLC', price: 43.5, priceCurrency: 'EUR' }], documents: [{ typeCode: 'label', imageFormat: 'PDF', content: pdf }, { typeCode: 'invoice', imageFormat: 'PDF', content: inv }] }) };
  };
  try {
    const rose = await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss);
    assert.equal(rose.status, 409, '€46 > €40 + 10%');
    assert.equal(db.ship_bookings.get(id).status, 'attention');
    assert.deepEqual(calls, ['/rates'], 'nothing booked');

    db.ship_bookings.update(id, { status: 'paid' }); price = 43.5; calls.length = 0;
    const ok = await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.deepEqual(calls, ['/rates', '/shipments']);
    assert.deepEqual([ok.body.status, ok.body.tracking.numbers, ok.body.carrier_cost_minor, ok.body.pickup.confirmation, ok.body.booked_via], ['booked', ['1234567890'], 4350, 'PRG201216000123', 'dhl']);
    // What DHL was asked: product, DDP, a collection, full addresses, customs for GB → MT, label + commercial invoice
    assert.equal(sent.productCode, 'P');
    assert.deepEqual(sent.valueAddedServices, [{ serviceCode: 'DD' }]);
    assert.equal(sent.pickup.isRequested, true);
    assert.equal(sent.content.incoterm, 'DDP');
    assert.equal(sent.customerDetails.shipperDetails.postalAddress.addressLine1, '1 Test Street');
    assert.equal(sent.customerDetails.receiverDetails.contactInformation.fullName, 'Test Receiver');
    assert.equal(sent.content.exportDeclaration.lineItems[0].price, 80);
    assert.deepEqual(sent.outputImageProperties.imageOptions.map((o) => o.typeCode), ['label', 'invoice']);
    assert.match(sent.plannedShippingDateAndTime, /^\d{4}-\d\d-\d\dT10:00:00GMT\+00:00$/);
    assert.equal((await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss)).status, 409, 'never booked twice');

    // The label is served from the stored PDF (customer with token, staff); the customs invoice to staff only
    const lab = await realFetch(`${base}/api/ship/bookings/${r.ref}/label?t=${encodeURIComponent(r.token)}`);
    assert.equal(lab.status, 200); assert.equal(lab.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await lab.arrayBuffer()).toString(), '%PDF-1.4 fake label');
    assert.equal((await realFetch(`${base}/api/ship/bookings/${r.ref}/label?t=wrong`)).status, 404);
    const ci = await realFetch(`${base}/api/admin/ship/bookings/${id}/customs-invoice`, { headers: { Authorization: `Bearer ${boss}` } });
    assert.equal(Buffer.from(await ci.arrayBuffer()).toString(), '%PDF-1.4 fake invoice');
    assert.equal((await realFetch(`${base}/api/admin/ship/bookings/${id}/customs-invoice`)).status, 401);
    const v = (await api('GET', `/api/ship/bookings/${r.ref}?t=${encodeURIComponent(r.token)}`)).body;
    assert.deepEqual([v.label_available, v.pickup.confirmation, v.tracking.numbers[0]], [true, 'PRG201216000123', '1234567890']);
    assert.ok(!JSON.stringify((await api('GET', '/api/admin/ship/bookings', null, boss)).body).includes(pdf), 'documents are not in the bookings list');
  } finally { global.fetch = realFetch; for (const k of ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_TEST', 'DHL_LABELS']) delete process.env[k]; }
});

test('DHL booking failure: marked for attention as unclear; cancel needs a check with the carrier first', async () => {
  const q = await quote();
  const r = (await book(q)).body; await api('POST', `/api/ship/bookings/${r.ref}/demo-pay`, { t: r.token });
  const id = db.ship_bookings.find((x) => x.ref === r.ref).id;
  db.ship_bookings.update(id, (b) => ({ ...b, option: { ...b.option, id: 'dhl:P', carrier: 'DHL Express', cost_minor: 4000 } }));
  Object.assign(process.env, { DHL_API_KEY: 'k_fake', DHL_API_SECRET: 's_fake', DHL_ACCOUNT: '950000000', DHL_LABELS: '1' });
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.hostname !== 'express.api.dhl.com') return realFetch(url, opts);
    if (u.pathname.endsWith('/rates')) return { ok: true, status: 200, text: async () => JSON.stringify({ products: [{ productCode: 'P', productName: 'X', totalPrice: [{ price: 40, priceCurrency: 'EUR' }], detailedPriceBreakdown: [{ currencyType: 'BILLC', breakdown: [{ name: 'DUTY TAX PAID', serviceCode: 'DD', price: 15 }] }], deliveryCapabilities: { totalTransitDays: 2 } }] }) };
    return { ok: false, status: 400, text: async () => JSON.stringify({ title: 'Bad request', detail: 'Postal code invalid for MT' }) };
  };
  try {
    const res = await api('POST', `/api/admin/ship/bookings/${id}/book`, { auto: true }, boss);
    assert.equal(res.status, 502);
    assert.match(res.body.error, /Postal code invalid for MT/, 'DHL says why');
    const b = db.ship_bookings.get(id);
    assert.deepEqual([b.status, b.purchase_unclear, b.buying], ['attention', true, null]);
    const c = await api('POST', `/api/admin/ship/bookings/${id}/cancel`, {}, boss);
    assert.equal(c.status, 409); assert.match(c.body.error, /check with the carrier/);
  } finally { global.fetch = realFetch; for (const k of ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_LABELS']) delete process.env[k]; }
});

test('live DHL tracking: shown on the booking page, cached for 2 hours, daily cap, delivered moves the booking', async () => {
  const T = require('../src/ship/dhlTracking');
  const q = await quote();
  const r = (await book(q)).body; await api('POST', `/api/ship/bookings/${r.ref}/demo-pay`, { t: r.token });
  const id = db.ship_bookings.find((x) => x.ref === r.ref).id;
  db.ship_bookings.update(id, (b) => ({ ...b, option: { ...b.option, id: 'dhl:P', carrier: 'DHL Express' } }));
  const booked = await api('POST', `/api/admin/ship/bookings/${id}/book`, { tracking: '1234567890' }, boss);
  assert.equal(booked.status, 200, JSON.stringify(booked.body));
  const view = () => api('GET', `/api/ship/bookings/${r.ref}?t=${encodeURIComponent(r.token)}`);
  assert.equal((await view()).body.track, null, 'no tracking key: the carrier link only');

  process.env.DHL_TRACKING_API_KEY = 'trk_fake'; T._resetUsage();
  let calls = 0; let status = 'transit';
  global.fetch = async (url, opts) => {
    const u = new URL(url);
    if (u.hostname !== 'api-eu.dhl.com') return realFetch(url, opts);
    calls += 1;
    assert.equal(opts.headers['DHL-API-Key'], 'trk_fake');
    assert.equal(u.searchParams.get('trackingNumber'), '1234567890');
    return { ok: true, status: 200, text: async () => JSON.stringify({ shipments: [{ id: '1234567890', status: { statusCode: status }, events: [
      { timestamp: '2026-12-16T09:00:00Z', description: 'Shipment picked up', location: { address: { addressLocality: 'London', countryCode: 'GB' } } },
      { timestamp: '2026-12-17T08:00:00Z', description: 'Arrived at DHL facility', location: { address: { addressLocality: 'Leipzig', countryCode: 'DE' } } }
    ] }] }) };
  };
  try {
    const v = (await view()).body;
    assert.equal(v.track.stage, 'in_transit');
    assert.deepEqual(v.track.events.map((e) => e.text), ['Arrived at DHL facility', 'Shipment picked up'], 'newest first');
    assert.equal(v.track.events[0].place, 'Leipzig, DE');
    await view(); assert.equal(calls, 1, 'cached for 2 hours');

    status = 'delivered';
    db.ship_bookings.update(id, (b) => ({ ...b, track: { ...b.track, at: Date.now() - T.REFRESH_MS - 1 } }));
    // The hourly job picks up every booked DHL parcel that is due (here also the one booked in the DHL test above)
    for (const b of db.ship_bookings.all((x) => x.id !== id && x.status === 'booked')) db.ship_bookings.update(b.id, { track: { stage: 'in_transit', events: [], at: Date.now() } });
    assert.equal(await T.refreshDue(), 1);
    assert.equal(db.ship_bookings.get(id).status, 'delivered', 'DHL said delivered');
    assert.equal(calls, 2);

    process.env.DHL_TRACKING_DAILY = '2';
    db.ship_bookings.update(id, (b) => ({ ...b, status: 'booked', track: { ...b.track, at: 0 } }));
    await T.refresh(db.ship_bookings.get(id));
    assert.equal(calls, 2, 'daily cap reached: no call');
  } finally { global.fetch = realFetch; delete process.env.DHL_TRACKING_API_KEY; delete process.env.DHL_TRACKING_DAILY; }
});

test('a booking cannot be made from a staff price check or by guessing ids', async () => {
  assert.equal(B.QUOTE_TTL_MS, 30 * 60e3);
  assert.equal((await api('POST', '/api/ship/bookings', { quote_id: '../x', option_id: 'demo:express' })).status, 410);
  assert.equal((await api('POST', '/api/ship/bookings', null)).status, 410);
});

test('invoice PDF: only after payment, only with the token (or for admins); demo invoices carry no stamp', async () => {
  const q = await quote();
  const { ref, token } = (await book(q, { lang: 'ar' })).body;
  assert.equal(db.ship_bookings.find((b) => b.ref === ref).lang, 'ar', 'the booking keeps the customer language');
  const stored = db.ship_bookings.find((b) => b.ref === ref);
  const inv = (t) => realFetch(`${base}/api/ship/bookings/${ref}/invoice?t=${encodeURIComponent(t)}`);
  assert.equal((await inv(token)).status, 409, 'not paid yet');
  assert.equal((await api('GET', `/api/ship/bookings/${ref}?t=${encodeURIComponent(token)}`)).body.invoice_available, false);
  const mails = db.mail ? db.mail.all().length : 0;
  await api('POST', `/api/ship/bookings/${ref}/demo-pay`, { t: token });
  assert.equal((await api('GET', `/api/ship/bookings/${ref}?t=${encodeURIComponent(token)}`)).body.invoice_available, true);

  assert.equal((await inv('wrong')).status, 404);
  const res = await inv(token);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.match(res.headers.get('content-disposition'), /attachment; filename="Kinan-Ship-invoice-KSI-\d{4}-[A-F0-9]{8}-ar\.pdf"/, 'booked in Arabic');
  const enRes = await realFetch(`${base}/api/ship/bookings/${ref}/invoice?t=${encodeURIComponent(token)}&lang=en`);
  assert.match(enRes.headers.get('content-disposition'), /KSI-\d{4}-[A-F0-9]{8}\.pdf"/, 'the page language wins');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const pdf = Buffer.from(await res.arrayBuffer());
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal((pdf.toString('latin1').match(/\/Subtype \/Image/g) || []).length, 1, 'logo only: a demo payment is never stamped');

  assert.equal((await realFetch(`${base}/api/admin/ship/bookings/${stored.id}/invoice`)).status, 401);
  const adm = await realFetch(`${base}/api/admin/ship/bookings/${stored.id}/invoice`, { headers: { Authorization: `Bearer ${boss}` } });
  assert.equal(adm.status, 200);
  assert.equal((await api('GET', '/api/admin/ship/bookings', null, boss)).body.bookings.find((b) => b.ref === ref).invoice_available, true);
  if (db.mail) assert.ok(db.mail.all().length >= mails, 'payment mail attempted (sent only when mail is configured)');
});

test('invoice content: the registered company stamp appears only on a real card payment', () => {
  const inv = require('../src/ship/invoice');
  const base0 = db.ship_bookings.all((b) => b.payment && b.payment.paid_at)[0];
  assert.ok(base0);
  const real = { ...base0, demo: false, payment: { provider: 'stripe', mode: 'live', intent_id: 'pi_test', paid_at: base0.payment.paid_at } };
  assert.equal(inv.stampAllowed(base0), false);
  assert.equal(inv.stampAllowed(real), true);
  const pdf = inv.invoicePdf(real);
  assert.equal((pdf.body.toString('latin1').match(/\/Subtype \/Image/g) || []).length, 2, 'logo and stamp');
  assert.equal(pdf.number, `KSI-${new Date(real.payment.paid_at).getUTCFullYear()}-${real.ref.slice(2)}`);
  // Text is embedded with a ToUnicode map, so key facts can be checked in the extracted text of a viewer; here: no throw for refunded
  assert.doesNotThrow(() => inv.invoicePdf({ ...real, status: 'refunded' }));
  // One language per invoice: Arabic embeds the Arabic typeface and is named -ar; English carries no Arabic text at all
  const ar = inv.invoicePdf(real, 'ar'); const en = inv.invoicePdf(real, 'en');
  assert.equal(ar.lang, 'ar'); assert.match(ar.name, /-ar\.pdf$/); assert.ok(ar.body.toString('latin1').includes('IBMPlexSansArabic'));
  assert.equal(en.lang, 'en'); assert.doesNotMatch(en.name, /-ar/); assert.ok(!en.body.toString('latin1').includes('IBMPlexSansArabic'));
  assert.equal(inv.invoicePdf({ ...real, lang: 'ar' }).lang, 'ar', 'the language saved with the booking is the default');
  assert.equal(inv.invoicePdf({ ...real, lang: 'ar' }, 'xx').lang, 'ar', 'an unknown language falls back to the booking');
  assert.equal(inv.invoicePdf({ ...real, lang: null }).lang, 'en');
  assert.throws(() => inv.invoicePdf({ ...real, payment: { provider: 'stripe' } }), /once the booking is paid/);
});
