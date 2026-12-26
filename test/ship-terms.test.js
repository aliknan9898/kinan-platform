// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship: shipping terms per offer (src/ship/terms.js), from the quote to the carrier booking. No network: carriers are
   stubbed. All people, addresses and keys are fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-terms-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|KINAN_SHIP_MODE|STRIPE_|BREVO_|TELEGRAM_|TRACK17_|UPS_|EASYPOST_|DHL_|ARAMEX_|EUROSENDER_|EASYSHIP_|MALTAPOST_|NSS_|EU_IOSS|UK_VAT)/.test(k)) delete process.env[k];

const db = require('../src/db');
const ship = require('../src/ship/quotes');
const B = require('../src/ship/bookings');
const terms = require('../src/ship/terms');
const mailer = require('../src/mailer');
const { PDF } = require('../src/pdf');

const mails = []; mailer.send = async (m) => { mails.push(m); };
const realFetch = global.fetch;
test.after(() => { global.fetch = realFetch; });
const boss = { id: 'u1', email: 'boss@example.test' };
const proof = (incoterm, extra = {}) => ({ incoterm, evidence: { source: 'Test carrier', field: 'rate.incoterm', value: incoterm }, ...extra });
const row = (code, t, extra = {}) => ({ code, carrier: 'Same Carrier', service: code, cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 2, pickup: true, terms: t, tracked: true, ...extra });
const body = { from: { country: 'GB', city: 'London', postal_code: 'W1A 1AA' }, to: { country: 'MT', city: 'Valletta' }, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 80, description: 'Shirts' } };
const quote = (rows, id = 'x', b = body) => ship.compare(b, { list: [{ id, quote: async () => rows }] });
const people = { sender: { name: 'Test Sender', phone: '+44 7700 900000', email: 's@example.test', line1: '1 Test Street' }, receiver: { name: 'Test Receiver', phone: '+356 2100 0000', line1: '2 Test Road' }, accept_terms: true, no_prohibited: true };
const book = (q, o, extra = {}) => B.create({ quote_id: q.quote_id, option_id: o.id, incoterm: o.incoterm, ...people, ...extra });
const find = (v) => db.ship_bookings.find((b) => b.ref === v.ref);
/** The text written on an invoice. */
function invoiceText(b, lang) {
  const real = PDF.prototype.text; const out = [];
  PDF.prototype.text = function text(s, ...a) { out.push(String(s)); return real.call(this, s, ...a); };
  try { require('../src/ship/invoice').invoicePdf(b, lang); } finally { PDF.prototype.text = real; }
  return out.join(' ');
}

test('the same carrier can offer DDP on one service and DAP on another', async () => {
  const q = await quote([row('paid', proof('DDP')), row('unpaid', proof('DAP'))]);
  const by = Object.fromEntries(q.options.map((o) => [o.service, o]));
  assert.deepEqual([by.paid.carrier, by.paid.incoterm, by.paid.terms.duties_payer], ['Same Carrier', 'DDP', 'kinan']);
  assert.deepEqual([by.unpaid.carrier, by.unpaid.incoterm, by.unpaid.terms.duties_payer], ['Same Carrier', 'DAP', 'receiver']);
  assert.ok(by.paid.duties_taxes_minor > 0); assert.equal(by.unpaid.duties_taxes_minor, 0);
  assert.equal(by.paid.cheapest, true, 'a price without duties is not called the lowest'); assert.equal(q.incoterm, 'mixed');
});

test('DDP without evidence, a legacy flag, or an unknown Incoterm is unconfirmed: nothing is assumed', async () => {
  const q = await quote([row('claim', { incoterm: 'DDP', evidence: null }), row('flag', undefined, { ddp: true }), row('dapflag', undefined, { dap: true }), row('none', terms.NONE), row('other', terms.stated('CIF', 'X', 'f')), row('lower', terms.stated(' ddu ', 'X', 'f'))]);
  const by = Object.fromEntries(q.options.map((o) => [o.service, o]));
  for (const k of ['claim', 'flag', 'dapflag', 'none', 'other']) assert.deepEqual([by[k].incoterm, by[k].terms.label, by[k].terms.duties_payer, by[k].bookable, by[k].duties_taxes_minor], [null, 'Shipping terms unconfirmed', 'unknown', false, 0], k);
  assert.equal(by.lower.incoterm, 'DAP', 'DDU is the former name of DAP');
  assert.equal(q.options[0].bookable, true, 'offers that can be booked come first');
  assert.ok(q.options.filter((o) => !o.bookable).every((o) => !o.cheapest && !o.fastest));
});

test('unconfirmed terms and reference prices stop the checkout; no booking and no payment page', async () => {
  const q = await quote([row('none', terms.NONE), row('ref', proof('DDP'), { reference_price: true })]); const n = db.ship_bookings.all().length;
  for (const o of q.options) await assert.rejects(book(q, o, { accept_duties: true }), (e) => e.status === 409 && /unconfirmed/.test(e.message));
  assert.equal(db.ship_bookings.all().length, n);
  const kept = db.ship_quotes.get(q.quote_id); db.ship_quotes.update(kept.id, { options: kept.options.map(({ terms: _, ...o }) => o) });
  await assert.rejects(book(q, q.options[0]), (e) => e.status === 410, 'a quote kept by the previous version is compared again');
});

test('DAP: the customer is told what may be payable and must accept it before paying', async () => {
  const q = await quote([row('unpaid', proof('DAP'))]); const [o] = q.options;
  assert.match(o.terms.note, /not included.*receiver may have to pay/); assert.deepEqual(o.terms.excluded, ['duty', 'tax', 'customs_clearance', 'destination_charges']);
  await assert.rejects(book(q, o), (e) => Boolean(e.details.accept_duties));
  assert.equal((await book(q, o, { accept_duties: true })).incoterm, 'DAP');
});

test('EXW: says which services are excluded, must be accepted, and is never door to door', async () => {
  const q = await quote([row('exw', proof('EXW'))]); const [o] = q.options;
  assert.deepEqual(o.terms.excluded_labels, ['Collection from the sender', 'Export clearance', 'Import duty', 'Import tax', 'Import customs clearance', 'Destination charges']);
  assert.match(o.terms.note, /You must arrange and pay/); assert.equal(o.terms.duties_payer, 'customer'); assert.equal(o.door_to_door, false); assert.equal(o.duties_taxes_minor, 0);
  await assert.rejects(book(q, o), (e) => Boolean(e.details.accept_exw));
  assert.equal((await book(q, o, { accept_exw: true })).incoterm, 'EXW');
  const own = await quote([row('exw', proof('EXW', { excluded: ['main_carriage'] }))]);
  assert.deepEqual(own.options[0].terms.excluded_labels, ['Main transport'], 'the scope the provider gave');
});

test('door to door does not depend on the Incoterm', async () => {
  const q = await quote([row('a', proof('DAP')), row('b', proof('DDP'), { pickup: false, dropoff: true }), row('c', proof('DDP'), { pickup_confirmed: false }), row('d', terms.NONE)]);
  assert.deepEqual(Object.fromEntries(q.options.map((o) => [o.service, [o.incoterm, o.door_to_door, o.collection]])),
    { a: ['DAP', true, 'confirmed'], b: ['DDP', false, 'dropoff'], c: ['DDP', false, 'unconfirmed'], d: [null, true, 'confirmed'] });
});

test('no customs border: nothing is due, and it is not presented as prepaid duties', async () => {
  const q = await quote([row('eu', terms.NONE)], 'x', { ...body, from: { country: 'DE', city: 'Berlin' } }); const [o] = q.options;
  assert.deepEqual([o.incoterm, o.terms.basis, o.terms.duties_payer, o.duties_taxes_minor, o.bookable], ['DDP', 'no_customs', 'none', 0, true]);
  assert.equal(o.terms.label, 'No customs charges on this route');
});

test('the snapshot holds the service, route, payer, evidence and time; customers never see the evidence', async () => {
  const q = await quote([row('paid', proof('DDP'))]); const kept = db.ship_quotes.get(q.quote_id).options[0].terms;
  assert.deepEqual([kept.carrier, kept.service, kept.service_id, kept.provider, kept.route.from.country, kept.route.to.country], ['Same Carrier', 'paid', 'x:paid', 'x', 'GB', 'MT']);
  assert.ok(Date.now() - kept.quoted_at < 60e3); assert.deepEqual(kept.evidence, { source: 'Test carrier', field: 'rate.incoterm', value: 'DDP' });
  assert.doesNotMatch(JSON.stringify(q), /Test carrier|evidence|W1A/);
});

for (const [incoterm, extra] of [['DDP', {}], ['DAP', { accept_duties: true }], ['EXW', { accept_exw: true }]]) {
  test(`${incoterm}: the same terms in quote, checkout, payment, emails, invoice, Admin and carrier booking`, async () => {
    mails.length = 0;
    const q = await quote([row('s', proof(incoterm))]); const kept = db.ship_quotes.get(q.quote_id).options[0].terms;
    await assert.rejects(book(q, q.options[0], { ...extra, incoterm: incoterm === 'DDP' ? 'DAP' : 'DDP' }), (e) => e.status === 409, 'other terms than the ones shown');
    const v = await book(q, q.options[0], { ...extra, terms: { incoterm: 'DDP' }, dap: false }); const { id } = find(v);
    assert.deepEqual(find(v).option.terms, kept); assert.equal(v.terms.label, terms.TEXT[incoterm].en[0]);
    assert.equal((await B.demoPay(v.ref, v.token)).incoterm, incoterm); assert.deepEqual(find(v).option.terms, kept);
    await assert.rejects(B.bookManual(id, { tracking: 'AB123456', incoterm: 'CIF' }, boss), (e) => e.status === 409);
    await B.bookManual(id, { tracking: 'AB123456', incoterm }, boss);
    assert.deepEqual(B.list().find((b) => b.id === id).option.terms, kept, 'Admin sees the same record, with its evidence');
    assert.equal(mails.length, 3);
    for (const m of mails) { assert.ok(m.lines.includes(terms.line(kept)), m.subject); assert.ok(m.ar.lines.includes(terms.line(kept, 'ar')), m.subject); }
    const text = invoiceText(find(v), 'en'); assert.ok(text.includes(terms.label(kept))); if (incoterm !== 'DDP') assert.doesNotMatch(text, /DDP|does not pay/);
    assert.ok(invoiceText(find(v), 'ar').includes(incoterm));
  });
}

test('the card payment page names the confirmed terms', async () => {
  const stripe = require('../src/payments/stripe'); const { config } = require('../src/config'); const prev = config.stripeSecretKey; let sent;
  config.stripeSecretKey = 'sk_test_fake'; global.fetch = async (url, o) => { sent = new URLSearchParams(String(o.body)); return { ok: true, status: 200, json: async () => ({ id: 'cs_test_1', url: 'https://checkout.stripe.com/x' }) }; };
  try {
    const option = (await quote([row('s', proof('DAP'))])).options[0];
    await stripe.shipCheckout({ booking: { id: 'b', ref: 'KS1', price_minor: 100, sender: {}, option }, success_url: 'https://k.example', cancel_url: 'https://k.example' });
    assert.match(sent.get('line_items[0][price_data][product_data][description]'), /^DAP – .*not included in the price/);
  } finally { config.stripeSecretKey = prev; global.fetch = realFetch; }
});

test('carriers: DHL needs DD in its answer, EasyPost and Easyship the Incoterm of the individual rate', async () => {
  const s = ship.parseShipment(body); const answer = (j) => { global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify(j) }); };
  Object.assign(process.env, { DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '1', EASYPOST_API_KEY: 'EZTK', EASYSHIP_API_TOKEN: 't' });
  try {
    const dhl = (code, x) => ({ productCode: code, productName: code, totalPrice: [{ price: 40, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: 2 }, ...x });
    answer({ products: [dhl('P', { detailedPriceBreakdown: [{ breakdown: [{ serviceCode: 'DD' }] }] }), dhl('Q', { valueAddedServices: [{ serviceCode: 'DD' }] }), dhl('R', { detailedPriceBreakdown: [{ breakdown: [{ serviceCode: 'FF' }] }] })] });
    assert.deepEqual((await require('../src/ship/dhlProvider').quote(s)).map((o) => [o.code, o.terms.incoterm]), [['P', 'DDP'], ['Q', null], ['R', null]], 'DD on offer is not DD in the price');
    const ep = (service, incoterm) => ({ carrier: 'FedEx', service, rate: '40', currency: 'EUR', delivery_days: 2, incoterm });
    answer({ options: { incoterm: 'DDP' }, rates: [ep('A', 'DDP'), ep('B', 'DAP'), ep('C', undefined)] });
    assert.deepEqual((await require('../src/ship/easypostProvider').quote(s)).map((o) => [o.service, o.terms.incoterm]), [['A', 'DDP'], ['B', 'DAP'], ['C', null]], 'our own request repeated on the order proves nothing');
    const ey = (id, incoterms) => ({ courier_service: { id, name: id }, currency: 'EUR', total_charge: 50, shipment_charge_total: 50, min_delivery_time: 2, max_delivery_time: 5, available_handover_options: ['free_pickup'], incoterms });
    answer({ rates: [ey('a', 'DDP'), ey('b', 'DDU'), ey('c')] });
    assert.deepEqual((await require('../src/ship/easyshipProvider').quote(s)).map((o) => o.terms.incoterm), ['DDP', 'DAP', null]);
  } finally { global.fetch = realFetch; for (const k of ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'EASYPOST_API_KEY', 'EASYSHIP_API_TOKEN']) delete process.env[k]; }
});

test('carrier booking: DHL and EasyPost buy nothing when they no longer confirm the customer\'s terms', async () => {
  Object.assign(process.env, { DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '1', DHL_LABELS: '1', EASYPOST_API_KEY: 'EZTK', EASYPOST_LABELS: '1' });
  const calls = []; let order;
  global.fetch = async (url, o) => {
    calls.push(new URL(url).pathname); if (/orders$/.test(url)) order = JSON.parse(o.body).order;
    const j = /rates$/.test(url) ? { products: [{ productCode: 'P', productName: 'P', totalPrice: [{ price: 10, priceCurrency: 'EUR' }], deliveryCapabilities: { totalTransitDays: 2 } }] } : { id: 'order_test123', rates: [{ carrier: 'FedEx', service: 'S', rate: '10', currency: 'EUR' }] };
    return { ok: true, status: 200, text: async () => JSON.stringify(j) };
  };
  try {
    for (const [provider, code, incoterm] of [['dhl', 'P', 'DDP'], ['easypost', 'FedEx-S', 'DAP']]) {
      const q = await quote([row(code, proof(incoterm))], provider); const v = await book(q, q.options[0], { accept_duties: true }); await B.demoPay(v.ref, v.token);
      await assert.rejects(B.bookAuto(find(v).id, boss), (e) => e.status === 409 && /no longer confirms/.test(e.message), provider);
      assert.equal(find(v).status, 'attention'); assert.equal(find(v).option.incoterm, incoterm, 'never changed silently');
    }
    assert.deepEqual(calls, ['/mydhlapi/rates', '/v2/orders'], 'no label, no shipment'); assert.deepEqual(order.shipments.map((x) => x.options), order.shipments.map(() => ({ incoterm: 'DAP' })), 'the confirmed terms are requested, not DDP');
  } finally { global.fetch = realFetch; for (const k of ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'DHL_LABELS', 'EASYPOST_API_KEY', 'EASYPOST_LABELS']) delete process.env[k]; }
});

test('MaltaPost stays drop-off, and DAP outside the EU even with a UK VAT number', async () => {
  const P = require('../src/ship/maltapostProvider'); process.env.MALTAPOST_API_KEY = 'test'; process.env.UK_VAT_NUMBER = 'GB123456789';
  global.fetch = async () => new Response(JSON.stringify([{ Code: 'TRK', Description: 'Tracked', Rate: 9.5 }]));
  const to = async (country) => (await ship.compare({ ...body, from: { country: 'MT', city: 'Valletta' }, to: { country, city: 'City' } }, { list: [P] })).options.map((o) => [o.incoterm, o.terms.basis, o.dropoff, o.door_to_door]);
  try {
    assert.deepEqual(await to('GB'), [['DAP', 'carrier_policy', true, false]]); assert.deepEqual(await to('DE'), [['DDP', 'no_customs', true, false]]); assert.deepEqual(await to('US'), []);
  } finally { global.fetch = realFetch; delete process.env.MALTAPOST_API_KEY; delete process.env.UK_VAT_NUMBER; }
});

test('a booking made before terms were recorded keeps working as it was sold', async () => {
  const q = await quote([row('s', proof('DDP'))]); const v = await book(q, q.options[0]); const strip = ({ terms: _, door_to_door: __, collection: ___, ...o }) => o;
  db.ship_bookings.update(find(v).id, (b) => ({ ...b, option: strip(b.option) }));
  const seen = await B.demoPay(v.ref, v.token); assert.deepEqual([seen.incoterm, seen.door_to_door, seen.terms.basis], ['DDP', true, 'legacy']);
  assert.match(invoiceText(find(v), 'en'), /DDP/);
});

test('the warehouse passes origin, parcel and references, and cannot set the terms', async () => {
  const S = require('../src/services/storedShip'); process.env.MALTA_WAREHOUSE = JSON.stringify({ recipient: 'Test Person', line1: '1 Test Street', city: 'Valletta', postal_code: 'VLT 1000', phone: '+356 2100 0000' });
  const u = db.users.insert({ name: 'A', role: 'buyer', email: 'a@example.test', status: 'active', kinan_id: 'KN0000000A' });
  const order = db.orders.insert({ buyer_id: u.id, status: 'paid', lines: [{ listing_id: 'lst_1' }] });
  const inner = db.parcels.insert({ tracking: 'IN1', order_id: order.id, status: 'packed', inbound_booking: 'KS00000001' });
  const p = db.parcels.insert({ tracking: 'KB1', order_id: null, status: 'received', customer_id: u.id, kinan_id: u.kinan_id, warehouse_key: 'malta', weight_g: 1200, length_cm: 20, width_cm: 15, height_cm: 10, combined_from: [inner.id] });
  const s = await S.shipmentFor({ to: { country: 'GB', city: 'London' }, goods: { value: 20, description: 'Shirts' }, stored_parcel: p.id, incoterm: 'DDP', terms: proof('DDP'), references: { orders: ['fake'] } }, u);
  const q = await ship.compare(s, { stored_parcel_id: p.id, list: [{ id: 'x', quote: async (x) => { assert.deepEqual([x.from.country, x.to.country, x.parcels[0]], ['MT', 'GB', { weight_kg: 1.2, length_cm: 20, width_cm: 15, height_cm: 10 }]); return [row('none', terms.NONE), row('unpaid', proof('DAP'))]; } }] });
  assert.deepEqual(q.options.map((o) => o.incoterm), ['DAP', null], 'only the carrier service decides');
  const v = await B.create({ quote_id: q.quote_id, option_id: 'x:unpaid', receiver: { ...people.receiver, phone: '+44 20 0000 0000' }, accept_terms: true, no_prohibited: true, accept_duties: true }, u);
  assert.deepEqual(find(v).references, { shipment: p.id, tracking: ['KB1', 'IN1'], inbound_bookings: ['KS00000001'], orders: [order.id], products: ['lst_1'] });
  assert.equal(S.staffBooking(db.parcels.get(p.id)).incoterm, 'DAP');
});

test('17TRACK gives tracking only: it is not a quote provider and never appears as evidence', () => {
  assert.ok(!ship.adminView().carriers.some((c) => /17/.test(c.id + c.name)));
  for (const f of fs.readdirSync(path.join(__dirname, '../src/ship')).filter((x) => /Provider\.js$|^(quotes|terms|ddp)\.js$/.test(x))) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../src/ship', f), 'utf8'), /track17|17track/i, f);
});

test('every sentence about terms has the same Arabic on the page and in emails', () => {
  const dict = {}; const vm = require('node:vm');
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/assets/i18n-ship.js'), 'utf8'), { window: { KinanLang: {} }, KinanLang: { add: (o) => Object.assign(dict, o) } });
  for (const x of Object.values(terms.TEXT)) x.en.forEach((en, i) => assert.equal(dict[en], x.ar[i], en));
  for (const [en, ar] of Object.values(terms.PARTS)) assert.equal(dict[en], ar, en);
});
