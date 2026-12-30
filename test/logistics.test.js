// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Shipping hub: companies with their own lines, departures, collection plans, stock, step messages and weekly offers.
   No network: every carrier, person and address is invented. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'logistics-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'EASYPOST_API_KEY', 'DHL_API_KEY', 'MALTAPOST_API_KEY', 'KINAN_SHIP_MODE', 'MALTA_WAREHOUSE']) delete process.env[k];
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', BREVO_API_KEY: 'test', MAIL_FROM: 'no@kinan.example' });
const mails = []; const realFetch = global.fetch;
global.fetch = async (url, opt) => {
  const u = String(url);
  if (u.startsWith('http://127.0.0.1')) return realFetch(url, opt);
  if (u === 'https://api.brevo.com/v3/smtp/email') mails.push(JSON.parse(opt.body));
  return new Response('{}');
};
const db = require('../src/db');
const auth = require('../src/auth');
const C = require('../src/ship/companies');
const quotes = require('../src/ship/quotes');
const collect = require('../src/services/collect');
const care = require('../src/services/parcelCare');
const S = require('../src/services/storedShip');
const W = require('../src/services/warehouse');
const cw = require('../src/services/customerWarehouses');
const hub = require('../src/services/logisticsHub');
const offers = require('../src/services/weeklyOffers');
const journey = require('../src/services/journey');
const { server } = require('../src/server');

const DAY = 86400e3; const boss = { id: 'usr_boss', email: 'boss@x.com' };
const settle = () => new Promise((r) => setTimeout(r, 30));
let base; let bossToken; let A; let B; let yiwu; let n = 0;
const call = async (method, p, body, token) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null) }; };
const person = (name, more = {}) => db.users.insert({ id: `usr_${name}`, name, role: 'buyer', email: `${name}@example.test`, status: 'active', lang: 'en', kinan_id: `KN0000000${name.toUpperCase()}`, ...more });
const put = (user = A, more = {}) => db.parcels.insert({ tracking: `CN${++n}`, order_id: null, status: 'received', customer_id: user.id, kinan_id: user.kinan_id, warehouse_key: yiwu, warehouse_name: 'Test Yiwu', received_at: Date.now(), weight_g: 400, length_cm: 20, width_cm: 15, height_cm: 5, ...more });
const RATE = { currency: 'EUR', first_g: 500, first_price: 10, step_g: 500, step_price: 2, max_g: 30000 };
const LINE = { name: 'Air EU', mode: 'air', countries: ['DE', 'FR'], departs: [2, 5], cutoff_days: 1, cutoff_hour: 18, days_min: 7, days_max: 12, rate: RATE, incoterm: 'DDP', active: true };
const company = (name, more = {}) => C.saveCompany(null, { name, contract_ref: `${name}-2026`, active: true, ...more }, boss);
const ask = { from: { country: 'CN', city: 'Yiwu', postal_code: '322000' }, to: { country: 'DE', city: 'Berlin', postal_code: '10115' }, parcels: [{ weight_kg: 1.2, length_cm: 20, width_cm: 15, height_cm: 10 }], goods: { value: 40, description: 'Shirts' } };

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  bossToken = (await call('POST', '/api/auth/login', { email: 'boss@x.com', password: 'adminpass1' })).body.token;
  A = person('a'); B = person('b');
  await cw.add({ name: 'Test Yiwu', country: 'cn', recipient: 'Test Person', line1: '1 Test Road', city: 'Yiwu', region: 'Zhejiang', postal_code: '322000', phone: '+86 10 0000 0000', local_address: '浙江省义乌市测试路1号', hours: 'Mon–Sat 9:00–18:00' });
  yiwu = (await cw.staffList()).find((w) => w.name === 'Test Yiwu').key;
});
test.after(() => { server.close(); global.fetch = realFetch; });

const fresh = journey.adminView(); // before any switch is touched
// The other tests here check the emails, so they are switched on
for (const x of fresh) journey.set(x.id, 'email', true);

test('departures follow the days, the closing time in China and the closed periods', () => {
  const l = { departs: [2, 5], cutoff_days: 1, cutoff_hour: 18, days_min: 5, days_max: 7 };
  const monday = Date.parse('2027-03-01T09:59:00Z'); // 17:59 in China
  assert.deepEqual(C.departures(l, { now: monday, count: 2 }).map((d) => d.departs_on), ['2027-03-02', '2027-03-05']);
  assert.equal(C.departures(l, { now: monday })[0].cutoff_at, Date.parse('2027-03-01T10:00:00Z'));
  assert.equal(C.departures(l, { now: monday + 60e3 })[0].departs_on, '2027-03-05', 'closed at 18:00 sharp');
  assert.equal(C.departures(l, { now: monday })[0].arrives_from, '2027-03-09', 'working days');
  C.saveClosures([{ from: '2027-03-02', to: '2027-03-06', note: 'Holiday' }]);
  assert.equal(C.departures(l, { now: monday })[0].departs_on, '2027-03-09');
  assert.throws(() => C.saveClosures([{ from: '2027-03-06', to: '2027-03-02' }]), (e) => e.status === 400);
  assert.throws(() => C.saveClosures([{ from: '2027-02-31', to: '2027-03-02' }]), (e) => e.status === 400);
  C.saveClosures([]);
});

test('price: first weight, steps, volume, surcharge, fee and the largest parcel', () => {
  const l = { rate: { currency: 'CNY', first_g: 500, first_price: 60, step_g: 500, step_price: 20, fee: 5, fuel_pct: 10, min_g: 1, max_g: 5000, divisor: 5000 } };
  const p = (weight_kg, s = 0) => ({ weight_kg, length_cm: s, width_cm: s, height_cm: s });
  assert.equal(C.cost(l, [p(0.5)]).amount, 71); // 60 × 1.1 + 5
  assert.equal(C.cost(l, [p(0.501)]).amount, 93); // one more step
  assert.equal(C.cost(l, [p(0.5, 20)]).billed_g, 1600, '20 cm cube counts by volume');
  assert.equal(C.cost(l, [p(5.001)]), null);
  assert.equal(C.cost(l, [p(0.5), p(0.5)]).amount, 137, 'the fee once per shipment');
});

test('each company is its own provider; Kinan puts their prices in one list', async () => {
  const one = company('Alpha', { margin_pct: 50 }); const two = company('Beta');
  await C.saveLine(null, { ...LINE, company_id: one.id }, boss); await C.saveLine(null, { ...LINE, company_id: two.id, name: 'Rail EU', mode: 'rail', rate: { ...RATE, first_price: 12 } }, boss);
  assert.deepEqual(C.providers().map((p) => p.name), ['Alpha', 'Beta']);
  const out = await quotes.compareInternal(ask, { warehouse_key: yiwu });
  assert.equal(out.demo, false, 'no example prices next to real companies');
  const [a, b] = ['Alpha', 'Beta'].map((x) => out.options.find((o) => o.carrier === x));
  assert.equal(a.cost_minor, 1400); assert.equal(a.profit_minor, 700, 'its own profit'); assert.equal(b.cost_minor, 1600); assert.equal(b.profit_minor, 0);
  assert.equal(a.incoterm, 'DDP'); assert.equal(a.bookable, true); assert.equal(a.price_source, 'price_list'); assert.ok(a.departure.departs_on);
  // Not for a parcel at somebody's address, whatever the request says
  const outside = await quotes.compareInternal({ ...ask, warehouse_key: yiwu, shipment: { warehouse_key: yiwu } });
  assert.equal(outside.options.length, 0);
  // Switching one off leaves the other alone
  C.saveCompany(one.id, { active: false }, boss);
  assert.deepEqual((await quotes.compareInternal(ask, { warehouse_key: yiwu })).options.map((o) => o.carrier), ['Beta']);
  C.removeCompany(one.id); assert.equal(db.ship_lines.all((l) => l.company_id === one.id).length, 0); assert.equal(db.ship_lines.all().length, 1);
});

test('without a contract reference the terms stay unconfirmed and cannot be booked; an ended price list is not offered', async () => {
  const c = company('Gamma', { contract_ref: '' }); const l = await C.saveLine(null, { ...LINE, company_id: c.id }, boss);
  let o = (await quotes.compareInternal(ask, { warehouse_key: yiwu })).options.find((x) => x.carrier === 'Gamma');
  assert.equal(o.bookable, false); assert.equal(o.incoterm, null);
  await C.saveLine(l.id, { valid_until: '2020-01-01' }, boss);
  o = (await quotes.compareInternal(ask, { warehouse_key: yiwu })).options.find((x) => x.carrier === 'Gamma'); assert.equal(o, undefined);
  assert.equal(C.adminList().find((x) => x.id === c.id).lines[0].problem, 'expired');
  C.removeCompany(c.id);
});

test('a line is checked before it is saved', async () => {
  const c = company('Delta'); const bad = (more) => assert.rejects(C.saveLine(null, { ...LINE, company_id: c.id, ...more }, boss), (e) => e.status === 400);
  await bad({ countries: ['XX'] }); await bad({ countries: ['LY'] }); await bad({ countries: [] }); await bad({ departs: [] }); await bad({ departs: [9] }); await bad({ days_max: 2 }); await bad({ mode: 'constructor' });
  await bad({ warehouse_keys: ['nope'] }); await bad({ rate: { ...RATE, currency: 'XXX' } }); await bad({ rate: { ...RATE, first_price: 0 } }); await bad({ rate: { ...RATE, step_price: 'free' } });
  assert.throws(() => company('delta'), (e) => e.status === 409);
  const l = await C.saveLine(null, { ...LINE, company_id: c.id, rate: { ...RATE, divisor: 6000 } }, boss);
  assert.equal((await C.saveLine(l.id, { rate: { divisor: '0' } }, boss)).rate.divisor, null); assert.equal((await C.saveLine(l.id, { active: false }, boss)).rate.first_price, 10, 'other fields stay');
  // A price list in yuan, at Kinan's own buying rate
  await C.saveLine(null, { ...LINE, company_id: c.id, rate: { ...RATE, currency: 'CNY', first_price: 72 } }, boss);
  const o = (await quotes.compareInternal(ask, { warehouse_key: yiwu })).options.find((x) => x.carrier === 'Delta');
  assert.equal(o.cost_minor, require('../src/ship/ddp').toEurMinor(76 / require('../src/config').config.cnyRate, 'USD'));
  C.removeCompany(c.id);
});

test('a stored parcel gets the companies’ prices, is booked by staff and followed to delivery', async () => {
  const p = put(); const q = await quotes.compare(await S.shipmentFor({ ...ask, stored_parcel: p.id }, A), { stored_parcel_id: p.id });
  const o = q.options.find((x) => x.carrier === 'Beta'); assert.ok(o); assert.equal(o.cost_minor, undefined, 'customers never see the cost');
  const Bk = require('../src/ship/bookings');
  const v = await Bk.create({ quote_id: q.quote_id, option_id: o.id, incoterm: 'DDP', receiver: { name: 'Test Receiver', phone: '+49 30 0000000', line1: '2 Test Road', postal_code: '10115' }, accept_terms: true, no_prohibited: true }, A);
  await Bk.demoPay(v.ref, v.token, A); const row = db.ship_bookings.find((x) => x.ref === v.ref);
  await Bk.bookManual(row.id, { tracking: 'YT0000000001' }, boss); S.handOver(p.id, boss);
  mails.length = 0; await Bk.delivered(row.id, boss); await settle();
  assert.equal(mails.filter((m) => /was delivered/.test(m.subject)).length, 1);
  assert.ok(db.user_notifications.find((x) => x.user_id === A.id && x.title === 'Your parcel left our warehouse'));
});

test('a collection plan waits, combines by itself when it is free, and names the best line', async () => {
  await assert.rejects(collect.start({ warehouse_key: yiwu, to_country: 'DE' }, B), (e) => e.status === 409, 'closed until an admin opens it');
  collect.saveSettings({ open: true, free_days: 30, wait_days: 14, warn_days: 5 }); care.saveSettings({ open: true, combine_minor: 0 }, boss); await cw.setEnabled(yiwu, true);
  const first = put(B); const plan = await collect.start({ warehouse_key: yiwu, to_country: 'DE', expected: 3 }, B);
  assert.equal(plan.status, 'collecting'); assert.equal(plan.arrived, 1);
  await assert.rejects(collect.start({ warehouse_key: yiwu, to_country: 'DE' }, B), (e) => e.status === 409);
  await assert.rejects(collect.stop(plan.id, A), (e) => e.status === 404, 'someone else’s plan does not exist');
  put(B); put(A); await collect.tick(); assert.equal(db.collect_plans.get(plan.id).status, 'collecting', 'another customer’s parcel does not count');
  const [seen] = (await collect.forCustomer(B)).plans;
  assert.equal(seen.advice.apart_minor, 2400); assert.equal(seen.advice.together_minor, 1400); assert.equal(seen.advice.saving_minor, 1000); assert.equal(seen.advice.cost_minor, undefined);
  put(B); await collect.tick();
  let p = db.collect_plans.get(plan.id); assert.equal(p.status, 'combining'); assert.equal(p.reason, 'complete'); assert.equal(p.parcel_ids.length, 3);
  const before = db.parcel_jobs.all().length; await collect.tick(); await collect.tick(); assert.equal(db.parcel_jobs.all().length, before, 'asked once');
  await care.combine(p.job_id, { weight_g: 1300 }, boss); await collect.tick(); p = db.collect_plans.get(plan.id); assert.equal(p.status, 'boxed');
  S.measure(p.box_id, { weight_g: 1300, length_cm: 30, width_cm: 20, height_cm: 15 }, boss); mails.length = 0; await collect.tick(); await collect.tick(); await settle();
  assert.equal(mails.filter((m) => /choose a shipping line/.test(m.subject)).length, 1, 'one message'); assert.match(mails[0].textContent, /Beta · Rail EU/);
  assert.equal(db.parcels.get(first.id).box_id, p.box_id);
  W.sendStored(p.box_id, { carrier: 'Beta', tracking: 'BT1' }, boss); await collect.tick(); assert.equal(db.collect_plans.get(plan.id).status, 'shipped');
});

test('a paid service waits for the customer and the price shown; the wait and the free storage also end a plan', async () => {
  care.saveSettings({ combine_minor: 200 }, boss); const D = person('d');
  put(D); put(D); const plan = await collect.start({ warehouse_key: yiwu, to_country: 'DE', expected: 2 }, D);
  assert.equal(plan.status, 'ready'); assert.equal(plan.combine_minor, 400);
  await assert.rejects(collect.confirm(plan.id, D, 0), (e) => e.status === 409); assert.equal(db.collect_plans.get(plan.id).status, 'ready', 'still there after a refusal');
  const [one, two] = await Promise.allSettled([collect.confirm(plan.id, D, 400), collect.confirm(plan.id, D, 400)]);
  assert.deepEqual([one.status, two.status].sort(), ['fulfilled', 'rejected'], 'a double tap opens one request'); assert.equal(one.value.status_label, 'Waiting for payment');
  await care.requestCancel(one.value.job_id, D); await collect.tick(); assert.equal(db.collect_plans.get(plan.id).status, 'ready');
  await collect.stop(plan.id, D);
  const s = collect.settings(); const now = Date.now(); const at = (days) => [{ received_at: now - days * DAY, weight_g: 1 }];
  assert.equal(collect.due({ wait_days: 14 }, at(13), s, now), null); assert.equal(collect.due({ wait_days: 14 }, at(14), s, now), 'waited'); assert.equal(collect.due({ wait_days: 90 }, at(25), s, now), 'storage');
});

test('before the free storage ends the customer is told once, in their language, by app and email', async () => {
  const old = person('old'); put(old, { received_at: Date.now() - 120 * DAY });
  const E = person('e', { lang: 'ar' }); put(E, { received_at: Date.now() - 26 * DAY }); mails.length = 0;
  await collect.tick(); await collect.tick(); await settle();
  const mine = mails.filter((m) => m.to[0].email === E.email); assert.equal(mine.length, 1); assert.match(mine[0].subject, /التخزين المجاني/);
  assert.equal(db.user_notifications.all((x) => x.user_id === E.id).length, 1);
  assert.equal(db.user_notifications.all((x) => x.user_id === old.id).length, 0, 'free storage that ended long ago is not "ending"');
  assert.equal(mails.filter((m) => m.to[0].email === old.email).length, 0);
});

test('step emails are off until an admin switches one on; the phone message and the bell are not', async () => {
  const G = person('g'); mails.length = 0; const send = (key) => journey.tell('parcel_measured', G.id, { key, vars: { kg: 1, size: '1' } });
  assert.ok(fresh.every((x) => x.email === false && x.push === true));
  journey.set('parcel_measured', 'email', false); await send('g1'); assert.equal(mails.length, 0); assert.equal(db.user_notifications.all((x) => x.user_id === G.id).length, 1);
  journey.set('parcel_measured', 'email', true); await send('g2'); assert.equal(mails.length, 1);
  journey.set('parcel_measured', 'push', false); assert.deepEqual([journey.wants('parcel_measured', 'email'), journey.wants('parcel_measured', 'push')], [true, false]); journey.set('parcel_measured', 'push', true);
  journey.set('parcel_measured', 'email', false); await send('g3'); assert.equal(mails.length, 1);
});

test('the bell of the shop has the switch for the weekly offers', () => {
  const src = fs.readFileSync(path.join(__dirname, '../public/assets/notifications.js'), 'utf8');
  assert.match(src, /if \(app === 'shop'\) await offers\(\)/); assert.match(src, /'PUT', \{ app: input\.checked \}/);
});

test('every step has both languages, one email per step, and a switch', async () => {
  for (const [id, s] of Object.entries(journey.STEPS)) for (const l of ['en', 'ar']) { assert.ok(s[l][0], id); assert.equal(typeof s[l][1], 'function', id); assert.equal(/[\u0600-\u06FF]/.test(s[l][0]), l === 'ar', id); }
  mails.length = 0; const F = person('f'); const send = (key) => journey.tell('order_parcel', F.id, { key, ref: 'ABCD1234', url: '/#/orders/x', vars: { got: 1, total: 3 } });
  await send('k1'); await send('k1'); assert.equal(mails.length, 1); assert.match(mails[0].textContent, /1 of 3 parcels/);
  journey.set('order_parcel', 'email', false); await send('k2'); assert.equal(mails.length, 1); journey.set('order_parcel', 'email', true);
  assert.throws(() => journey.set('nope', 'email', false), (e) => e.status === 400); assert.throws(() => journey.set('order_ready', 'push', false), (e) => e.status === 409);
});

test('the shop order says how many parcels are in, and each stage is emailed', async () => {
  const o = db.orders.insert({ buyer_id: A.id, status: 'awaiting_parcels', paid_at: 1, currency: 'EUR', lines: [{ title: 'Cup', qty: 1, seller_id: 's' }], shipping_address: { name: 'T', city: 'Berlin', country: 'Germany', country_code: 'DE', line1: '1' }, timeline: [],
    sub_orders: [{ outer_purchase_id: 'x', status: 'WAIT_BUYER_CONFIRM_GOODS', logistics: [] }] });
  for (const t of ['SO1', 'SO2']) db.parcels.insert({ tracking: t, order_id: o.id, status: 'expected' });
  mails.length = 0; W.receive({ tracking: 'SO1', weight_g: 100 }, boss); await settle(); assert.match(mails.map((m) => m.subject).join('|'), /A parcel of your order arrived/);
  mails.length = 0; W.receive({ tracking: 'SO2', weight_g: 100 }, boss); await settle();
  assert.equal(db.orders.get(o.id).status, 'ready_to_ship'); assert.deepEqual(mails.map((m) => m.subject.split(' — ')[0]), ['Your order is complete in our warehouse']);
});

test('warehouses: Chinese address and hours reach staff and customers; a list is saved whole or not at all', async () => {
  const [mine] = (await cw.addressesFor('KN12345678')).filter((w) => w.name === 'Test Yiwu'); assert.match(mine.local_address, /义乌市测试路1号 · ID KN12345678/); assert.equal(mine.hours, 'Mon–Sat 9:00–18:00');
  const w = (name, more = {}) => ({ name, country: 'CN', recipient: 'Test', line1: `${name} road`, city: name, ...more }); const count = async () => (await cw.staffList()).length; const had = await count();
  await assert.rejects(cw.addMany([w('Ningbo'), w('Xiamen', { line1: '' })]), /Row 2/); assert.equal(await count(), had);
  await assert.rejects(cw.addMany([w('Ningbo'), w('Ningbo')]), (e) => e.status === 409); assert.equal(await count(), had);
  await cw.addMany([w('Ningbo'), w('Xiamen')]); assert.equal(await count(), had + 2);
  assert.equal((await cw.staffList()).find((x) => x.name === 'Ningbo').open, false, 'closed to customers until opened');
  const cover = hub.coverage(await cw.staffList()); assert.equal(cover.find((x) => x.en === 'Ningbo').warehouses, 1); assert.equal(cover.find((x) => x.en === 'Chengdu').warehouses, 0);
  await cw.edit(yiwu, { hours: 'Daily' }); assert.equal((await cw.staffList()).find((x) => x.key === yiwu).hours, 'Daily'); await assert.rejects(cw.remove(yiwu), (e) => e.status === 409, 'parcels are inside');
});

test('hub: stock by warehouse, moves, capacity and what to do now; admins only', async () => {
  const buyer = auth.createSession(A).token; const staff = auth.createSession(db.users.insert({ email: 'wh@x.com', role: 'warehouse', name: 'W', status: 'active' })).token; const U = '/api/admin/logistics';
  for (const t of [null, buyer, staff]) assert.ok([401, 403].includes((await call('GET', U, null, t)).status));
  assert.equal((await call('GET', '/api/warehouse/schedule', null, buyer)).status, 403);
  const plan = (await call('GET', '/api/warehouse/schedule', null, staff)).body; assert.ok(plan.departures.length); assert.doesNotMatch(JSON.stringify(plan), /rate|price|margin/);
  const p = put(A, { length_cm: null }); let v = (await call('PUT', `${U}/capacity`, { warehouse_key: yiwu, capacity: 1 }, bossToken)).body;
  assert.ok(v.todo.some((x) => x.code === 'full')); assert.ok(v.todo.some((x) => x.code === 'measure')); assert.equal(v.stock.parcels.find((x) => x.id === p.id).state, 'measure');
  const ningbo = v.warehouses.find((w) => w.name === 'Ningbo').key;
  v = (await call('PATCH', `${U}/parcels/${p.id}`, { warehouse_key: ningbo, location: 'B-2' }, bossToken)).body; const row = v.stock.parcels.find((x) => x.id === p.id);
  assert.equal(row.warehouse_key, ningbo); assert.equal(row.location, 'B-2'); assert.deepEqual(db.parcels.get(p.id).moves[0].from, ['Test Yiwu', null]);
  const c = await call('POST', `${U}/compare`, { warehouse_key: yiwu, to_country: 'DE', to_city: 'Berlin', to_postal_code: '10115', box: ask.parcels[0], value: 40 }, bossToken); assert.equal(c.status, 200); assert.equal(c.body.options[0].carrier, 'Beta');
  const held = put(A); const q = await quotes.compare(await S.shipmentFor({ ...ask, stored_parcel: held.id }, A), { stored_parcel_id: held.id });
  await require('../src/ship/bookings').create({ quote_id: q.quote_id, option_id: q.options[0].id, receiver: { name: 'Test Receiver', phone: '+49 30 0000000', line1: '2 Test Road' }, accept_terms: true, no_prohibited: true }, A);
  assert.equal((await call('PATCH', `${U}/parcels/${held.id}`, { warehouse_key: ningbo }, bossToken)).status, 409, 'a booked parcel stays');
});

test('ready orders of one customer to one address are suggested as one box', () => {
  const ship = { name: 'Group Test', city: 'Paris', country: 'France', country_code: 'FR', line1: '9', postal_code: '75001' };
  const order = (address) => db.orders.insert({ buyer_id: B.id, status: 'ready_to_ship', lines: [{ title: 'x', qty: 1 }], shipping_address: address, timeline: [] });
  order(ship); order(ship); order({ ...ship, line1: '10' });
  const g = hub.orderGroups().filter((x) => x.recipient === 'Group Test'); assert.equal(g.length, 1); assert.equal(g[0].orders.length, 2);
});

test('customers cannot reach collection plans while Kinan Ship is closed', async () => { assert.equal((await call('GET', '/api/ship/collect', null, auth.createSession(A).token)).status, 404); });

test('weekly offers: closed by default, once a week, app for all, email only on request, and one tap to stop', async () => {
  const seller = db.sellers.insert({ shop_name: 'Kinan', status: 'active', user_id: 'x' });
  const item = (id, sold) => db.listings.insert({ id, seller_id: seller.id, title: `Lamp ${id}`, title_ar: `مصباح ${id}`, status: 'active', currency: 'USD', images: ['https://img.example/a.jpg'], sourcing: { orders: sold }, skus: [{ mp_sku_id: `${id}s`, price: 20, stock: 50, cost_sale: 5 }], category: 'home' });
  item('lst_one', 5000); item('lst_two', 90000);
  db.settings.insert({ id: 'deals', day: 'x', ends: Date.now() + DAY, items: [{ id: 'lst_one', pct: 20 }] });
  const friday = Date.parse('2027-01-08T16:30:00Z'); // 17:30 in Malta
  assert.equal(offers.openWeek(friday), null); assert.equal(await offers.tick(friday), 0);
  offers.saveSettings({ on: true, day: 5, hour: 17 });
  assert.equal(offers.openWeek(friday - 3600e3), null, 'before the hour'); assert.equal(offers.openWeek(friday), '2027-01-04'); assert.equal(offers.openWeek(friday + DAY), null);
  offers.setPreference(A, { email: true }); offers.setPreference(B, { app: false }); mails.length = 0;
  const bell = (u) => db.user_notifications.all((x) => x.user_id === u.id && x.url === '/#/deals').length;
  assert.ok(await offers.tick(friday) > 1); assert.equal(await offers.tick(friday + 600e3), 0, 'not twice');
  assert.equal(bell(A), 1); assert.equal(bell(B), 0); assert.deepEqual(mails.map((m) => m.to[0].email), [A.email]);
  const [m] = mails; assert.match(m.subject, /Up to 20% off/); assert.match(m.headers['List-Unsubscribe'], /^<https:\/\/kinan\.example\/api\/offers\/stop\?/); assert.match(m.htmlContent, /Stop weekly offers/); assert.match(m.htmlContent, /Lamp lst_two/);
  const stop = base + m.headers['List-Unsubscribe'].slice(1, -1).replace('https://kinan.example', '');
  assert.equal((await fetch(stop)).status, 200); assert.equal(offers.preference(A).email, true, 'a scanner opening the link changes nothing');
  assert.equal((await fetch(stop, { method: 'POST' })).status, 200); assert.equal(offers.preference(A).email, false);
  assert.equal((await fetch(stop.replace(/t=.{5}/, 't=aaaaa'), { method: 'POST' })).status, 404);
});

test('every label of the hub and of the collection page has Arabic text', () => {
  const vm = require('vm'); const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); const main = read('public/assets/i18n.js');
  for (const [page, words] of [['public/assets/admin-logistics.js', 'public/assets/i18n-staff.js'], ['public/assets/ship-collect.js', 'public/assets/i18n-ship.js']]) {
    const dict = {}; const patterns = []; vm.runInNewContext(read(words), { window: { KinanLang: 1 }, KinanLang: { add: (d, p) => { Object.assign(dict, d); patterns.push(...(p || [])); } } });
    const has = (s) => s in dict || main.includes(`'${s}':`) || main.includes(`"${s}":`) || patterns.some(([re]) => re.test(s)); const src = read(page).replace(/^.*const esc = .*$/m, '');
    const labels = [...src.matchAll(/>([^<>${}`\n;=]*[A-Za-z]{2}[^<>${}`\n;=]*)</g)].map((m) => m[1].trim()).concat([...src.matchAll(/(?:field|number|check|none)\('([^']+)'/g)].map((m) => m[1]), [...src.matchAll(/const (?:TABS|MODE|DAY|TODO|STATE|PROBLEM|GROUPS|SOURCE|WHY) = \{(.*?)\};/g)].flatMap((m) => [...m[1].matchAll(/: \[?'([^']+)'/g)].map((x) => x[1])));
    assert.ok(labels.length > 10, page); for (const s of labels) assert.ok(has(s), `${page}: ${s}`);
  }
  const staff = read('public/assets/i18n-staff.js'); for (const [en,,,, goods] of hub.HUBS) assert.ok(staff.includes(JSON.stringify(goods)), en);
});
