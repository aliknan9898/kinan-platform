'use strict';
/* Control centre: maintenance and pauses block the right things and never the webhooks, staff apps or sign-in. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ctl-'));
const db = require('../src/db');
const C = require('../src/services/admin/appControl');
const { server } = require('../src/server');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const admin = db.users.insert({ email: 'a@kinan.test', role: 'admin', name: 'A', status: 'active' });
const nobody = () => null; const staff = () => ({ role: 'admin' }); const buyer = () => ({ role: 'buyer' });

test('defaults: everything open', () => {
  const s = C.status();
  assert.deepStrictEqual([s.shop, s.seller, s.checkout, s.signups], ['open', 'open', true, true]);
  assert.strictEqual(C.gate('GET', '/', nobody), null);
});

test('shop maintenance: pages and shop API held, webhooks, staff apps, sign-in and seller untouched', () => {
  C.set({ shop: 'maintenance' }, admin);
  assert.strictEqual(C.gate('GET', '/', nobody).kind, 'maintenance');
  assert.strictEqual(C.gate('GET', '/p/lst_1', buyer).kind, 'maintenance');
  assert.strictEqual(C.gate('GET', '/api/catalog', nobody).api, true);
  for (const p of ['/webhooks/stripe', '/webhooks/taobao', '/webhooks/cj', '/admin', '/api/admin/orders', '/warehouse', '/api/warehouse/receive', '/api/auth/login', '/oauth/callback', '/healthz', '/assets/kinan.css', '/terms', '/api/app-status'])
    assert.strictEqual(C.gate('POST', p, nobody), null, p);
  assert.strictEqual(C.gate('GET', '/seller', nobody), null, 'Seller Center stays open');
  assert.strictEqual(C.gate('GET', '/', staff), null, 'staff can check the shop');
  C.set({ shop: 'open' }, admin);
});

test('checkout pause holds only paying; sign-up pause holds only new accounts', () => {
  C.set({ checkout: false, signups: false }, admin);
  assert.strictEqual(C.gate('GET', '/api/catalog', nobody), null);
  assert.strictEqual(C.gate('POST', '/api/buyer/checkout', buyer).kind, 'checkout');
  assert.strictEqual(C.gate('POST', '/api/buyer/orders/ord_1/card-payment', buyer).kind, 'checkout');
  assert.strictEqual(C.gate('POST', '/api/auth/register', nobody).kind, 'signups');
  assert.strictEqual(C.gate('POST', '/api/auth/login', nobody), null);
  C.set({ checkout: true, signups: true }, admin);
});

test('checkout pause also holds Kinan Ship bookings; staff and price checks pass', () => {
  C.set({ checkout: false }, admin);
  assert.strictEqual(C.gate('POST', '/api/ship/bookings', buyer).kind, 'checkout');
  assert.strictEqual(C.gate('POST', '/api/ship/bookings/shb_1/demo-pay', buyer).kind, 'checkout');
  assert.strictEqual(C.gate('POST', '/api/ship/quotes', buyer), null, 'comparing prices stays open');
  assert.strictEqual(C.gate('GET', '/api/ship/bookings/shb_1', buyer), null, 'a booking can still be followed');
  assert.strictEqual(C.gate('POST', '/api/ship/bookings', staff), null, 'staff are never held');
  C.set({ checkout: true }, admin);
});

const PAYMENTS = ['/api/buyer/checkout', '/api/buyer/orders/ord_1/card-payment', '/api/buyer/orders/ord_1/pay-wallet', '/api/buyer/orders/ord_1/apply-wallet',
  '/api/buyer/orders/ord_1/pay-shipping-due', '/api/buyer/giftcards', '/api/seller/ebay/orders/ord_1/pay', '/api/ship/bookings'];
// A payment already made must still be recorded, and nothing here starts a charge
const STAY_OPEN = ['/api/buyer/orders/ord_1/confirm-card', '/api/buyer/giftcards/gc_1/confirm', '/api/buyer/giftcards/redeem', '/api/buyer/orders/ord_1/remove-wallet', '/webhooks/stripe'];

test('checkout pause covers gift cards, unpaid orders and eBay seller payments', () => {
  C.set({ checkout: false }, admin);
  for (const p of PAYMENTS) assert.strictEqual(C.gate('POST', p, buyer)?.kind, 'checkout', p);
  for (const p of STAY_OPEN) assert.strictEqual(C.gate('POST', p, buyer), null, p);
  assert.strictEqual(C.gate('GET', '/api/buyer/giftcards', buyer), null, 'cards already sent stay visible');
  C.set({ checkout: true }, admin);
  for (const p of PAYMENTS) assert.strictEqual(C.gate('POST', p, buyer), null, p);
});

test('PAYMENTS_PAUSED=1 holds every payment, for staff too, whatever the switches say', async (t) => {
  const old = process.env.PAYMENTS_PAUSED;
  t.after(() => { C.set({ seller: 'open', checkout: true }, admin); if (old === undefined) delete process.env.PAYMENTS_PAUSED; else process.env.PAYMENTS_PAUSED = old; });
  process.env.PAYMENTS_PAUSED = '1';
  for (const who of [buyer, staff]) {
    for (const p of PAYMENTS) assert.strictEqual(C.gate('POST', p, who)?.kind, 'checkout', p);
    for (const p of STAY_OPEN) assert.strictEqual(C.gate('POST', p, who), null, p);
  }
  C.set({ seller: 'maintenance' }, admin);
  assert.strictEqual(C.gate('POST', '/api/seller/ebay/orders/ord_1/pay', staff)?.kind, 'checkout');
  const r = await fetch(base + '/api/buyer/giftcards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 503);
  assert.strictEqual((await r.json()).paused, 'checkout');
  process.env.PAYMENTS_PAUSED = '0';
  assert.strictEqual(C.gate('POST', '/api/buyer/giftcards', buyer), null);
});

test('a pause answers with an Arabic copy for the apps', async () => {
  C.set({ checkout: false }, admin);
  const r = await fetch(base + '/api/ship/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.strictEqual(r.status, 503);
  const body = await r.json();
  assert.strictEqual(body.paused, 'checkout');
  assert.match(body.error, /paused/);
  assert.match(body.error_ar, /متوقفة/);
  C.set({ checkout: true }, admin);
});

test('public config lists the Kinan Ship download links only when they are https', async (t) => {
  const old = [process.env.SHIP_ANDROID_URL, process.env.SHIP_IOS_URL];
  t.after(() => { for (const [k, v] of [['SHIP_ANDROID_URL', old[0]], ['SHIP_IOS_URL', old[1]]]) if (v === undefined) delete process.env[k]; else process.env[k] = v; });
  process.env.SHIP_ANDROID_URL = 'https://play.google.com/store/apps/details?id=example';
  process.env.SHIP_IOS_URL = 'http://not-secure.example';
  const links = (await (await fetch(base + '/api/config/public')).json()).app_links;
  assert.strictEqual(links.ship_android, 'https://play.google.com/store/apps/details?id=example');
  assert.strictEqual(links.ship_ios, undefined);
});

test('validation and the maintenance page', () => {
  assert.throws(() => C.set({ shop: 'closed' }, admin), /open or maintenance/);
  assert.throws(() => C.set({ until: 'not a date' }, admin), /valid date/);
  C.set({ message_en: 'Back at <b>10</b>', message_ar: 'نعود الساعة 10', until: '2026-12-01T10:00:00Z' }, admin);
  const html = C.page('shop');
  assert.match(html, /Back at &lt;b&gt;10&lt;\/b&gt;/, 'message is escaped');
  assert.match(html, /نعود الساعة 10/);
  assert.match(html, /2026-12-01 10:00 UTC/);
  assert.match(C.page('seller'), /logo-seller\.png/);
});

test('over HTTP: 503 page with Retry-After, JSON for the API, webhooks still answered', async () => {
  C.set({ shop: 'maintenance' }, admin);
  const r = await fetch(base + '/'); assert.strictEqual(r.status, 503); assert.ok(r.headers.get('retry-after'));
  assert.match(await r.text(), /We’ll be right back/);
  const a = await fetch(base + '/api/catalog'); assert.strictEqual(a.status, 503); assert.strictEqual((await a.json()).maintenance, true);
  assert.notStrictEqual((await fetch(base + '/webhooks/ebay/deletion', { method: 'POST', body: '{}' })).status, 503);
  assert.strictEqual((await fetch(base + '/healthz')).status, 200);
  assert.strictEqual((await (await fetch(base + '/api/app-status')).json()).shop, 'maintenance');
  C.set({ shop: 'open' }, admin);
  assert.strictEqual((await fetch(base + '/')).status, 200);
});

test('health telemetry is owner-only and reports the effective checkout pause', async (t) => {
  const auth = require('../src/auth');
  const { config } = require('../src/config');
  const ownerEmail = 'owner-health@kinan.test';
  config.adminGoogleEmails.push(ownerEmail);
  t.after(() => config.adminGoogleEmails.splice(config.adminGoogleEmails.indexOf(ownerEmail), 1));
  const owner = db.users.insert({ email: ownerEmail, role: 'admin', status: 'active' });
  const headers = (user) => ({ Authorization: 'Bearer ' + auth.createSession(user).token });
  const ownerHeaders = headers(owner);
  assert.strictEqual((await fetch(base + '/api/admin/system/health', { headers: headers(admin) })).status, 403);
  const old = process.env.PAYMENTS_PAUSED;
  process.env.PAYMENTS_PAUSED = '1';
  t.after(() => { if (old === undefined) delete process.env.PAYMENTS_PAUSED; else process.env.PAYMENTS_PAUSED = old; });
  const result = await fetch(base + '/api/admin/system/health', { headers: ownerHeaders });
  assert.strictEqual(result.status, 200);
  const data = await result.json();
  assert.strictEqual(data.controls.checkout_paused, true);
  assert.strictEqual(data.database.mode, 'json');
  assert.ok(data.memory.heap_limit_mib > 0);
  assert.deepStrictEqual(Object.keys(data).sort(), ['active_jobs', 'checked_at', 'controls', 'database', 'memory', 'uptime_seconds']);

  const audit = require('../src/services/shipping/deliveryAudit');
  t.mock.method(audit, 'status', () => ({ per_country: true }));
  assert.strictEqual((await fetch(base + '/api/admin/delivery-audit', { method: 'POST', headers: headers(admin) })).status, 403);
  const blocked = await fetch(base + '/api/admin/delivery-audit', { method: 'POST', headers: ownerHeaders });
  assert.strictEqual(blocked.status, 409);
  assert.strictEqual((await blocked.json()).error, 'Delivery is managed per country');
});

test('mobile home is admin-only, validates before saving and publishes only display fields', async () => {
  const url = base + '/api/admin/mobile-home';
  const headers = { Authorization: 'Bearer ' + require('../src/auth').createSession(admin).token, 'Content-Type': 'application/json' };
  const write = data => fetch(url, { method: 'PUT', headers, body: JSON.stringify(data) });
  assert.ok([401, 403].includes((await fetch(url)).status));
  const initial = await (await fetch(url, { headers })).json();
  assert.equal(initial.sort, 'new');
  const data = { ...initial, ar: 'أهلاً', sort: 'price_desc', campaign: false };
  assert.equal((await write({ ...data, id: 'app_control', privateField: true })).status, 200);
  for (const bad of [{ en: 'x'.repeat(161) }, { sort: 'bad' }, { deals: 'false' }, { color: 'url()' }]) {
    assert.equal((await write({ ...data, ...bad })).status, 400);
  }
  assert.deepStrictEqual((await (await fetch(base + '/api/config/public')).json()).mobile_home, data);
});
