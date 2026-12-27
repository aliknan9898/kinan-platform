// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship ← Sendcloud: prices, terms, and labels behind SENDCLOUD_LABELS=1. No network: answers are shaped like the public API docs. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-sendcloud-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|KINAN_SHIP_MODE|STRIPE_|BREVO_|TELEGRAM_|TRACK17_|UPS_|EASYPOST_|DHL_|ARAMEX_|EUROSENDER_|EASYSHIP_|SENDCLOUD_|MALTAPOST_|NSS_|EU_IOSS|UK_VAT)/.test(k)) delete process.env[k];

const db = require('../src/db'); const Q = require('../src/ship/quotes'); const B = require('../src/ship/bookings');
const H = require('../src/ship/health'); const R = require('../src/ship/carrierRegistry'); const sc = require('../src/ship/sendcloudProvider');
const KEYS = { SENDCLOUD_PUBLIC_KEY: ' pub_fake ', SENDCLOUD_SECRET_KEY: 'sec_fake\n' }; const LABELS = { ...KEYS, SENDCLOUD_LABELS: '1' };
const realFetch = global.fetch; const PDF = Buffer.from('%PDF-1.4 fake');
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });
const file = (buf = PDF, status = 200) => ({ ok: status < 300, status, text: async () => '{}', arrayBuffer: async () => buf });
async function run(env, impl, fn) {
  Object.assign(process.env, env); global.fetch = impl; const warn = console.warn; console.warn = () => {}; H._reset(); if (db.settings.get('kinan_ship_health')) db.settings.remove('kinan_ship_health');
  try { return await fn(); } finally { global.fetch = realFetch; console.warn = warn; for (const k of Object.keys(env)) delete process.env[k]; }
}
const opt = (code, { f = {}, value = '20.00', currency = 'EUR', hours = 48, ...o } = {}) => ({ code, name: `Name ${code}`, carrier: { code: 'postnl', name: 'PostNL' }, contract: { id: 60 },
  functionalities: { first_mile: 'pickup_dropoff', last_mile: 'home_delivery', form_factor: 'parcel', tracked: true, multicollo: true, returns: false, incoterm: 'dap', ...f }, requirements: { is_service_point_required: false },
  quotes: [{ lead_time: hours, price: { total: { value, currency } } }], ...o });
const body = (from, to, n = 1) => ({ from: { country: from, city: 'A', postal_code: '1000' }, to: { country: to, city: 'B', postal_code: '2000' }, parcels: Array(n).fill({ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }), goods: { value: 99.99, description: 'Cotton T-shirts' } });
const PEOPLE = { sender: { name: 'Test Sender', phone: '+44 7700 900000', email: 's@example.test', line1: '1 Test Street' }, receiver: { name: 'Test Receiver', phone: '+49 30 000000', line1: '2 Test Road' }, accept_terms: true, no_prohibited: true, accept_duties: true };
const CUSTOMS = { content_type: 'Sales of Goods', origin: 'GB', hs_code: '6109.10' };

/** A fake Sendcloud: `offers` for prices, `announce(body)` for labels. Records every call. */
function fake({ offers = [opt('postnl:standard')], announce, doc = () => file() } = {}) {
  const calls = [];
  const impl = async (url, o) => {
    const p = new URL(url).pathname.replace('/api/v3', ''); const b = o.body ? JSON.parse(o.body) : null; calls.push({ method: o.method, p, b, auth: o.headers.Authorization, url });
    if (p === '/shipping-options') return reply({ data: typeof offers === 'function' ? offers() : offers, message: null });
    if (p === '/shipments/announce') return announce ? announce(b) : reply({ data: shipment(b) }, 201);
    return doc(p);
  };
  return { calls, impl, count: (p) => calls.filter((c) => c.p === p).length };
}
const shipment = (b, x = {}) => ({ id: 'shp-1', parcels: b.parcels.map((_, i) => ({ id: 100 + i, status: { code: 'READY_TO_SEND' }, tracking_number: `3s fake${i}`.replace(' ', '') })), errors: [], ...x });
async function paid(from = 'GB', to = 'DE', customs = CUSTOMS, n = 1) {
  const q = await Q.compare(body(from, to, n)); const o = q.options.find((x) => x.bookable);
  const v = await B.create({ quote_id: q.quote_id, option_id: o.id, ...PEOPLE, customs }, null); await B.demoPay(v.ref, v.token);
  return db.ship_bookings.find((x) => x.ref === v.ref);
}

test('prices: request, trimmed keys, only parcels to the door, unknown times and double prices left out', async () => {
  const s = fake({ offers: [opt('postnl:standard/a=1'), opt('dpd:drop', { f: { first_mile: 'dropoff' }, hours: 30 }), opt('x:point', { f: { last_mile: 'service_point' } }), opt('x:letter', { f: { form_factor: 'letter' } }), opt('x:return', { f: { returns: true } }),
    opt('x:notime', { hours: null }), opt('x:noprice', { quotes: [] }), opt('x:two', { quotes: [opt('q').quotes[0], opt('q').quotes[0]] }), opt('x:single', { f: { multicollo: false } }), opt('sendcloud:letter')] });
  await run(KEYS, s.impl, async () => {
    const out = await Q.compareInternal(body('NL', 'DE', 2));
    assert.deepEqual(out.options.map((o) => [o.service, o.cost_minor, o.days_min, o.days_max]).sort(), [['Name dpd:drop (drop-off point)', 2000, 2, 2], ['Name postnl:standard/a=1', 2000, 2, 2]]);
    for (const o of out.options) { assert.match(o.id, /^sendcloud:[A-Za-z0-9_-]{1,60}$/); assert.deepEqual([o.bookable, o.collection, o.door_to_door, o.customs_form], [true, 'unconfirmed', false, false]); }
  });
  const [c] = s.calls; assert.equal(c.url, 'https://panel.sendcloud.sc/api/v3/shipping-options'); assert.equal(Buffer.from(c.auth.slice(6), 'base64').toString(), 'pub_fake:sec_fake');
  assert.deepEqual([c.b.calculate_quotes, c.b.parcels.length, c.b.parcels[0].weight, c.b.from_address], [true, 2, { value: '2', unit: 'kg' }, { country_code: 'NL', city: 'A', postal_code: '1000' }]);
});

test('terms across a customs border: DAP and DDU only when stated; DDP and anything else unconfirmed', async () => {
  const s = fake({ offers: ['dap', 'ddu', 'ddp', 'dap_dp', null].map((incoterm) => opt(`c:${incoterm}`, { f: { incoterm } })) });
  await run(KEYS, s.impl, async () => {
    const out = await Q.compareInternal(body('GB', 'DE'));
    assert.deepEqual(Object.fromEntries(out.options.map((o) => [o.service, [o.incoterm, o.bookable]])), { 'Name c:dap': ['DAP', true], 'Name c:ddu': ['DAP', true], 'Name c:ddp': [null, false], 'Name c:dap_dp': [null, false], 'Name c:null': [null, false] });
    assert.ok(out.options.every((o) => o.customs_form));
  });
});

test('never asked for Malta or China, and gets no credit for it; off without both keys', async () => {
  const s = fake();
  await run(KEYS, s.impl, async () => {
    for (const from of ['MT', 'CN']) assert.deepEqual((await Q.compareInternal(body(from, 'DE'))).options, []);
    assert.equal(s.calls.length, 0); assert.equal(H.of('sendcloud').quote, undefined);
  });
  await run({ SENDCLOUD_PUBLIC_KEY: 'x' }, s.impl, async () => { assert.equal(sc.configured(), false); assert.equal(R.view(R.get('sendcloud')).status, 'credentials_required'); });
});

test('registry: keys give prices, the switch gives labels, neither makes it operational; no key is shown', async () => {
  await run(KEYS, fake().impl, async () => { const v = R.view(R.get('sendcloud')); assert.deepEqual([v.status, v.capabilities.quote, v.capabilities.book], ['limited', 'auto', 'off']); });
  await run(LABELS, fake().impl, async () => { assert.equal(R.view(R.get('sendcloud')).capabilities.book, 'auto'); assert.ok(!/pub_fake|sec_fake/.test(JSON.stringify([R.list(), require('../src/services/carriers/catalog').adminOverview()]))); });
});

test('labels are off by default: nothing is sent', async () => {
  const s = fake();
  await run(KEYS, s.impl, async () => { const b = await paid(); await assert.rejects(B.bookAuto(b.id, { email: 'a@x' }), (e) => e.status === 409 && /switched off/.test(e.message)); assert.equal(s.count('/shipments/announce'), 0); assert.equal(db.ship_bookings.get(b.id).status, 'paid'); });
});

test('label: customs, exact declared value, our reference, documents, one label for two clicks', async () => {
  const s = fake({ offers: [opt('postnl:std', { contract: { id: 517 } })] });
  await run(LABELS, s.impl, async () => {
    const b = await paid('GB', 'DE', CUSTOMS, 2);
    const both = await Promise.allSettled([B.bookAuto(b.id, { email: 'a@x' }), B.bookAuto(b.id, { email: 'a@x' })]);
    assert.equal(both.filter((x) => x.status === 'fulfilled').length, 1); assert.equal(s.count('/shipments/announce'), 1);
    const sent = s.calls.find((c) => c.p === '/shipments/announce').b;
    assert.deepEqual(sent.ship_with, { type: 'shipping_option_code', properties: { shipping_option_code: 'postnl:std', contract_id: 517 } }); assert.equal(sent.external_reference_id, b.ref);
    assert.deepEqual(sent.parcels.map((p) => p.parcel_items[0].price.value), ['50.00', '49.99']); assert.deepEqual([sent.parcels[0].parcel_items[0].hs_code, sent.parcels[0].parcel_items[0].origin_country], ['610910', 'GB']);
    assert.deepEqual(sent.customs_information, { invoice_number: b.ref, export_reason: 'commercial_goods' }); assert.deepEqual([sent.from_address.address_line_1, sent.to_address.country_code], ['1 Test Street', 'DE']);
    const d = db.ship_bookings.get(b.id); assert.deepEqual([d.status, d.booked_via, d.tracking.numbers, d.label_docs.length, Boolean(d.customs_invoice_doc)], ['booked', 'sendcloud', ['3SFAKE0', '3SFAKE1'], 2, true]);
  });
});

test('missing HS code, "Other" goods and countries that need a state stop before anything is sent', async () => {
  const s = fake();
  await run(LABELS, s.impl, async () => {
    const b = await paid('GB', 'DE', { ...CUSTOMS, hs_code: '' }); await assert.rejects(B.bookAuto(b.id, null), (e) => e.status === 400 && /HS code/.test(e.message));
    const other = await paid('GB', 'DE', { ...CUSTOMS, content_type: 'Other' }); await assert.rejects(B.bookAuto(other.id, null), { status: 400 });
    const it = await paid('DE', 'IT', undefined); await assert.rejects(B.bookAuto(it.id, null), (e) => /state or province/.test(e.message));
    assert.equal(s.count('/shipments/announce'), 0); await B.bookAuto(b.id, null, { hs_code: '610910' }); assert.equal(db.ship_bookings.get(b.id).status, 'booked');
  });
});

test('a higher price, changed terms or a vanished service buys nothing', async () => {
  for (const later of [[opt('postnl:standard', { value: '22.01' })], [opt('postnl:standard', { f: { incoterm: 'ddp' } })], []]) {
    let now = [opt('postnl:standard')]; const s = fake({ offers: () => now });
    await run(LABELS, s.impl, async () => { const b = await paid(); now = later; await assert.rejects(B.bookAuto(b.id, null), { status: 409 }); assert.equal(s.count('/shipments/announce'), 0); assert.equal(db.ship_bookings.get(b.id).status, 'attention'); });
  }
});

test('failures: a refusal is clear, a lost or failed answer needs a check; a repeat (409) is the same shipment', async () => {
  const cases = [
    [() => reply({ errors: [{ code: 'required', detail: 'This field is required.', source: { pointer: '/to_address/name' } }] }, 400), undefined, /required/],
    [() => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); }, true, /timeout/],
    [(b) => reply({ data: shipment(b, { parcels: [{ id: 1, status: { code: 'ANNOUNCEMENT_FAILED' } }], errors: [{ detail: 'Carrier said no' }] }) }, 201), true, /Carrier said no/]
  ];
  for (const [announce, unclear, why] of cases) await run(LABELS, fake({ announce }).impl, async () => {
    const b = await paid(); await assert.rejects(B.bookAuto(b.id, null), (e) => e.status === 502 && why.test(e.message)); const d = db.ship_bookings.get(b.id); assert.deepEqual([d.status, d.purchase_unclear], ['attention', unclear]);
  });
  await run(LABELS, fake({ announce: (b) => reply(shipment(b), 409) }).impl, async () => { const b = await paid(); await B.bookAuto(b.id, null); assert.equal(db.ship_bookings.get(b.id).status, 'booked'); });
});

test('a label file that cannot be read does not hide a label that was bought', async () => {
  await run(LABELS, fake({ doc: () => file(Buffer.from('<html>')) }).impl, async () => {
    const b = await paid(); await B.bookAuto(b.id, null); const d = db.ship_bookings.get(b.id);
    assert.deepEqual([d.status, d.label_docs, d.tracking.numbers], ['booked', [], ['3SFAKE0']]); assert.match(d.events.at(-1).note, /print them in Sendcloud/);
  });
});

test('shapes seen in a real answer: FedEx without a time, an age check, a price converted to the account currency', async () => {
  const fedex = { carrier: { code: 'fedex', name: 'FedEx' }, hours: null };
  const converted = { quotes: [{ lead_time: null, price: { total: { value: '18.00000', currency: 'EUR' }, converted_price: { value: '20.00', currency: 'EUR' } } }] };
  await run(KEYS, fake({ offers: [opt('fedex:connect', { ...fedex, ...converted }), opt('fedex:connect/age_check=18', fedex)] }).impl, async () => {
    const { options } = await Q.compareInternal(body('DE', 'MT'));
    assert.deepEqual(options.map((o) => [o.service, o.cost_minor, o.days_min, o.days_max, o.time_source]), [['Name fedex:connect', 2000, 2, 6, 'estimated']]);
  });
});
