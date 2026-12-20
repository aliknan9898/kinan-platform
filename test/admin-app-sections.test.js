'use strict';
/*
 * The KINAN Admin Flutter app (admin/) keeps its own copy of the 20 permission sections (it cannot read the
 * server's catalogue before sign-in, and the Shop app's store-policy check forbids shipping the list in shared
 * tokens). This test keeps that copy, its labels and the overview's previous-period revenue in step with the server.
 * Temporary DATA_DIR, synthetic orders only, no network.
 */
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-admin-app-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
delete process.env.PG_URL;
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const staffAccess = require('../src/services/staffAccess');
const ADMIN = path.join(__dirname, '../admin');

test('admin app sections match staffAccess ids, order and Money flags', () => {
  const dart = fs.readFileSync(path.join(ADMIN, 'lib/core/sections.dart'), 'utf8');
  const app = [...dart.matchAll(/\(id: '([^']+)', money: (true|false)\)/g)].map(([, id, money]) => ({ id, money: money === 'true' }));
  assert.deepEqual(app, staffAccess.SECTIONS.map(({ id, money }) => ({ id, money: Boolean(money) })));
  assert.equal(app.length, 20);
  assert.equal(app.filter((s) => s.money).length, 7);
});

test('admin app section labels match the server catalogue in English and Arabic', () => {
  const en = JSON.parse(fs.readFileSync(path.join(ADMIN, 'lib/l10n/admin_en.arb'), 'utf8'));
  const ar = JSON.parse(fs.readFileSync(path.join(ADMIN, 'lib/l10n/admin_ar.arb'), 'utf8'));
  const dart = fs.readFileSync(path.join(ADMIN, 'lib/core/sections.dart'), 'utf8');
  for (const s of staffAccess.SECTIONS) {
    const key = new RegExp(`'${s.id}' => t\\.(sec\\w+)`).exec(dart)?.[1];
    assert.ok(key, `sectionLabel has no case for ${s.id}`);
    assert.equal(en[key], s.label, `${key} (en)`);
    assert.equal(ar[key], s.label_ar, `${key} (ar)`);
  }
});

test('overview reports the previous 30 days of revenue next to the last 30', () => {
  const db = require('../src/db');
  const admin = require('../src/services/admin');
  const DAY = 86400000;
  const now = Date.now();
  db.orders.insert({ status: 'paid', total: 120, paid_at: now - 2 * DAY });
  db.orders.insert({ status: 'delivered', total: 30, paid_at: now - 10 * DAY });
  db.orders.insert({ status: 'delivered', total: 100, paid_at: now - 45 * DAY });
  db.orders.insert({ status: 'cancelled', total: 999, paid_at: now - 40 * DAY }); // not revenue
  db.orders.insert({ status: 'delivered', total: 500, paid_at: now - 75 * DAY }); // older than 60 days
  const { kpis } = admin.overview();
  assert.equal(kpis.revenue_prev_30d * 150, kpis.revenue_30d * 100, 'previous period holds only the 45-day-old order');
  assert.ok(kpis.revenue_prev_30d > 0);
});

test('every route the admin app calls exists on the server, and none moves money', () => {
  const server = fs.readFileSync(path.join(__dirname, '../src/server.js'), 'utf8');
  const routes = new Set([...server.matchAll(/^r\('(GET|POST|PUT|PATCH|DELETE)', '([^']+)'/gm)].map(([, m, p]) => `${m} ${p}`));
  // What the app's repositories send (method + server pattern); kept next to lib/core/admin_paths.dart.
  const used = [
    'POST /api/auth/login', 'POST /api/auth/google/handoff', 'POST /api/auth/logout', 'GET /api/me',
    'GET /api/admin/overview', 'POST /api/admin/team/presence', 'GET /api/admin/team', 'PATCH /api/admin/team/:id',
    'GET /api/admin/team/:id/activity', 'GET /api/admin/staff-access',
    'GET /api/admin/orders', 'GET /api/admin/orders/:id',
    'GET /api/admin/notifications', 'POST /api/admin/notifications/:id/read', 'POST /api/admin/notifications/read-all',
    'GET /api/admin/exceptions', 'GET /api/admin/tasks', 'POST /api/admin/tasks', 'PATCH /api/admin/tasks/:id',
    'GET /api/admin/listings', 'POST /api/admin/listings/:id/approve', 'POST /api/admin/listings/:id/reject',
    'GET /api/admin/returns', 'GET /api/admin/requests', 'PATCH /api/admin/requests/:id',
    'GET /api/admin/payouts', 'GET /api/admin/ledger'
  ];
  for (const route of used) assert.ok(routes.has(route), `missing on the server: ${route}`);
  const paths = fs.readFileSync(path.join(ADMIN, 'lib/core/admin_paths.dart'), 'utf8');
  for (const [, p] of paths.matchAll(/'(admin\/[^'$]*)'/g)) {
    assert.ok(used.some((r) => r.split(' ')[1].startsWith(`/api/${p}`)), `admin_paths.dart has an unlisted route: ${p}`);
  }
  // Writes the app makes only belong to sections that do not move money.
  const writes = used.filter((r) => !r.startsWith('GET ') && r.includes('/api/admin/'));
  for (const route of writes) {
    const [method, pattern] = route.split(' ');
    const owners = staffAccess.SECTIONS.filter((s) => s.manage.some(([m, p]) => m === method && p === pattern));
    assert.ok(owners.every((s) => !s.money), `${route} is a Money section's action`);
  }
});
