// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The AliExpress sign-in renews itself, and says so when it cannot. All answers are mocked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'aetoken-'));
process.env.ALIEXPRESS_APP_KEY = 'k'; process.env.ALIEXPRESS_APP_SECRET = 's';

const DAY = 86400e3;
let valid; let refresh; let calls; let refreshes;
global.fetch = async (url, { body }) => {
  const answer = (j) => ({ status: 200, text: async () => JSON.stringify(j) });
  if (String(url).includes('/auth/token/refresh')) { refreshes++; await new Promise((r) => setTimeout(r, 5)); return answer(refresh()); }
  calls++;
  if (body.get('access_token') !== valid) return answer({ error_response: { code: 'IllegalAccessToken', msg: 'The specified access token is invalid or expired' } });
  return answer({ code: '0', result: { ok: true } });
};
const db = require('../src/db');
const ae = require('../src/aliexpress/client');
const svc = require('../src/services/suppliers/aliexpress');

const renewed = () => { valid = 'new'; return { code: '0', access_token: 'new', refresh_token: 'r2', expires_in: 2592000, refresh_expires_in: 5184000 }; };
const refused = () => ({ code: 'IllegalRefreshToken', message: 'The specified refresh token is invalid or expired' });
function connect(over = {}) {
  svc.disconnect(); calls = 0; refreshes = 0; valid = 'old'; refresh = renewed;
  db.settings.insert({ id: 'set_aliexpress', access_token: 'old', refresh_token: 'r1', token_at: Date.now() - DAY, expires_at: Date.now() + 29 * DAY, refresh_expires_at: Date.now() + 59 * DAY, ...over });
}
const call = async () => ae.call('aliexpress.ds.product.get', { product_id: 1 }, await svc.token());

test('a token refused before its date is renewed once and every waiting call succeeds', async () => {
  connect(); valid = 'other';
  const r = await Promise.all([call(), call(), call(), call()]);
  assert.ok(r.every((x) => x.ok));
  assert.strictEqual(refreshes, 1);
  assert.strictEqual(db.settings.get('set_aliexpress').refresh_token, 'r2');
  assert.strictEqual(svc.status().mode, 'api');
});

test('the token is renewed two days before it ends, and not at every call when its life is short', async () => {
  connect({ expires_at: Date.now() + 1.5 * DAY, token_at: Date.now() - 28 * DAY });
  assert.strictEqual(await svc.token(), 'new');
  connect({ token_at: Date.now(), expires_at: Date.now() + DAY });
  assert.strictEqual(await svc.token(), 'old');
  assert.strictEqual(refreshes, 0);
});

test('a refused renewal of a dead token stops the calls and asks for a reconnect', async () => {
  connect(); valid = 'other'; refresh = refused;
  await assert.rejects(call(), /access token is invalid/);
  const s = svc.status();
  assert.strictEqual(s.expired, true); assert.strictEqual(s.connected, false); assert.strictEqual(s.mode, 'manual');
  assert.match(s.auth_error, /refresh token/);
  await assert.rejects(call(), /reconnect/);
  assert.strictEqual(calls, 1); assert.strictEqual(refreshes, 1);
  assert.deepStrictEqual(await require('../src/services/suppliers/aeSourcing').run({}), { skipped: 'AliExpress account not connected' });
  assert.ok(require('../src/services/admin/admin').overview().alerts.some((x) => /AliExpress sign-in has expired/.test(x.text)));
});

test('a refused renewal while the token still works is only a warning', async () => {
  connect({ expires_at: Date.now() + DAY, token_at: Date.now() - 29 * DAY }); refresh = refused;
  assert.ok((await call()).ok); assert.ok((await call()).ok);
  assert.strictEqual(refreshes, 1, 'not tried again at every call');
  const s = svc.status();
  assert.strictEqual(s.connected, true); assert.strictEqual(s.needs_reauth_soon, true);
  valid = 'other';
  await assert.rejects(call(), /access token is invalid/);
  assert.strictEqual(svc.status().expired, true);
});

test('a temporary failure of the renewal does not disconnect the account', async () => {
  connect(); valid = 'other'; refresh = () => ({ code: 'ServiceTimeout', message: 'Service timeout' });
  await assert.rejects(call(), /access token is invalid/);
  assert.strictEqual(svc.status().connected, true);
  const a = db.settings.get('set_aliexpress');
  db.settings.update('set_aliexpress', { auth_error: { ...a.auth_error, at: Date.now() - 11 * 60e3 } });
  refresh = renewed;
  assert.ok((await call()).ok);
  assert.strictEqual(svc.status().needs_reauth_soon, false);
});

test('reconnecting clears the expired state', async () => {
  connect(); valid = 'other'; refresh = refused;
  await assert.rejects(call());
  const url = new URL(svc.authorizeUrl());
  const real = global.fetch;
  global.fetch = async (u, o) => (String(u).includes('/auth/token/create') ? { status: 200, text: async () => JSON.stringify(renewed()) } : real(u, o));
  await svc.handleCallback('code', url.searchParams.get('state'));
  global.fetch = real;
  assert.strictEqual(svc.status().mode, 'api'); assert.strictEqual(svc.status().expired, false);
  assert.ok((await call()).ok);
});
