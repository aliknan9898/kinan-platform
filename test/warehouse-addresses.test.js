// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* One list of warehouses (Admin → Customer warehouses) serves the warehouse page, Kinan Ship and the customer. Fake addresses. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wh-addr-'));
for (const k of ['STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'BREVO_API_KEY', 'EASYPOST_API_KEY']) delete process.env[k];
Object.assign(process.env, { KINAN_SHIP_MODE: 'demo', ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');
let base; let boss; let staff; let buyer; let key;
const call = async (method, p, body, token) => {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};
const login = async (email, password) => (await call('POST', '/api/auth/login', { email, password })).body.token;
const MALTA = { name: 'Test Malta', country: 'mt', recipient: 'Test Person', line1: '1 Test Street', city: 'Valletta', postal_code: 'VLT 1000', phone: '+356 2100 0000' };
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = await login('boss@x.com', 'adminpass1');
  const session = (email, role) => auth.createSession(db.users.insert({ email, role, name: 'Test', status: 'active' })).token;
  staff = session('wh@x.com', 'warehouse'); buyer = session('buyer@x.com', 'buyer');
  key = (await call('POST', '/api/admin/customer-warehouses', MALTA, boss)).body.warehouses.find((w) => w.custom).key;
});
test.after(() => server.close());

test('warehouse staff see an added warehouse; customers cannot read the staff list', async () => {
  const w = (await call('GET', '/api/warehouse/addresses', null, staff)).body.warehouses.find((x) => x.key === key);
  assert.equal(w.line1, '1 Test Street'); assert.equal(w.open, false);
  assert.equal((await call('GET', '/api/warehouse/addresses', null, buyer)).status, 403);
  assert.equal((await call('GET', '/api/warehouse/addresses')).status, 401);
});

test('a scan records its warehouse; an update without one keeps it; an unknown one is refused', async () => {
  const r = await call('POST', '/api/warehouse/receive', { tracking: 'MT100', warehouse: key }, staff);
  assert.equal(r.body.readback.warehouse, 'Test Malta');
  await call('POST', '/api/warehouse/receive', { tracking: 'MT100', update: true, location: 'B-1' }, staff);
  assert.equal(db.parcels.find((p) => p.tracking === 'MT100').warehouse_key, key);
  assert.equal((await call('POST', '/api/warehouse/receive', { tracking: 'MT200', warehouse: 'nope' }, staff)).status, 400);
  assert.equal(db.parcels.find((p) => p.tracking === 'MT200'), undefined);
});

test('Kinan Ship: visitors get none, a customer only open ones with their ID, an admin all', async () => {
  const list = async (t) => (await call('GET', '/api/ship/warehouses', null, t)).body.warehouses;
  assert.deepEqual(await list(), []); assert.deepEqual(await list(buyer), []);
  assert.ok((await list(boss)).some((w) => w.key === key));
  // Malta is Kinan's own operation: it cannot be opened, and one opened earlier stays hidden from customers
  assert.equal((await call('PATCH', '/api/admin/customer-warehouses', { key, enabled: true }, boss)).status, 409);
  const id = 'set_customer_warehouses'; db.settings.update(id, { enabled: { [key]: true } });
  assert.deepEqual(await list(buyer), []);
  assert.equal((await list(boss)).find((w) => w.key === key).open, false);
  const de = (await call('POST', '/api/admin/customer-warehouses', { ...MALTA, name: 'Test Berlin', country: 'de', city: 'Berlin' }, boss)).body.warehouses.find((w) => w.name === 'Test Berlin').key;
  await call('PATCH', '/api/admin/customer-warehouses', { key: de, enabled: true }, boss);
  const [w, ...more] = await list(buyer); assert.equal(more.length, 0);
  assert.match(w.line1, /^1 Test Street · ID KN/); assert.deepEqual(await list(), []);
});

test('the warehouse page and app no longer say China', () => {
  for (const f of ['public/warehouse.html', 'public/assets/warehouse.webmanifest', 'warehouse/lib/l10n/warehouse_en.arb', 'warehouse/lib/l10n/warehouse_ar.arb']) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), /China|الصين/, f);
});
