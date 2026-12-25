// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// Admin → Customer cards: list, search, sort, pages and the customer card. Invented customers, temporary data, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'customers-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY']) delete process.env[k];
const db = require('../src/db');
const auth = require('../src/auth');
const shop = require('../src/services/storefront/shop');
const { server } = require('../src/server');
let base; const T = {}; const U = {};
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const get = async (p, token) => {
  const r = await fetch(base + p, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: r.status, body: await r.json() };
};
const list = async (qs = '') => (await get(`/api/admin/customers${qs}`, T.admin)).body;
const names = async (qs) => (await list(qs)).items.map((c) => c.name);

test.before(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}`;
  for (const role of ['admin', 'finance', 'support', 'procurement', 'warehouse', 'operator', 'seller']) T[role] = auth.createSession(db.users.insert({ email: `${role}@kinan.test`, role, status: 'active' })).token;
  const add = (key, x) => { U[key] = db.users.insert({ role: 'buyer', status: 'active', pass: 'scrypt$secret', google_sub: 'google-secret', stripe_customer: 'cus_secret', ...x }); };
  add('amal', { name: 'Amal', email: 'amal@example.test', kinan_id: 'KN0000AAAA', created_at: 1000, address_selected: 'adr_1', addresses: [{ id: 'adr_1', name: 'Amal', phone: '+35699000001', line1: '1 Test Street', city: 'Valletta', country_code: 'MT' }] });
  add('basim', { name: 'باسم', email: null, phone: '+356 9900 0002', kinan_id: 'KN0000BBBB', created_at: 2000 });
  add('carla', { name: 'Carla', email: 'carla@example.test', created_at: 3000 });
  add('gone', { name: 'Gone', email: null, status: 'deleted' });
  add('system', { name: 'System', email: null, system: true });
  shop.walletEntry(U.amal.id, 30, 'Refund'); shop.walletEntry(U.amal.id, -4.5, 'Shipping difference'); shop.walletEntry(U.basim.id, 50, 'Goodwill');
  const order = (u, x) => db.orders.insert({ buyer_id: u.id, currency: 'usd', lines: [], ...x });
  U.order = order(U.amal, { status: 'delivered', total: 12, created_at: 5000 });
  order(U.amal, { status: 'pending_payment', total: 20, wallet_applied: 5, created_at: 6000 });
});
test.after(() => { server.closeAllConnections(); server.close(); });

test('only admin, finance and support read customers', async () => {
  for (const p of ['/api/admin/customers', `/api/admin/customers/${U.amal.id}`]) {
    assert.equal((await get(p)).status, 401);
    for (const role of ['admin', 'finance', 'support']) assert.equal((await get(p, T[role])).status, 200, `${role} ${p}`);
    for (const role of ['procurement', 'warehouse', 'operator', 'seller']) assert.equal((await get(p, T[role])).status, 403, `${role} ${p}`);
    assert.equal((await get(p, auth.createSession(U.amal).token)).status, 403);
  }
});

test('the list holds real customers only, with the same balance as the wallet', async () => {
  const d = await list();
  assert.deepEqual(d.items.map((c) => c.name), ['Carla', 'باسم', 'Amal']);
  for (const c of d.items) assert.equal(c.balance, shop.walletOf(c.id).balance, c.name);
  const amal = d.items.find((c) => c.name === 'Amal');
  assert.deepEqual([amal.balance, amal.orders, amal.last_order_at, amal.kinan_id], [20.5, 2, 6000, 'KN0000AAAA']);
});

test('search finds the Kinan ID, name, email and phone however they are typed', async () => {
  const s = (q) => names(`?q=${encodeURIComponent(q)}`);
  assert.deepEqual(await s('kn 0000-aaaa'), ['Amal']);
  assert.deepEqual(await s('باسم'), ['باسم']);
  assert.deepEqual(await s('CARLA@example'), ['Carla']);
  assert.deepEqual(await s('+356 99000002'), ['باسم']);
  assert.deepEqual(await s('---'), []);
  assert.deepEqual(await s('nobody'), []);
});

test('sorting, and an unknown sort falls back to newest', async () => {
  assert.deepEqual(await names('?sort=balance'), ['باسم', 'Amal', 'Carla']);
  assert.deepEqual(await names('?sort=orders').then((x) => x[0]), 'Amal');
  assert.deepEqual(await names('?sort=oldest'), ['Amal', 'باسم', 'Carla']);
  assert.equal((await names('?sort=name')).length, 3);
  assert.equal((await list('?sort=constructor')).sort, 'newest');
});

test('the card shows the customer, wallet, orders and addresses, and no secrets', async () => {
  const { body } = await get(`/api/admin/customers/${U.amal.id}`, T.admin);
  assert.deepEqual([body.kinan_id, body.wallet.balance, body.wallet.reserved, body.wallet.entries.length, body.orders_total], ['KN0000AAAA', 20.5, 5, 2, 2]);
  assert.equal(body.orders[1].id, U.order.id); assert.equal(body.addresses[0].selected, true);
  const all = JSON.stringify([body, await list()]);
  assert.doesNotMatch(all, /scrypt|google-secret|cus_secret/);
  for (const id of [U.gone.id, U.system.id, 'usr_missing', db.users.find((u) => u.role === 'seller').id]) assert.equal((await get(`/api/admin/customers/${id}`, T.admin)).status, 404);
});

test('reading never creates a Kinan ID or changes the customer', async () => {
  const before = db.users.get(U.carla.id);
  await list(); assert.equal((await get(`/api/admin/customers/${U.carla.id}`, T.admin)).body.kinan_id, null);
  assert.deepEqual(db.users.get(U.carla.id), before);
});

test('pages hold 50 customers without repeats', async () => {
  for (let i = 0; i < 60; i++) db.users.insert({ role: 'buyer', status: 'active', name: `Page ${i}`, created_at: 100 });
  const [a, b, last] = [await list('?q=Page'), await list('?q=Page&page=2'), await list('?q=Page&page=99')];
  assert.deepEqual([a.total, a.pages, a.items.length, b.items.length, last.page], [60, 2, 50, 10, 2]);
  assert.equal(new Set([...a.items, ...b.items].map((c) => c.id)).size, 60);
});

test('the admin page opens the section and its labels have Arabic', () => {
  const html = read('public/admin.html'); const js = read('public/assets/admin-customers.js'); const ar = read('public/assets/i18n.js') + read('public/assets/i18n-staff.js');
  assert.match(html, /admin-customers\.js/); assert.match(html, /\['customers','Customer cards','admin finance support'\]/);
  for (const s of ['Customer cards', 'Search customers', 'Kinan ID, name, email or phone', 'Open card', 'Customer card', 'Adjust balance', 'Balance history', 'Held for unpaid orders', 'Given at next sign-in', 'No saved addresses.']) {
    assert.ok(js.includes(s) || html.includes(s), s); assert.ok(ar.includes(`'${s}': '`) || ar.includes(`"${s}": "`), s);
  }
});
