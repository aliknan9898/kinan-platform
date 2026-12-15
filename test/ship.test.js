// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-ship-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';
process.env.TAOBAO_APP_KEY = '';
delete process.env.KINAN_SHIP_MODE;
delete process.env.KINAN_SHIP_SANDBOX;

const db = require('../src/db');
const auth = require('../src/auth');
const ship = require('../src/ship/quotes');
const settings = require('../src/ship/settings');
const { server } = require('../src/server');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const reset = () => settings.set({ ...settings.DEFAULTS }, null, []);
test.beforeEach(() => { reset(); settings.set({ preview: true }, null, []); });
/** A signed-in person of one role, as request headers. */
function signIn(role) {
  const u = db.users.insert({ email: `${role}-${Math.random()}@kinan.test`, role, name: role, status: 'active' });
  return { Authorization: `Bearer ${auth.createSession(u).token}`, 'Content-Type': 'application/json' };
}

const parcel = { weight_kg: 3, length_cm: 30, width_cm: 20, height_cm: 15 };
const body = (x = {}) => ({ from: { country: 'GB', city: 'London', postal_code: 'W1' }, to: { country: 'MT', city: 'Valletta' }, parcels: [parcel], ...x });
const post = (b, headers = signIn('support')) => fetch(`${base}/api/ship/quotes`, { method: 'POST', headers, body: JSON.stringify(b) });
const offer = (x = {}) => ({ code: 'a', carrier: 'A', service: 'S', cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 2, ...x });

test('customers cannot open Kinan Ship', async () => {
  for (const value of [undefined, '', '1', 'live', 'demo']) {
    if (value === undefined) delete process.env.KINAN_SHIP_MODE; else process.env.KINAN_SHIP_MODE = value;
    assert.equal((await fetch(`${base}/ship`)).status, 404);
    assert.equal((await fetch(`${base}/api/ship/config`)).status, 404);
    assert.equal((await post(body(), {})).status, 404);
  }
  assert.equal((await fetch(`${base}/warehouse`)).status, 200, 'the staff warehouse is not affected');
});

test('the preview page is served, marked as a preview and kept out of search engines', async () => {
  const headers = signIn('support');
  const r = await fetch(`${base}/ship`, { headers });
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<title>Kinan Ship<\/title>/);
  assert.match(html, /noindex/);
  assert.match(html, /\/assets\/ship\.js\?v=/);
  const m = await (await fetch(`${base}/assets/ship.webmanifest`)).json();
  assert.equal(m.start_url, '/ship');
  const c = await (await fetch(`${base}/api/ship/config`, { headers })).json();
  assert.equal(c.demo, true);
  const codes = c.countries.map(([x]) => x);
  for (const x of ['GB', 'MT', 'CN']) assert.ok(codes.includes(x), x);
  assert.ok(!codes.includes('RU'));
  assert.equal(new Set(codes).size, codes.length);
});

test('UK to Malta returns several offers with price and speed, cheapest first', async () => {
  const r = await post(body());
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.demo, true);
  assert.equal(j.customs_expected, true);
  assert.equal(j.options.length, 4);
  assert.deepEqual(j.options.map((o) => o.price_minor), [...j.options.map((o) => o.price_minor)].sort((a, b) => a - b));
  assert.equal(j.options.filter((o) => o.cheapest).length, 1);
  assert.equal(j.options.find((o) => o.fastest).days_max, 2);
  for (const o of j.options) { assert.ok(Number.isInteger(o.price_minor)); assert.match(o.carrier, /^Demo carrier/); assert.ok(!('cost_minor' in o), 'cost stays private'); }
});

test('charged weight uses the higher of real and volumetric weight for each parcel', () => {
  assert.equal(ship.parseShipment(body()).chargeable_kg, 3);
  assert.equal(ship.parseShipment(body({ parcels: [{ weight_kg: 1, length_cm: 50, width_cm: 40, height_cm: 30 }] })).chargeable_kg, 12);
  assert.equal(ship.parseShipment(body({ parcels: [{ ...parcel, weight_kg: 2.1 }, parcel] })).chargeable_kg, 5.5);
});

test('customs is expected outside one country and the EU', () => {
  assert.equal(ship.customsExpected('MT', 'MT'), false);
  assert.equal(ship.customsExpected('DE', 'MT'), false);
  assert.equal(ship.customsExpected('GB', 'MT'), true);
  assert.equal(ship.customsExpected('CN', 'GB'), true);
});

test('bad shipments are refused with a message for each field', async () => {
  const r = await post({ from: { country: 'RU', city: 'x' }, to: { country: 'MT' }, parcels: [{ weight_kg: 0, length_cm: 'abc', width_cm: 20, height_cm: 900 }] });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys((await r.json()).details).sort(), ['from.country', 'parcels.0.height_cm', 'parcels.0.length_cm', 'parcels.0.weight_kg', 'to.city']);
  for (const b of [null, [], {}, { parcels: 'x' }, body({ parcels: [null] }), body({ parcels: Array(11).fill(parcel) }), body({ parcels: [{ ...parcel, weight_kg: true }] }),
    body({ parcels: [{ weight_kg: 5, length_cm: 200, width_cm: 100, height_cm: 100 }] }), body({ from: { country: 'UA', city: 'Donetsk' } })]) {
    assert.throws(() => ship.parseShipment(b), (e) => e.status === 400 && Object.keys(e.details).length > 0);
  }
});

test('one carrier failing, hanging or answering nonsense does not hide the others', async () => {
  const good = { id: 'good', quote: async () => [offer()] };
  const bad = { id: 'bad', quote: () => { throw new Error('down'); } };
  const slow = { id: 'slow', quote: () => new Promise(() => {}) };
  const odd = { id: 'odd', quote: async () => [null, offer({ currency: 'USD' }), offer({ cost_minor: 0 }), offer({ cost_minor: 'x' }), offer({ days_max: 0 })] };
  const out = await ship.compare(body(), { list: [bad, slow, odd, good], timeoutMs: 20 });
  assert.deepEqual(out.options.map((o) => o.id), ['good:a']);
  assert.equal(out.partial, true);
  await assert.rejects(ship.compare(body(), { list: [bad, slow], timeoutMs: 20 }), { status: 503 });
});

test('profit is the higher of the percentage and the minimum', async () => {
  const list = [{ id: 'x', quote: async () => [offer({ cost_minor: 1001 })] }];
  const price = async (patch) => { settings.set(patch, null, []); return (await ship.compare(body(), { list })).options[0].price_minor; };
  assert.equal(await price({ margin_pct: 10 }), 1102);
  assert.equal(await price({ margin_pct: 12.5 }), 1127);
  assert.equal(await price({ min_profit_minor: 300 }), 1301);
  assert.equal(await price({ margin_pct: 50 }), 1502);
});

test('wrong settings are refused and change nothing', () => {
  const known = ['demo:express'];
  settings.set({ margin_pct: 7 }, null, known);
  for (const bad of [null, {}, { margin_pct: -1 }, { margin_pct: 101 }, { margin_pct: '10' }, { margin_pct: NaN }, { min_profit_minor: 1.5 }, { min_profit_minor: 10001 }, { preview: 'yes' }, { disabled: 'x' }, { disabled: ['nope'] }, { margin_pct: 20, disabled: ['nope'] }]) {
    assert.throws(() => settings.set(bad, null, known), { status: 400 }, JSON.stringify(bad));
  }
  assert.equal(settings.get().margin_pct, 7);
});

test('only admins reach the Kinan Ship section, and every change is in the audit trail', async () => {
  for (const [h, status] of [[{}, 401], [signIn('buyer'), 403], [signIn('support'), 403]]) {
    assert.equal((await fetch(`${base}/api/admin/ship`, { headers: h })).status, status);
    for (const p of ['/api/admin/ship', '/api/admin/ship/check']) assert.equal((await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: '{}' })).status, status);
  }
  const h = signIn('admin');
  const save = (b) => fetch(`${base}/api/admin/ship`, { method: 'POST', headers: h, body: JSON.stringify({ ...b, updated_at: ship.adminView().updated_at }) });
  const saved = await (await save({ margin_pct: 10, min_profit_minor: 250, disabled: ['demo:post'] })).json();
  assert.equal(saved.margin_pct, 10);
  assert.equal(saved.services.find((x) => x.id === 'demo:post').on, false);
  assert.equal((await save({ margin_pct: 500 })).status, 400);
  assert.ok(db.audit.all((a) => a.path === '/api/admin/ship' && a.status === 200 && a.actor.role === 'admin').length >= 1);

  const check = await (await fetch(`${base}/api/admin/ship/check`, { method: 'POST', headers: h, body: JSON.stringify(body()) })).json();
  assert.equal(check.options.length, 3, 'the switched-off service is gone');
  for (const o of check.options) { assert.equal(o.price_minor, o.cost_minor + o.profit_minor); assert.ok(o.profit_minor >= 250); }
  const seen = await (await post(body())).json();
  assert.deepEqual(seen.options.map((o) => o.price_minor), check.options.map((o) => o.price_minor), 'customers get the same prices');
  assert.ok(seen.options.every((o) => !('cost_minor' in o) && !('profit_minor' in o)));
});

test('the staff preview opens /ship for staff only, and closes again', async () => {
  reset();
  const open = async (h) => [(await fetch(`${base}/ship`, { headers: h })).status, (await fetch(`${base}/api/ship/config`, { headers: h })).status, (await fetch(`${base}/api/ship/quotes`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body()) })).status];
  const admin = signIn('admin'); const support = signIn('support');
  assert.deepEqual(await open(admin), [404, 404, 404]);
  settings.set({ preview: true }, null, []);
  assert.deepEqual(await open(admin), [200, 200, 200]);
  assert.deepEqual(await open(support), [200, 200, 200]);
  for (const h of [{}, signIn('buyer'), signIn('seller')]) assert.deepEqual(await open(h), [404, 404, 404]);
  settings.set({ preview: false }, null, []);
  assert.deepEqual(await open(admin), [404, 404, 404]);
});

test('every label in the admin section has Arabic text', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const dict = {}; const patterns = [];
  const KinanLang = { add: (d, p) => { Object.assign(dict, d); patterns.push(...(p || [])); } };
  vm.runInNewContext(read('public/assets/i18n-staff.js'), { window: { KinanLang }, KinanLang });
  const main = read('public/assets/i18n.js');
  const has = (s) => s in dict || main.includes(`'${s}':`) || patterns.some(([re]) => re.test(s));
  const src = read('public/assets/admin-ship.js');
  const labels = [...src.matchAll(/>([^<>${}`\n;=]*[A-Za-z]{2}[^<>${}`\n;=]*)</g)].map((m) => m[1].trim()).concat([...src.matchAll(/(?:country|number)\('\w+', '([^']+)'/g)].map((m) => m[1]));
  assert.ok(labels.length > 25, String(labels.length));
  for (const s of [...labels, 'Delivery countries', 'Not connected. Prices are examples only.', '2–4 working days']) assert.ok(has(s), `label: ${s}`);
});

test('every label on the page and every server message has Arabic text', () => {
  let dict; let patterns;
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  vm.runInNewContext(read('public/assets/i18n-ship.js'), { window: { KinanLang: 1 }, KinanLang: { add: (d, p) => { dict = d; patterns = p; } } });
  const has = (s) => s in dict || patterns.some(([re]) => re.test(s));
  const html = read('public/ship.html').replace(/<!--[\s\S]*?-->/g, '').replace(/<head>[\s\S]*<\/head>/, '').replace(/<span dir="ltr" data-no-tr>.*?<\/span>/g, '');
  for (const s of html.replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.trim()).filter((x) => /[A-Za-z]/.test(x))) assert.ok(has(s), `page: ${s}`);
  let details; try { ship.parseShipment({ from: { country: 'UA', city: 'Donetsk' }, parcels: [{}, { weight_kg: 5, length_cm: 200, width_cm: 100, height_cm: 100 }] }); } catch (e) { details = e.details; }
  for (const s of [...Object.values(details), 'Up to 10 parcels per shipment', 'Add at least one parcel', '2–4 working days', '4 offers · charged weight 5.5 kg']) assert.ok(has(s), `message: ${s}`);
});

test('address fields must be bounded strings without silent truncation', () => {
  for (const patch of [{ country: 'GBX' }, { city: {} }, { city: 'x'.repeat(81) }, { postal_code: ['x'] }, { postal_code: '1'.repeat(17) }]) {
    assert.throws(() => ship.parseShipment(body({ from: { ...body().from, ...patch } })), { status: 400 });
  }
});

test('malformed provider rows never appear and provider errors stay private', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const rows = [{ code: undefined }, { code: ' ' }, { carrier: {} }, { service: '' }, { tracked: 'false' }, { cost_minor: 2 ** 53 }];
  const provider = { id: 'mock', quote: () => rows.map(offer) };
  const failed = { id: 'failed', quote() { throw Error('private payload'); } };
  const out = await ship.compare(body(), { list: [failed, provider, { id: 'ok', quote: () => [offer()] }] });
  assert.deepEqual(out.options.map(o => o.id), ['ok:a']);
  assert.doesNotMatch(JSON.stringify(warn.mock.calls.map(c => c.arguments)), /private payload/);
  await assert.rejects(ship.compare(body(), { list: [provider] }), { status: 503 });
});

test('compute exact basis points and exclude unsafe totals', async () => {
  settings.set({ margin_pct: 100 }, null, []);
  const list = [{ id: 'mock', quote: () => [offer({ cost_minor: Number.MAX_SAFE_INTEGER }), offer({ code: 'b', cost_minor: 100 })] }];
  assert.deepEqual((await ship.compare(body(), { list })).options.map(o => o.price_minor), [200]);
});

test('two admins cannot overwrite the same settings snapshot', async () => {
  const updated_at = ship.adminView().updated_at;
  const save = (margin_pct, version) => fetch(base + '/api/admin/ship', {
    method: 'POST', headers: signIn('admin'), body: JSON.stringify({ updated_at: version, margin_pct })
  });
  const results = await Promise.all([save(12, updated_at), save(13, updated_at)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal((await save(50)).status, 400);
  assert.equal((await save(20, ship.adminView().updated_at)).status, 200);
});

test('sender page omits staff navigation and explains empty results neutrally', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
  assert.doesNotMatch(read('ship.html'), /href="\/warehouse"/);
  assert.match(read('assets/ship.js'), /No offers are available for this shipment/);
  assert.match(read('assets/i18n-ship.js'), /No offers are available for this shipment/);
});

test('scrolling to focused results leaves room for the sticky header', () => {
  const css = fs.readFileSync(path.join(__dirname, '../public/assets/ship.css'), 'utf8');
  const shared = fs.readFileSync(path.join(__dirname, "../public/assets/kinan.css"), "utf8");
  const header = Number(shared.match(/\.topbar \.wrap\s*\{[^}]*min-height:\s*(\d+)px/)[1]);
  const offset = Number(css.match(/#results\s*\{[^}]*scroll-margin-block-start:\s*(\d+)px/)?.[1] || 0);
  assert.ok(offset > header, "Results title must clear the top bar");
});

test('goods are validated together and never echoed in offers', async () => {
  const goods = { category: 'books', description: 'Private contents', value_minor: 1250 };
  assert.deepEqual(ship.parseShipment(body({ goods })).goods, goods);
  assert.doesNotMatch(JSON.stringify(await ship.compare(body({ goods }))), /Private contents/);
  for (const patch of [{ category: 'bad' }, { description: ' ' }, { description: 'a'.repeat(161) }, { value_minor: 1.2 }, { value_minor: 0 }]) {
    assert.equal((await post(body({ goods: { ...goods, ...patch } }))).status, 400);
  }
});

test('unique anonymous snapshots preserve prices until exactly 15 minutes', async (t) => {
  const records = require('../src/ship/records');
  const now = t.mock.method(Date, 'now', () => 1000);
  const a = (await ship.compare(body())).options[0];
  const snapshot = records.get(a.quote_id);
  assert.deepEqual(Object.keys(snapshot).sort(), ['currency', 'days_max', 'days_min', 'expires_at', 'id', 'issued_at', 'pickup', 'price_minor', 'quote_id']);
  assert.ok(Object.isFrozen(snapshot));
  settings.set({ margin_pct: 100 }, null, []);
  const b = (await ship.compare(body())).options[0];
  assert.notEqual(a.quote_id, b.quote_id);
  assert.notEqual(snapshot.price_minor, b.price_minor);
  now.mock.mockImplementation(() => 900999);
  assert.equal(records.get(a.quote_id).price_minor, a.price_minor);
  now.mock.mockImplementation(() => 901000);
  assert.equal(records.get(a.quote_id), undefined);
});

test('collection and maximum days filter on the upper delivery bound', () => {
  const { filterOffers } = require('../public/assets/ship-tools');
  const home = offer({ pickup: true });
  const drop = offer({ pickup: false, days_max: 4 });
  const rows = [home, drop];
  assert.deepEqual(filterOffers(rows, 'home', '2'), [home]);
  assert.deepEqual(filterOffers(rows, 'drop', '3'), []);
  assert.deepEqual(filterOffers(rows, 'drop', ''), [drop]);
  assert.deepEqual(filterOffers(rows, 'any', ''), rows);
});

test('saved sizes allow only three feasible dimensions', () => {
  const { readSizes } = require('../public/assets/ship-tools');
  const storage = { getItem: () => JSON.stringify([[30, 20, 10], [200, 150, 100], [0, 1, 2], [1, 2, 3, 'name'], ['1', 2, 3], {}]) };
  assert.deepEqual(readSizes(storage), [[30, 20, 10]]);
});

test('sandbox quotes require opt-in and a key, never redirect or mix with invented carriers', async (t) => {
  const provider = require('../src/ship/eurosenderProvider');
  const original = process.env;
  process.env = { ...original, NODE_ENV: 'test', KINAN_SHIP_SANDBOX: '1' };
  delete process.env.EUROSENDER_SANDBOX_KEY;
  t.after(() => { process.env = original; });
  const row = { name: 'express', serviceSubtype: 'door_to_door', courierId: 42, edt: '1-3',
    price: { original: { gross: 12.34, currencyCode: 'EUR' } } };
  const mock = t.mock.method(global, 'fetch', async (url, opts) => {
    assert.equal(url, 'https://sandbox-api.eurosender.com/v1/quotes');
    assert.equal(opts.redirect, 'error');
    assert.ok(opts.signal);
    const payload = JSON.parse(opts.body);
    assert.deepEqual(payload.shipment.pickupAddress, { country: 'GB', city: 'London', zip: 'W1' });
    assert.equal(payload.parcels.packages[0].value, 12);
    return Response.json({ options: { serviceTypes: [row, { ...row, edt: '?' }, { ...row, price: null }] } });
  });
  const goods = { category: 'books', description: 'Books', value_minor: 1200 };
  const shipment = body({ goods });
  assert.deepEqual(await provider.quote(shipment, {}), []);
  process.env.EUROSENDER_SANDBOX_KEY = 'mock';
  assert.deepEqual(await provider.quote(body({ goods, parcels: [parcel, parcel] }), {}), []);
  assert.deepEqual(await provider.quote(body({ goods: { ...goods, value_minor: 1201 } }), {}), []);
  assert.equal(mock.mock.callCount(), 0);
  const out = await ship.compare(shipment);
  assert.equal(out.options.length, 1);
  assert.equal(out.options[0].price_minor, 1234);
  assert.equal(out.options[0].carrier, 'Sandbox service');
  assert.equal(out.options[0].tracked, null);
  assert.equal(out.options[0].days_max, 3);
  assert.equal(mock.mock.callCount(), 1);
  mock.mock.mockImplementation(async () => Response.json({}, { status: 422 }));
  await assert.rejects(ship.compare(shipment), { status: 503 });
  process.env.NODE_ENV = 'production';
  assert.equal(provider.enabled(), false);
});

test('all sandbox service labels have Arabic translations in both views', () => {
  for (const file of ['i18n-staff.js', 'i18n-ship.js']) {
    const labels = {};
    const KinanLang = { add: d => Object.assign(labels, d) };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/assets', file), 'utf8'), { window: { KinanLang }, KinanLang });
    for (const row of require('../src/ship/eurosenderProvider').services()) {
      assert.match(labels[row.service], /[\u0600-\u06ff]/);
    }
  }
});
