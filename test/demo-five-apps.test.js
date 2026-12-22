// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// One email in five apps: each app gets its own account (customer, seller, staff) and staff apps never a customer.
// The demo seed refuses production-like environments and never touches an account it did not create.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SEED = path.join(ROOT, 'scripts', 'demo-seed.js');
const run = (env) => {
  try {
    return { code: 0, out: execFileSync(process.execPath, [SEED], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', stdio: 'pipe' }) };
  } catch (e) { return { code: e.status, out: String(e.stderr) + String(e.stdout) }; }
};
const EMAIL = 'five-apps@kinan.test';
const PASS = 'five-apps-pass-1';

test('the seed refuses production, a database URL, the default data folder and missing credentials', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-seed-'));
  const ok = { DATA_DIR: dir, DEMO_EMAIL: EMAIL, DEMO_PASSWORD: PASS };
  assert.match(run({ ...ok, NODE_ENV: 'production' }).out, /refused: NODE_ENV is production/);
  assert.match(run({ ...ok, DATABASE_URL: 'postgres://x' }).out, /refused: DATABASE_URL/);
  assert.match(run({ ...ok, RENDER: 'true' }).out, /refused: this looks like a Render service/);
  assert.match(run({ ...ok, DATA_DIR: path.join(ROOT, 'data') }).out, /refused: DATA_DIR is the default/);
  assert.match(run({ DATA_DIR: dir, DEMO_EMAIL: EMAIL, DEMO_PASSWORD: 'short' }).out, /refused: set DEMO_PASSWORD/);
  assert.match(run({ ...ok, OWNER_EMAIL: EMAIL }).out, /refused: DEMO_EMAIL is an owner address/);
});

test('the seed is idempotent and leaves a real account alone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-seed-'));
  const env = { DATA_DIR: dir, DEMO_EMAIL: EMAIL, DEMO_PASSWORD: PASS };
  const first = run(env);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /buyer: created/);
  const second = run(env);
  assert.equal(second.code, 0, second.out);
  assert.match(second.out, /buyer: kept/);
  const users = JSON.parse(fs.readFileSync(path.join(dir, 'users.json'), 'utf8'));
  const list = Array.isArray(users) ? users : Object.values(users);
  assert.equal(list.filter((u) => u.email === EMAIL).length, 3, 'buyer, seller and admin: once each');
  assert.ok(list.every((u) => u.email !== EMAIL || (u.demo === true && !String(JSON.stringify(u)).includes(PASS))), 'demo-marked, password only hashed');

  const real = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-seed-'));
  fs.writeFileSync(path.join(real, 'users.json'), JSON.stringify([{ id: 'usr_real', email: EMAIL, role: 'buyer', status: 'active', pass: 'x' }]));
  const r = run({ ...env, DATA_DIR: real });
  assert.notEqual(r.code, 0);
  assert.match(r.out, /already has a real buyer account/);
});

test('each app signs in to its own account; staff apps never to a customer or seller account', () => {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-apps-'));
  delete process.env.OWNER_EMAIL;
  const db = require('../src/db');
  const auth = require('../src/auth');
  const pass = auth.hashPassword(PASS);
  for (const role of ['buyer', 'seller', 'admin']) db.users.insert({ email: EMAIL, role, status: 'active', pass, name: role });
  const roleIn = (app) => auth.login(EMAIL, PASS, app).user.role;
  assert.equal(roleIn('shop'), 'buyer');
  assert.equal(roleIn('seller'), 'seller');
  assert.equal(roleIn('admin'), 'admin');
  assert.equal(roleIn('warehouse'), 'admin');
  assert.equal(roleIn('ship'), 'admin');
  assert.throws(() => auth.login(EMAIL, 'wrong-password-1', 'admin'), /Incorrect email or password/);

  // A customer-only email cannot open a staff app, whatever the password
  db.users.insert({ email: 'only-buyer@kinan.test', role: 'buyer', status: 'active', pass, name: 'b' });
  for (const app of ['admin', 'warehouse', 'ship']) {
    assert.throws(() => auth.login('only-buyer@kinan.test', PASS, app), (e) => e.status === 403 && /staff/.test(e.message));
  }
  // A warehouse employee opens Warehouse (and Ship/Admin, where the server still checks every route's role)
  db.users.insert({ email: 'wh@kinan.test', role: 'warehouse', status: 'active', pass, name: 'w' });
  assert.equal(auth.login('wh@kinan.test', PASS, 'warehouse').user.role, 'warehouse');
  // support staff are not warehouse staff
  db.users.insert({ email: 'care@kinan.test', role: 'support', status: 'active', pass, name: 's' });
  assert.throws(() => auth.login('care@kinan.test', PASS, 'warehouse'), (e) => e.status === 403);
  assert.equal(auth.login('care@kinan.test', PASS, 'admin').user.role, 'support');
});

test('a parcel for an item without options never reads "undefined"', () => {
  const db = require('../src/db');
  const o = db.orders.insert({ status: 'awaiting_parcels', currency: 'usd', total: 9, lines: [{ line_no: 1, title: 'Lamp', qty: 1, price: 9, mp_sku_id: 'np1' }], shipping_address: { name: 'n', city: 'c', country: 'MT' } });
  db.parcels.insert({ tracking: 'NOPROPS1', order_id: o.id, mp_sku_id: 'np1', status: 'expected' });
  const p = require('../src/services/warehouse').lists().expected.find((x) => x.tracking === 'NOPROPS1');
  assert.equal(p.item, 'Lamp × 1');
});
