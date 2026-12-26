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
process.env.ADMIN_GOOGLE_EMAILS = 'ship-owner@kinan.test';
delete process.env.KINAN_SHIP_MODE;

const db = require('../src/db');
const auth = require('../src/auth');
const ship = require('../src/ship/quotes');
const settings = require('../src/ship/settings');
const { server } = require('../src/server');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const reset = () => settings.set({ ...settings.DEFAULTS }, null, []);
test.beforeEach(() => { process.env.KINAN_SHIP_MODE = 'demo'; reset(); });
/** What /ship shows: the app, or the page for customers. */
const screen = async (headers) => { const res = await fetch(`${base}/ship`, { headers }); const html = await res.text(); return res.status === 200 ? (html.includes('/assets/ship.js') ? 'app' : html.includes('Opening soon') ? 'soon' : 'other') : res.status; };
/** A signed-in person of one role, as request headers. */
function signIn(role) {
  const u = db.users.insert({ email: `${role}-${Math.random()}@kinan.test`, role, name: role, status: 'active' });
  return { Authorization: `Bearer ${auth.createSession(u).token}`, 'Content-Type': 'application/json' };
}

const parcel = { weight_kg: 3, length_cm: 30, width_cm: 20, height_cm: 15 };
const goods = { value: 50, description: 'Cotton T-shirts', items: 1 };
const body = (x = {}) => ({ from: { country: 'GB', city: 'London', postal_code: 'W1' }, to: { country: 'MT', city: 'Valletta' }, parcels: [parcel], goods, ...x });
const post = (b) => fetch(`${base}/api/ship/quotes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const offer = (x = {}) => ({ code: 'a', carrier: 'A', service: 'S', cost_minor: 1000, currency: 'EUR', days_min: 1, days_max: 2, pickup: true, ddp: true, ...x });

test('customers cannot open Kinan Ship', async () => {
  for (const value of [undefined, '', '1', 'live']) {
    if (value === undefined) delete process.env.KINAN_SHIP_MODE; else process.env.KINAN_SHIP_MODE = value;
    assert.equal(await screen(), 'soon');
    assert.equal((await fetch(`${base}/api/ship/config`)).status, 404);
    assert.equal((await post(body())).status, 404);
  }
  assert.equal((await fetch(`${base}/warehouse`)).status, 200, 'the staff warehouse is not affected');
});

test('the preview page is served, marked as a preview and kept out of search engines', async () => {
  const r = await fetch(`${base}/ship`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<title>Kinan Ship<\/title>/);
  assert.match(html, /noindex/);
  assert.match(html, /\/assets\/ship\.js\?v=/);
  const m = await (await fetch(`${base}/assets/ship.webmanifest`)).json();
  assert.equal(m.start_url, '/ship');
  const c = await (await fetch(`${base}/api/ship/config`)).json();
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
  assert.equal(j.options.length, 3, 'the drop-off postal offer is left out: door to door only');
  assert.equal(j.incoterm, 'DDP'); assert.equal(j.door_to_door, true);
  assert.deepEqual(j.options.map((o) => o.price_minor), [...j.options.map((o) => o.price_minor)].sort((a, b) => a - b));
  assert.equal(j.options.filter((o) => o.cheapest).length, 1);
  assert.equal(j.options.find((o) => o.fastest).days_max, 2);
  for (const o of j.options) { assert.ok(Number.isInteger(o.price_minor)); assert.equal(o.price_minor, o.shipping_minor + o.duties_taxes_minor); assert.ok(o.duties_taxes_minor > 0, 'GB to MT pays EU duty and VAT'); assert.equal(o.incoterm, 'DDP'); assert.match(o.carrier, /^Demo carrier/); assert.ok(!('cost_minor' in o), 'cost stays private'); }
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
  const price = async (patch) => { settings.set(patch, null, []); return (await ship.compare(body(), { list })).options[0].shipping_minor; };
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
  const save = (b) => fetch(`${base}/api/admin/ship`, { method: 'POST', headers: h, body: JSON.stringify(b) });
  const saved = await (await save({ margin_pct: 10, min_profit_minor: 250, ddp_fee_minor: 150, disabled: ['demo:ground'] })).json();
  assert.equal(saved.margin_pct, 10); assert.equal(saved.ddp_fee_minor, 150);
  assert.equal(saved.services.find((x) => x.id === 'demo:ground').on, false);
  assert.equal((await save({ margin_pct: 500 })).status, 400);
  assert.ok(db.audit.all((a) => a.path === '/api/admin/ship' && a.status === 200 && a.actor.role === 'admin').length >= 1);

  const check = await (await fetch(`${base}/api/admin/ship/check`, { method: 'POST', headers: h, body: JSON.stringify(body()) })).json();
  assert.equal(check.options.length, 2, 'the switched-off service and the drop-off service are gone');
  assert.deepEqual(check.excluded, { switched_off: 1, not_door_to_door: 1, not_ddp: 0 });
  for (const o of check.options) {
    assert.equal(o.shipping_minor, o.cost_minor + o.profit_minor); assert.ok(o.profit_minor >= 250);
    assert.equal(o.ddp_fee_minor, 150); assert.equal(o.duties_taxes_minor, o.duty_minor + o.tax_minor + o.fees_minor + 150);
    assert.equal(o.price_minor, o.shipping_minor + o.duties_taxes_minor);
  }
  const seen = await (await post(body())).json();
  assert.deepEqual(seen.options.map((o) => o.price_minor), check.options.map((o) => o.price_minor), 'customers get the same prices');
  assert.ok(seen.options.every((o) => !('cost_minor' in o) && !('profit_minor' in o) && !('ddp_fee_minor' in o)));
  assert.ok(!('excluded' in seen));
});

test('the staff preview opens /ship for staff only, and closes again', async () => {
  delete process.env.KINAN_SHIP_MODE;
  const open = async (h) => [await screen(h), (await fetch(`${base}/api/ship/config`, { headers: h })).status, (await fetch(`${base}/api/ship/quotes`, { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body()) })).status];
  const admin = signIn('admin'); const support = signIn('support');
  assert.deepEqual(await open(admin), ['soon', 404, 404]);
  settings.set({ preview: true }, null, []);
  assert.deepEqual(await open(admin), ['app', 200, 200]);
  assert.deepEqual(await open(support), ['app', 200, 200]);
  const dl = await fetch(`${base}/download/ship`, { headers: support });
  const page = await dl.text();
  assert.equal(dl.status, 200);
  assert.match(page, /<h1>Download Kinan Ship<\/h1>/);
  assert.match(page, /href="\/ship\?install=1"/);
  assert.doesNotMatch(page, /Kinan (Shop|Seller)<\/h2>/);
  for (const h of [{}, signIn('buyer'), signIn('seller')]) assert.deepEqual(await open(h), ['soon', 404, 404]);
  settings.set({ preview: false }, null, []);
  assert.deepEqual(await open(admin), ['soon', 404, 404]);
});

test('the owner, signed in with Google on a customer account, opens Kinan Ship even with the preview off', async () => {
  delete process.env.KINAN_SHIP_MODE;
  settings.set({ preview: false }, null, []);
  const u = db.users.insert({ email: 'ship-owner@kinan.test', role: 'buyer', google_sub: 'g1', name: 'Owner', status: 'active' });
  const h = { Authorization: `Bearer ${auth.createSession(u).token}`, 'Content-Type': 'application/json' };
  assert.equal(await screen(h), 'app', 'preview off: the owner still gets in');
  assert.equal((await fetch(`${base}/api/ship/config`, { headers: h })).status, 200);
  // Staff and customers do not, until the owner turns the preview on
  const staff = db.users.insert({ email: 'ship-support@kinan.test', role: 'support', name: 'Support', status: 'active' });
  const sh = { Authorization: `Bearer ${auth.createSession(staff).token}` };
  assert.equal(await screen(sh), 'soon');
  assert.equal((await fetch(`${base}/api/ship/config`, { headers: sh })).status, 404);
  assert.equal((await fetch(`${base}/api/admin/ship`, { method: 'POST', headers: h, body: '{"preview":true}' })).status, 200);
  assert.equal(await screen(sh), 'app', 'preview on: staff get in');
  assert.equal(await screen(h), 'app');
  settings.set({ preview: false }, null, []);
});

test('the customer page shows no price and no carrier, and stays out of search engines', async () => {
  delete process.env.KINAN_SHIP_MODE;
  const html = await (await fetch(`${base}/ship`)).text();
  assert.match(html, /noindex/);
  assert.doesNotMatch(html, /€|Demo carrier|webmanifest|\/warehouse/);
});

test('every label in the admin section has Arabic text', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const dict = {}; const patterns = [];
  const KinanLang = { add: (d, p) => { Object.assign(dict, d); patterns.push(...(p || [])); } };
  vm.runInNewContext(read('public/assets/i18n-staff.js'), { window: { KinanLang }, KinanLang });
  const main = read('public/assets/i18n.js');
  const has = (s) => s in dict || main.includes(`'${s}':`) || main.includes(`"${s}":`) || patterns.some(([re]) => re.test(s));
  const control = read('public/assets/admin-ship-control.js'); const src = read('public/assets/admin-ship.js') + control;
  // The control centre keeps its status, ability and stage names in tables
  const tables = [...control.matchAll(/const (?:STATUS|GROUP|CAP|HOW|STAGE|DOCS) = \{(.*)\};/g)].flatMap((m) => [...m[1].matchAll(/: \[?'([^']+)'/g)].map((x) => x[1]));
  assert.ok(tables.length > 30, String(tables.length));
  const labels = [...src.matchAll(/>([^<>${}`\n;=]*[A-Za-z]{2}[^<>${}`\n;=]*)</g)].map((m) => m[1].trim()).concat([...src.matchAll(/(?:country|number)\('\w+', '([^']+)'/g)].map((m) => m[1]));
  assert.ok(labels.length > 25, String(labels.length));
  for (const s of [...labels, ...tables, 'Not connected. Prices are examples only.', '2–4 working days']) assert.ok(has(s), `label: ${s}`);
});

test('every label on the page and every server message has Arabic text', () => {
  let dict; let patterns;
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  vm.runInNewContext(read('public/assets/i18n-ship.js'), { window: { KinanLang: 1 }, KinanLang: { add: (d, p) => { dict = d; patterns = p; } } });
  const has = (s) => s in dict || patterns.some(([re]) => re.test(s));
  const html = (read('public/ship.html') + read('public/ship-soon.html')).replace(/<!--[\s\S]*?-->/g, '').replace(/<head>[\s\S]*?<\/head>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<span dir="ltr" data-no-tr>.*?<\/span><\/span>/g, '');
  for (const s of html.replace(/<[^>]+>/g, '\n').split('\n').map((x) => x.trim()).filter((x) => /[A-Za-z]/.test(x))) assert.ok(has(s), `page: ${s}`);
  let details; try { ship.parseShipment({ from: { country: 'UA', city: 'Donetsk' }, parcels: [{}, { weight_kg: 5, length_cm: 200, width_cm: 100, height_cm: 100 }] }); } catch (e) { details = e.details; }
  for (const s of [...Object.values(details), 'Up to 10 parcels per shipment', 'Add at least one parcel', '2–4 working days', '4 offers · charged weight 5.5 kg']) assert.ok(has(s), `message: ${s}`);
});
