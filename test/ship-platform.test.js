// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship as one platform: carrier registry and honest status, provider outages, comparison and recommendations, the UPS
   adapter, unified tracking with the signed 17TRACK webhook, cancelling, and the control centre. No network; fake data only. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-platform-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|STRIPE_|BREVO_|TELEGRAM_|TRACK17_|UPS_|EASYPOST_|DHL_|ARAMEX_|EUROSENDER_|EASYSHIP_|MALTAPOST_|NSS_|CJ_|SFC_|FOURPX_|EU_IOSS|UK_VAT)/.test(k)) delete process.env[k];
Object.assign(process.env, { KINAN_SHIP_MODE: 'demo', ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });

const db = require('../src/db'); const auth = require('../src/auth');
const R = require('../src/ship/carrierRegistry'); const H = require('../src/ship/health'); const S = require('../src/ship/settings');
const Q = require('../src/ship/quotes'); const B = require('../src/ship/bookings'); const T = require('../src/ship/tracking'); const C = require('../src/ship/compareOffers');
const ups = require('../src/ship/upsProvider'); const notify = require('../src/notify');
const { server } = require('../src/server');
let base; let boss; const realFetch = global.fetch; const notices = [];
notify.shipTracking = (b, s) => notices.push([b.ref, s]);
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = (await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json()).token;
});
test.after(() => { global.fetch = realFetch; server.close(); });
test.beforeEach(() => { H._reset(); if (db.settings.get('kinan_ship_health')) db.settings.remove('kinan_ship_health'); S.set({ ...S.DEFAULTS }, null, []); });
async function api(method, p, body, token) {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const withEnv = async (vars, fn) => { Object.assign(process.env, vars); try { return await fn(); } finally { for (const k of Object.keys(vars)) delete process.env[k]; } };
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j), json: async () => j });
const byId = () => Object.fromEntries(R.list().map((p) => [p.id, p]));
const UPS = { UPS_CLIENT_ID: 'fake-id', UPS_CLIENT_SECRET: 'fake-secret', UPS_ACCOUNT: 'A1B2C3' };
const proof = (incoterm) => ({ incoterm, evidence: { source: 'Test', field: 'rate', value: incoterm } });
const row = (code, o = {}) => ({ code, carrier: `Carrier ${code}`, service: 'S', cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 4, pickup: true, tracked: true, terms: proof('DDP'), ...o });
const BODY = { from: { country: 'GB', city: 'London' }, to: { country: 'MT', city: 'Valletta' }, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 80, description: 'Shirts' } };
const PEOPLE = { sender: { name: 'Test Sender', phone: '+44 7700 900000', email: 's@example.test', line1: '1 Test Street' }, receiver: { name: 'Test Receiver', phone: '+356 2100 0000', line1: '2 Test Road' }, accept_terms: true, no_prohibited: true };
/** A paid booking with a carrier and tracking numbers. */
async function booked(numbers, carrier = 'Carrier a') {
  const q = await Q.compare(BODY, { list: [{ id: 'x', quote: async () => [row('a', { carrier })] }] });
  const v = await B.create({ quote_id: q.quote_id, option_id: 'x:a', ...PEOPLE }, { id: 'buyer1' }); await B.demoPay(v.ref, v.token);
  const { id } = db.ship_bookings.find((b) => b.ref === v.ref); await B.bookManual(id, { tracking: numbers }, { id: 'staff' }); db.ship_bookings.update(id, { demo: false });
  return { id, ref: v.ref, token: v.token, get: () => db.ship_bookings.get(id) };
}
const event17 = (time_utc, stage, sub_status, description, location = '') => ({ time_utc, stage, sub_status, description, location });
const parcel17 = (number, events, latest) => ({ number, track_info: { latest_status: latest, latest_event: events[0], time_metrics: { estimated_delivery_date: { to: '2026-12-30T00:00:00Z' } }, tracking: { providers: [{ provider: { name: 'Post' }, events }] } } });

test('registry: every provider is there once, and nothing is operational without proof', () => {
  const ids = R.PROVIDERS.map((p) => p.id); assert.equal(new Set(ids).size, ids.length);
  for (const id of ['dhl', 'aramex', 'ups', 'sf', 'cainiao', 'yunexpress', '4px', 'china_post', 'chinadivision', 'easypost', 'easyship', 'eurosender', 'nss', 'maltapost', 'cj', 'track17']) assert.ok(ids.includes(id), id);
  const p = byId();
  for (const id of ['sf', 'cainiao', 'yunexpress', 'china_post']) assert.deepEqual([p[id].status, p[id].capabilities.quote, p[id].capabilities.book], ['not_integrated', 'none', 'none'], id);
  for (const id of ['dhl', 'aramex', 'ups', '4px', 'easypost', 'easyship', 'eurosender', 'nss', 'maltapost', 'cj', 'sfc', 'track17']) assert.equal(p[id].status, 'credentials_required', id);
  assert.equal(p.chinadivision.status, 'not_integrated');
  assert.ok(Object.values(p.chinadivision.capabilities).every((c) => c === 'none'), 'ChinaDivision claims nothing before its API is read');
  assert.ok(!R.publicList().some((x) => x.id === 'chinadivision'), 'customers never see it');
  assert.deepEqual([p.track17.capabilities.quote, p.track17.capabilities.book], ['none', 'none'], '17TRACK never prices or books');
  assert.equal(p.nss.capabilities.quote, 'none', 'reference prices are not live quotes');
});

test('status: keys alone are "limited"; operational needs a price and a booking that worked; errors show at once', () => withEnv({ DHL_API_KEY: 'k', DHL_API_SECRET: 's', DHL_ACCOUNT: '1', DHL_LABELS: '1' }, () => {
  const st = () => byId().dhl.status;
  assert.equal(st(), 'limited'); H.ok('dhl', 'quote'); assert.equal(st(), 'limited'); H.ok('dhl', 'book'); assert.equal(st(), 'operational');
  assert.equal(R.status(R.get('dhl'), Date.now() + 8 * 86400e3), 'limited', 'old proof does not count');
  H.failed('dhl', 'quote', new Error('DHL: HTTP 503'), Date.now() + 5); assert.equal(st(), 'unavailable');
  H.failed('dhl', 'quote', new Error('DHL: HTTP 401'), Date.now() + 9); assert.equal(st(), 'credentials_required');
}));

test('no key value, account number or customer detail reaches the registry, the log or the customer list', async () => {
  await withEnv({ ...UPS, EASYPOST_API_KEY: 'EZTKsecretvalue' }, async () => {
    H.failed('ups', 'quote', new Error('UPS: HTTP 400 — bad address for ann@example.test 0044770090000'));
    const all = JSON.stringify([R.list(), H.log(), R.publicList()]);
    for (const s of ['fake-id', 'fake-secret', 'A1B2C3', 'EZTKsecretvalue', 'ann@example.test', '0044770090000']) assert.ok(!all.includes(s), s);
    assert.deepEqual(R.publicList().map((p) => p.id), ['ups', 'easypost']); assert.ok(!/missing|gaps|UPS_|ddp/.test(JSON.stringify(R.publicList())));
  });
});

test('an outage is retried once, then the provider is paused; the others keep answering', () => withEnv({ ...UPS, EUROSENDER_API_KEY: 'e' }, async () => {
  delete process.env.KINAN_SHIP_MODE; const warn = console.warn; console.warn = () => {}; let upsCalls = 0; ups._reset();
  global.fetch = async (url) => { if (/ups\.com/.test(url)) { upsCalls += 1; return reply({}, 503); } return reply({ options: { serviceTypes: [{ name: 'selection', serviceSubtype: 'door_to_door', courierId: 1, edt: '2', price: { original: { gross: 20, currencyCode: 'EUR' } } }] } }); };
  try {
    const eu = { ...BODY, from: { country: 'DE', city: 'Berlin' } };
    for (let i = 0; i < 4; i += 1) { const out = await Q.compareInternal(eu); assert.deepEqual([out.partial, out.options.length], [true, 1]); }
    assert.equal(upsCalls, 8, 'two tries per question'); await Q.compareInternal(eu); assert.equal(upsCalls, 8, 'paused: not asked');
    assert.equal(byId().ups.status, 'unavailable'); assert.equal(byId().eurosender.status, 'limited');
  } finally { global.fetch = realFetch; console.warn = warn; process.env.KINAN_SHIP_MODE = 'demo'; }
}));

test('wrong keys are not retried; switching a provider off removes its prices and never brings back examples', () => withEnv(UPS, async () => {
  delete process.env.KINAN_SHIP_MODE; const warn = console.warn; console.warn = () => {}; let calls = 0; ups._reset();
  global.fetch = async () => { calls += 1; return reply({}, 401); };
  try {
    await assert.rejects(Q.compareInternal(BODY), (e) => e.status === 503); assert.equal(calls, 1);
    S.set({ providers_off: ['ups'] }, null, []); const out = await Q.compareInternal(BODY); assert.deepEqual([out.options, out.demo, calls], [[], false, 1]);
    assert.throws(() => S.set({ providers_off: ['nope'] }, null, []), { status: 400 }); assert.throws(() => S.set({ providers_off: ['track17'] }, null, []), { status: 400 });
  } finally { global.fetch = realFetch; console.warn = warn; process.env.KINAN_SHIP_MODE = 'demo'; }
}));

test('UPS: sign-in once, negotiated price, days, DDP only for the service UPS names DDP', () => withEnv({ ...UPS, UPS_TEST: '1' }, async () => {
  ups._reset(); const calls = []; const rated = (Code, extra = {}) => ({ Service: { Code }, TotalCharges: { CurrencyCode: 'EUR', MonetaryValue: '90.00' }, NegotiatedRateCharges: { TotalCharge: { CurrencyCode: 'EUR', MonetaryValue: '61.50' } }, TimeInTransit: { ServiceSummary: { EstimatedArrival: { BusinessDaysInTransit: '3' } } }, ...extra });
  global.fetch = async (url, o) => {
    calls.push(new URL(url).pathname); assert.match(url, /^https:\/\/wwwcie\.ups\.com\//);
    if (/oauth/.test(url)) return reply({ access_token: 'tok', expires_in: '3600' });
    assert.equal(o.headers.Authorization, 'Bearer tok'); const s = JSON.parse(o.body).RateRequest.Shipment; assert.equal(s.Package.length, 2); assert.equal(s.InvoiceLineTotal.MonetaryValue, '80');
    return reply({ RateResponse: { RatedShipment: [rated('65'), rated('072'), rated('07', { TimeInTransit: undefined })] } });
  };
  try {
    const s = Q.parseShipment({ ...BODY, parcels: [BODY.parcels[0], BODY.parcels[0]] }); const rows = await ups.quote(s); await ups.quote(s);
    assert.deepEqual(rows.map((r) => [r.code, r.service, r.cost_minor, r.days_max, r.terms.incoterm]), [['65', 'Express Saver', 6150, 3, null], ['072', 'Worldwide Economy DDP', 6150, 3, 'DDP']], 'a rate without a delivery time is left out, not guessed');
    assert.equal(calls.filter((c) => /oauth/.test(c)).length, 1); assert.equal(rows[0].pickup_confirmed, false);
  } finally { global.fetch = realFetch; }
}));

test('comparison: cheapest, fastest and best value; estimated duties count; the source of each price is said', async () => {
  const q = await Q.compareInternal(BODY, { list: [{ id: 'x', quote: async () => [row('slow', { cost_minor: 3000, days_max: 20 }), row('mid', { cost_minor: 3300, days_max: 4 }), row('fast', { cost_minor: 9000, days_max: 1 }), row('dap', { cost_minor: 2900, days_max: 20, terms: proof('DAP') }), row('none', { cost_minor: 100, terms: undefined })] }] });
  const pick = (k) => q.options.filter((o) => o[k]).map((o) => o.id);
  assert.deepEqual([pick('cheapest'), pick('fastest'), pick('best_value')], [['x:slow'], ['x:fast'], ['x:mid']]);
  const dap = q.options.find((o) => o.id === 'x:dap'); assert.ok(dap.receiver_duties_minor > 0); assert.equal(dap.duties_taxes_minor, 0, 'an estimate is never charged'); assert.equal(q.options[0].price_source, 'live');
  assert.equal((await Q.compareInternal(BODY)).options[0].price_source, 'example');
  assert.ok(!('recommended' in await Q.compare(BODY)), 'customers never get a recommendation that a priority may have steered');
});

test('recommendation: wish, deadline, terms and route priority; honest when nothing fits', () => {
  const o = (id, price_minor, days_max, x = {}) => ({ id, carrier: id, price_minor, days_max, incoterm: 'DDP', bookable: true, ...x });
  const list = [o('dhl:P', 5000, 2), o('ups:65', 4800, 3), o('easyship:a', 3000, 9), o('x:exw', 100, 1, { incoterm: 'EXW' }), o('x:no', 1, 1, { bookable: false })];
  const rec = (x) => C.recommend(list, x);
  assert.equal(rec({ wish: 'price' }).option_id, 'easyship:a'); assert.equal(rec({ wish: 'speed' }).option_id, 'dhl:P');
  assert.equal(rec({ wish: 'price', deadline_days: 3 }).option_id, 'ups:65'); assert.deepEqual(rec({ deadline_days: 1, incoterm: 'DDP' }), { option_id: null, reasons: ['none_meets_deadline'] });
  const steered = rec({ wish: 'speed', priority: ['ups'] }); assert.equal(steered.option_id, 'ups:65'); assert.ok(steered.reasons.includes('route_priority_or_reliability'));
  assert.equal(rec({ incoterm: 'EXW' }).option_id, 'x:exw'); assert.equal(C.recommend([], {}).option_id, null);
  const rules = [{ from: '*', to: '*', providers: ['ups'] }, { from: 'CN', to: '*', providers: ['easyship'] }, { from: 'CN', to: 'SA', providers: ['dhl'] }];
  assert.deepEqual([C.priorityFor(rules, 'CN', 'SA'), C.priorityFor(rules, 'CN', 'DE'), C.priorityFor(rules, 'GB', 'DE'), C.priorityFor([], 'GB', 'DE')], [['dhl'], ['easyship'], ['ups'], []]);
  assert.throws(() => S.set({ priorities: [{ from: 'China', to: '*', providers: ['dhl'] }] }, null, []), { status: 400 }); assert.throws(() => S.set({ priorities: [{ from: '*', to: '*', providers: ['nss'] }] }, null, []), { status: 400 });
});

test('reliability comes from real deliveries only, and only from enough of them', () => {
  const start = Date.UTC(2026, 10, 2); const b = (days, x = {}) => ({ demo: false, status: 'delivered', payment: { paid_at: 1 }, tracking: {}, price_minor: 5000, option: { carrier: 'DHL', days_max: 3, cost_minor: 3000 }, events: [{ at: start, status: 'booked' }, { at: start + days * 86400e3, status: 'delivered' }], ...x });
  assert.equal(C.report([...Array(9)].map(() => b(1)))[0].on_time, null, '9 deliveries say nothing');
  const [r] = C.report([...[...Array(9)].map(() => b(1)), b(20), b(1, { demo: true }), b(1, { status: 'refunded' })]);
  assert.deepEqual([r.on_time, r.delivered, r.late, r.refunded, r.revenue_minor, r.carrier_cost_minor], [0.9, 10, 1, 1, 50000, 30000]);
  assert.equal(C.businessDays(Date.UTC(2026, 11, 25), Date.UTC(2026, 11, 28)), 1, 'Friday to Monday');
});

test('tracking: 17TRACK statuses become Kinan stages, customs included, with the carrier\'s own event kept', () => {
  const map = { InfoReceived: 'label_created', InTransit_PickedUp: 'collected', InTransit_Departure: 'in_transit', InTransit_CustomsProcessing: 'customs_clearance', InTransit_CustomsRequiringInformation: 'customs_clearance', AvailableForPickup_Other: 'ready_for_pickup', OutForDelivery_Other: 'out_for_delivery', DeliveryFailure_Rejected: 'exception', Exception_Delayed: 'exception', Exception_Returning: 'return_in_transit', Exception_Returned: 'returned', Delivered_Other: 'delivered', NotFound_Other: null, Expired_Other: null };
  for (const [sub, want] of Object.entries(map)) assert.equal(T.from17(null, sub), want, sub);
  const p = T.parse17(parcel17('AB1', [event17('2026-12-20T10:00:00Z', 'InTransit', 'InTransit_CustomsProcessing', 'Held by customs', 'Luqa')], { status: 'InTransit', sub_status: 'InTransit_CustomsProcessing' }));
  assert.deepEqual([p.status, p.events[0].status, p.events[0].raw.sub_status, p.events[0].raw.description, p.eta], ['customs_clearance', 'customs_clearance', 'InTransit_CustomsProcessing', 'Held by customs', Date.UTC(2026, 11, 30)]);
});

test('tracking: repeats and a second source add nothing, customers do not see raw data, delivered is final', async () => {
  const b = await booked(['AB123456', 'AB123457']); notices.length = 0;
  const scan = (at, status, text) => ({ at: Date.parse(at), status, text, place: 'Luqa', raw: { code: 'SECRET-RAW' } }); const rep = (number, ...events) => ({ number, events });
  const first = rep('AB123456', scan('2026-12-20T10:00:05Z', 'collected', 'Picked up'));
  await T.apply(b.id, [first], '17track'); await T.apply(b.id, [first], '17track'); await T.apply(b.id, [rep('AB123456', scan('2026-12-20T10:00:40Z', 'collected', 'Shipment collected'))], 'dhl');
  assert.equal(b.get().track.events.length, 1); assert.deepEqual(notices, [[b.ref, 'collected']], 'the customer hears it once');
  await T.apply(b.id, [rep('AB123456', scan('2026-12-22T10:00:00Z', 'delivered', 'Delivered'))], '17track'); assert.equal(b.get().status, 'booked', 'one of two parcels is not all');
  await T.apply(b.id, [rep('AB123457', scan('2026-12-23T10:00:00Z', 'delivered', 'Delivered')), rep('OTHER', scan('2026-12-24T10:00:00Z', 'exception', 'Not ours'))], '17track');
  assert.deepEqual([b.get().status, b.get().track.stage, b.get().track.delivered_at], ['delivered', 'delivered', Date.parse('2026-12-23T10:00:00Z')]);
  await T.apply(b.id, [rep('AB123457', scan('2026-12-25T10:00:00Z', 'in_transit', 'Late scan'))], '17track'); assert.deepEqual([b.get().status, b.get().track.status], ['delivered', 'delivered']);
  const h = await api('GET', `/api/ship/bookings/${b.ref}/tracking?t=${b.token}`); assert.equal(h.status, 200); assert.equal(h.body.tracking.status_label, 'Delivered'); assert.equal(h.body.tracking.events[0].number, 'AB123457');
  assert.doesNotMatch(JSON.stringify(h.body), /SECRET-RAW|17track|Test Receiver/); assert.equal((await api('GET', `/api/ship/bookings/${b.ref}/tracking?t=wrong`)).status, 404);
});

test('17TRACK webhook: signed messages only, stored once, applied to the booking', () => withEnv({ TRACK17_API_KEY: 'fake17key' }, async () => {
  const b = await booked(['LX000000001CN']);
  const raw = JSON.stringify({ event: 'TRACKING_UPDATED', data: parcel17('LX000000001CN', [event17('2026-12-21T09:00:00Z', 'OutForDelivery', 'OutForDelivery_Other', 'Out for delivery')], { status: 'OutForDelivery', sub_status: 'OutForDelivery_Other' }) });
  const sign = crypto.createHash('sha256').update(`${raw}/fake17key`).digest('hex'); const send = (body, s) => realFetch(`${base}/webhooks/17track`, { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...(s ? { sign: s } : {}) } });
  for (const [body, s] of [[raw, null], [raw, 'f'.repeat(64)], [raw, 'short'], [raw.replace('OutFor', 'Outfor'), sign]]) assert.equal((await send(body, s)).status, 401);
  assert.equal(b.get().track, undefined);
  assert.equal((await send(raw, sign)).status, 200); assert.equal((await send(raw, sign)).status, 200); await require('../src/webhooks').processSupplierInbox();
  assert.equal(db.inbox.all((m) => m.source === 'track17').length, 1); assert.deepEqual([b.get().track.status, b.get().track.events.length, b.get().track.events[0].raw.sub_status], ['out_for_delivery', 1, 'OutForDelivery_Other']);
  delete process.env.TRACK17_API_KEY; assert.equal((await send(raw, sign)).status, 401, 'no key: nothing is accepted');
}));

test('timer: other carriers are read through 17TRACK in one question, UPS from UPS; an outage keeps the old timeline', () => withEnv({ TRACK17_API_KEY: 'fake17key', UPS_CLIENT_ID: 'i', UPS_CLIENT_SECRET: 's' }, async () => {
  ups._reset(); const a = await booked(['ZZ000000011'], 'Aramex'); const c = await booked(['1Z999AA10123456784'], 'UPS'); const seen = []; let down = false;
  global.fetch = async (url, o) => {
    if (down) return reply({}, 503); seen.push(new URL(url).pathname); if (/oauth/.test(url)) return reply({ access_token: 't' });
    if (/ups\.com/.test(url)) return reply({ trackResponse: { shipment: [{ package: [{ trackingNumber: '1Z999AA10123456784', deliveryDate: [{ type: 'SDD', date: '20261230' }], activity: [{ status: { type: 'I', description: 'Import customs clearance in progress', code: 'XX' }, gmtDate: '20261222', gmtTime: '10:15:00', location: { address: { city: 'Luqa', countryCode: 'MT' } } }] }] }] } });
    assert.deepEqual(JSON.parse(o.body).map((x) => x.number), ['ZZ000000011']); return reply({ code: 0, data: { accepted: [parcel17('ZZ000000011', [event17('2026-12-21T09:00:00Z', 'InTransit', 'InTransit_Departure', 'Departed')], { status: 'InTransit' })], rejected: [] } });
  };
  const warn = console.warn; console.warn = () => {};
  try {
    await T.refreshDue(); assert.equal(seen.filter((p) => /gettrackinfo/.test(p)).length, 1);
    assert.equal(a.get().track.status, 'in_transit'); assert.deepEqual([c.get().track.status, c.get().track.events[0].at, c.get().track.events[0].place], ['customs_clearance', Date.UTC(2026, 11, 22, 10, 15), 'Luqa, MT']);
    const n = seen.length; await T.refreshDue(); assert.equal(seen.length, n, 'not due again'); down = true; await T.refresh(a.get(), { force: true }); assert.equal(a.get().track.events.length, 1);
  } finally { global.fetch = realFetch; console.warn = warn; }
}));

test('late parcels are reported once, from the delivery time the customer was shown', async () => {
  const b = await booked(['QQ000000022']); const count = () => db.admin_notifications.all((n) => n.key === `ship-late:${b.id}`).length;
  assert.ok(!T.late().some((x) => x.id === b.id)); db.ship_bookings.update(b.id, (x) => ({ ...x, track: { at: Date.now(), events: [] }, events: x.events.map((e) => ({ ...e, at: e.at - 20 * 86400e3 })) }));
  await T.refreshDue(); await T.refreshDue(); assert.equal(count(), 1); assert.ok((await api('GET', '/api/admin/ship/control', null, boss)).body.alerts.delayed.some((x) => x.ref === b.ref));
});

test('cancelling: unpaid at once; paid is asked for and never refunded by itself; not after the carrier is booked', async () => {
  const make = async () => { const q = await Q.compare(BODY); return B.create({ quote_id: q.quote_id, option_id: q.options[0].id, ...PEOPLE }); }; const cancel = (v, t = v.token) => api('POST', `/api/ship/bookings/${v.ref}/cancel`, { t });
  const a = await make(); assert.equal((await cancel(a, 'wrong')).status, 404); assert.equal((await cancel(a)).body.status, 'cancelled');
  const p = await make(); await B.demoPay(p.ref, p.token); const r = await cancel(p); assert.deepEqual([r.body.status, r.body.cancel_requested], ['paid', true]); await cancel(p);
  const doc = db.ship_bookings.find((x) => x.ref === p.ref); assert.equal(doc.events.filter((e) => /asked to cancel/.test(e.note || '')).length, 1);
  assert.equal((await cancel(await booked(['RR000000033']))).status, 409);
});

test('apps from before shipping terms only get offers where "DDP, door to door" is true', async () => {
  const demo = require('../src/ship/demoProvider'); const real = demo.quote; demo.quote = async () => [row('ok'), row('dap', { terms: proof('DAP') }), row('none', { terms: undefined }), row('drop', { pickup: false, dropoff: true })];
  try {
    const old = await api('POST', '/api/ship/quotes', BODY); assert.deepEqual(old.body.options.map((o) => o.id), ['demo:ok']);
    const now = await api('POST', '/api/ship/quotes', { ...BODY, shows_terms: true }); assert.equal(now.body.options.length, 4);
  } finally { demo.quote = real; }
});

test('control centre: admins only, tests one provider without booking, saves switches and priorities', () => withEnv({ EUROSENDER_API_KEY: 'es_fake' }, async () => {
  for (const p of ['/api/admin/ship/control']) assert.equal((await api('GET', p)).status, 401); assert.equal((await api('POST', '/api/admin/ship/providers/dhl/test', {})).status, 401);
  assert.equal((await api('POST', '/api/admin/ship/providers/sf/test', {}, boss)).status, 409); assert.equal((await api('POST', '/api/admin/ship/providers/nope/test', {}, boss)).status, 404);
  const urls = []; global.fetch = async (url) => { urls.push(String(url)); return reply({ message: 'Invalid key' }, 403); };
  try { const t = await api('POST', '/api/admin/ship/providers/eurosender/test', {}, boss); assert.deepEqual([t.body.ok, t.body.provider.status], [false, 'credentials_required']); assert.ok(urls.every((u) => /quotes/.test(u))); } finally { global.fetch = realFetch; }
  assert.equal((await api('POST', '/api/admin/ship', { applications: ['sf'], priorities: [{ from: 'CN', to: '*', providers: ['dhl', 'ups'] }] }, boss)).status, 200);
  const c = (await api('GET', '/api/admin/ship/control', null, boss)).body; assert.equal(c.providers.find((p) => p.id === 'sf').status, 'contract_pending'); assert.equal(c.priorities.length, 1); assert.equal(c.errors[0].provider, 'eurosender'); assert.ok(!JSON.stringify(c).includes('es_fake'));
  assert.equal((await api('GET', '/api/ship/carriers')).body.carriers[0].id, 'eurosender');
}));

test('the capability document lists every provider', () => {
  const doc = fs.readFileSync(path.join(__dirname, '../docs/KINAN_SHIP_CARRIERS.md'), 'utf8');
  for (const p of R.PROVIDERS) assert.ok(doc.includes(`| ${p.name} |`), p.name);
});
