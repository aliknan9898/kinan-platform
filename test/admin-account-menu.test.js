'use strict';
// Admin header account menu: each staff member keeps their own profile photo. Temporary data, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'acct-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY']) delete process.env[k];
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
let base;
test.before(() => new Promise((ok) => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; ok(); })));
test.after(() => { server.closeAllConnections(); server.close(); });
const login = (role) => auth.createSession(db.users.insert({ email: `${role}@kinan.test`, role, status: 'active' })).token;
const call = async (token, method = 'GET', body) => {
  const r = await fetch(base + '/api/me/photo', { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
};

test('staff save, read and remove only their own photo', async () => {
  const [admin, operator, buyer] = ['admin', 'operator', 'buyer'].map(login);
  assert.equal((await call(null)).status, 401);
  assert.equal((await call(buyer, 'POST', { photo: PNG })).status, 403);
  assert.deepEqual((await call(admin, 'POST', { photo: PNG })).data, { photo: PNG });
  assert.deepEqual((await call(admin)).data, { photo: PNG });
  assert.deepEqual(await call(operator), { status: 200, data: { photo: null } });
  assert.equal((await call(operator, 'POST', { photo: PNG })).status, 200);
  assert.deepEqual((await call(admin, 'POST', { photo: null })).data, { photo: null });
  assert.deepEqual((await call(operator)).data, { photo: PNG }, 'another person keeps theirs');
});

test('only small PNG, JPEG or WebP pictures are stored', async () => {
  const token = auth.createSession(db.users.find((u) => u.role === 'admin')).token;
  for (const photo of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://img.example/a.jpg', PNG + '"onerror=', 7, undefined, 'data:image/png;base64,' + 'A'.repeat(201 * 1024)]) {
    assert.equal((await call(token, 'POST', { photo })).status, 400, String(photo).slice(0, 40));
  }
  assert.equal((await call(token)).data.photo, null);
});
