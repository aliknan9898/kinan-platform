'use strict';
/*
 * Per-employee Admin access (src/services/accounts/staffAccess.js): the owner grants each employee (operator) sections one by
 * one, as view or manage. Synthetic accounts only, temporary DATA_DIR, no network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'staffaccess-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', AI_AUTO_REVIEW: 'off', CAMPAIGNS_JSON: '[]', XMAS_AUTO: '0' });
for (const k of ['STRIPE_SECRET_KEY', 'CJ_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'DATABASE_URL']) delete process.env[k];

const auth = require('../src/auth');
const db = require('../src/db');
const staffAccess = require('../src/services/accounts/staffAccess');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const res = await fetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j };
}
const login = async (email, password) => (await api('POST', '/api/auth/login', { email, password, app: 'admin' })).body.token;
const T = {}; const ids = {};

test('every catalogue route is a real Admin route, and owner-only areas are never grantable', () => {
  const src = require('./support/server-source').serverSource();
  const registered = new Set([...src.matchAll(/^r\('([A-Z]+)', '([^']+)'/gm)].map((m) => `${m[1]} ${m[2]}`));
  for (const s of staffAccess.SECTIONS) {
    for (const [m, p] of s.view.concat(s.manage)) assert.ok(registered.has(`${m} ${p}`), `${s.id}: ${m} ${p} is not a registered route`);
    for (const [m] of s.view) assert.equal(m, 'GET', `${s.id}: view grants read-only routes`);
  }
  const all = staffAccess.SECTIONS.flatMap((s) => s.view.concat(s.manage)).map(([, p]) => p);
  for (const closed of ['/api/admin/team', '/api/admin/staff', '/api/admin/staff-access', '/api/admin/pricing', '/api/admin/backup', '/api/admin/payout-settings', '/api/admin/settings']) {
    assert.ok(!all.some((p) => p === closed || p.startsWith(closed + '/')), `${closed} must stay owner-only`);
  }
});

test('sanitize keeps only known sections and levels', () => {
  assert.deepEqual(staffAccess.sanitize({ orders: 'manage', users: 'manage', team: 'manage', tasks: 'admin', reports: 'view' }),
    { orders: 'manage', users: 'view', reports: 'view' });
  assert.deepEqual(staffAccess.sanitize(['orders']), {});
  assert.deepEqual(staffAccess.sanitize(null), {});
});

test('setup: owner creates an employee with no access', async () => {
  T.owner = await login('boss@x.com', 'adminpass1');
  const r = await api('POST', '/api/admin/staff', { email: 'emp@x.com', password: 'employee-pass-1', name: 'Employee', role: 'operator', access: { orders: 'view', bogus: 'manage' } }, T.owner);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.access, { orders: 'view' }, 'grants at creation are sanitised');
  ids.emp = r.body.id;
  T.emp = await login('emp@x.com', 'employee-pass-1');
  assert.ok(T.emp);
  // Start from nothing for the tests below
  assert.equal((await api('PATCH', `/api/admin/team/${ids.emp}`, { status: 'active', access: {} }, T.owner)).status, 200);
});

test('an employee without grants is refused everywhere outside their own routes', async () => {
  for (const p of ['/api/admin/orders', '/api/admin/tasks', '/api/admin/payouts', '/api/admin/users', '/api/admin/overview']) {
    assert.equal((await api('GET', p, null, T.emp)).status, 403, p);
  }
  assert.equal((await api('GET', '/api/admin/team-orders', null, T.emp)).status, 200, 'their own operator route still works');
  const me = (await api('GET', '/api/me', null, T.emp)).body;
  assert.deepEqual(me.access, {}); assert.deepEqual(me.access_tabs, []);
});

test('view opens reading only; manage opens actions; changes apply at once', async () => {
  let r = await api('PATCH', `/api/admin/team/${ids.emp}`, { status: 'active', access: { tasks: 'view', orders: 'view' } }, T.owner);
  assert.equal(r.status, 200); assert.deepEqual(r.body.access, { tasks: 'view', orders: 'view' });
  assert.equal((await api('GET', '/api/admin/tasks', null, T.emp)).status, 200);
  assert.equal((await api('GET', '/api/admin/orders', null, T.emp)).status, 200);
  assert.equal((await api('POST', '/api/admin/tasks', { title: 'Call supplier' }, T.emp)).status, 403, 'view cannot act');
  assert.equal((await api('GET', '/api/admin/payouts', null, T.emp)).status, 403, 'other sections stay closed');
  const me = (await api('GET', '/api/me', null, T.emp)).body;
  assert.deepEqual(me.access_tabs.sort(), ['orders', 'tasks']);

  await api('PATCH', `/api/admin/team/${ids.emp}`, { status: 'active', access: { tasks: 'manage' } }, T.owner);
  r = await api('POST', '/api/admin/tasks', { title: 'Call supplier' }, T.emp);
  assert.ok(r.status < 300, JSON.stringify(r.body));
  assert.equal((await api('GET', '/api/admin/orders', null, T.emp)).status, 403, 'a removed grant closes at once, same session');
});

test('employees cannot grant themselves access or open owner-only areas', async () => {
  assert.equal((await api('PATCH', `/api/admin/team/${ids.emp}`, { status: 'active', access: { payouts: 'manage' } }, T.emp)).status, 403);
  assert.equal((await api('GET', '/api/admin/staff-access', null, T.emp)).status, 403);
  assert.equal((await api('GET', '/api/admin/team', null, T.emp)).status, 403);
  assert.deepEqual(db.users.get(ids.emp).access, { tasks: 'manage' });
});

test('the owner sees the catalogue; a non-owner admin does not', async () => {
  const r = await api('GET', '/api/admin/staff-access', null, T.owner);
  assert.equal(r.status, 200);
  assert.ok(r.body.some((s) => s.id === 'payouts' && s.money && s.can_manage && s.label_ar));
  auth.createStaff({ email: 'admin2@x.com', password: 'admin-two-pass', name: 'Admin 2', role: 'admin' });
  const t = await login('admin2@x.com', 'admin-two-pass');
  assert.equal((await api('GET', '/api/admin/staff-access', null, t)).status, 403);
});

test('a suspended employee loses every grant', async () => {
  await api('PATCH', `/api/admin/team/${ids.emp}`, { status: 'suspended', access: { tasks: 'manage' } }, T.owner);
  assert.equal((await api('GET', '/api/admin/tasks', null, T.emp)).status, 401);
  assert.deepEqual(staffAccess.grantsOf(db.users.get(ids.emp)), {});
});
