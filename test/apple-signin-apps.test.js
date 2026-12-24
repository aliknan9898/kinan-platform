// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Sign in with Apple from the Shop, Reels and Ship apps: one Apple ID is one Kinan account, only listed apps are
   accepted, and deleting the account revokes the authorisation of each app with that app's own id. Fake Apple. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'apple-apps-'));
const team = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
Object.assign(process.env, {
  PUBLIC_BASE_URL: 'https://kinan.example', ADMIN_EMAIL: 'boss@example.test', ADMIN_PASSWORD: 'adminpass1', ADMIN_GOOGLE_EMAILS: 'boss@example.test',
  APPLE_BUNDLE_ID: 'shop.kinan.app, shop.kinan.reels,shop.kinan.ship', APPLE_TEAM_ID: 'TEAM123456', APPLE_KEY_ID: 'KEY1234567',
  APPLE_PRIVATE_KEY: team.privateKey.export({ type: 'pkcs8', format: 'pem' })
});
for (const k of ['DATABASE_URL', 'APPLE_SERVICE_ID', 'BREVO_API_KEY']) delete process.env[k];

const key = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const calls = []; let failRevoke = null;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname !== 'appleid.apple.com') return realFetch(url, opts);
  if (u.pathname === '/auth/keys') return Response.json({ keys: [{ ...key.publicKey.export({ format: 'jwk' }), kid: 'a1', alg: 'RS256' }] });
  const b = new URLSearchParams(opts.body);
  const secret = JSON.parse(Buffer.from(b.get('client_secret').split('.')[1], 'base64url'));
  assert.strictEqual(secret.sub, b.get('client_id'), 'the client secret names the same app');
  calls.push([u.pathname, b.get('client_id'), b.get('code') || b.get('token')]);
  if (u.pathname === '/auth/revoke' && b.get('client_id') === failRevoke) throw new Error('offline');
  return Response.json({ refresh_token: `rt:${b.get('client_id')}` });
};

const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function signIn(aud, sub, email, extra = {}) {
  const nonce = crypto.randomBytes(16).toString('hex'); const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://appleid.apple.com', aud, sub, email, email_verified: true, nonce: crypto.createHash('sha256').update(nonce).digest('hex'), iat: now, exp: now + 600 };
  const body = `${b64({ alg: 'RS256', kid: 'a1' })}.${b64(claims)}`;
  return api('POST', '/api/auth/apple', { identity_token: `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), key.privateKey).toString('base64url')}`, nonce, ...extra });
}

test('the apps learn which of them may offer Sign in with Apple', async () => {
  const c = (await api('GET', '/api/config/public')).body;
  assert.deepStrictEqual(c.apple_apps, ['shop.kinan.app', 'shop.kinan.reels', 'shop.kinan.ship']);
  assert.strictEqual(c.apple_signin, true);
});

test('one Apple ID is one account in Reels, Ship and Shop; deletion revokes each app with its own id', async () => {
  const reels = await signIn('shop.kinan.reels', 'a-1', 'lina@example.test', { name: 'Lina', authorization_code: 'c-reels' });
  assert.strictEqual(reels.status, 200, JSON.stringify(reels.body));
  assert.strictEqual(reels.body.user.role, 'buyer');
  const ship = await signIn('shop.kinan.ship', 'a-1', undefined, { authorization_code: 'c-ship' });
  const shop = await signIn('shop.kinan.app', 'a-1', undefined, { authorization_code: 'c-shop' });
  assert.deepStrictEqual([ship.body.user.id, shop.body.user.id], [reels.body.user.id, reels.body.user.id]);
  assert.ok(db.users.get(reels.body.user.id).terms, 'Reels shows the terms');
  assert.ok(!JSON.stringify([reels.body, (await api('GET', '/api/me', null, shop.body.token)).body]).includes('rt:'), 'Apple tokens never leave the server');

  calls.length = 0; failRevoke = 'shop.kinan.reels';
  const d = await api('POST', '/api/buyer/account/delete', { confirm: 'DELETE' }, shop.body.token);
  assert.strictEqual(d.status, 200, JSON.stringify(d.body));
  assert.deepStrictEqual(calls.sort(), ['shop.kinan.app', 'shop.kinan.reels', 'shop.kinan.ship'].map((a) => ['/auth/revoke', a, `rt:${a}`]), 'one failure does not stop the others');
  assert.ok(!db.users.get(reels.body.user.id).apple_refresh_tokens);
});

test('Ship records no shop terms; other apps, the owner and staff are refused', async () => {
  const ship = await signIn('shop.kinan.ship', 'a-2', 'omar@example.test');
  assert.ok(!db.users.get(ship.body.user.id).terms);
  assert.strictEqual((await signIn('shop.kinan.seller', 'a-3', 'x@example.test')).status, 401);
  assert.strictEqual((await signIn('shop.kinan.app,shop.kinan.reels', 'a-3', 'x@example.test')).status, 401);
  assert.strictEqual((await signIn('shop.kinan.reels', 'a-4', 'boss@example.test')).status, 409);
  auth.createStaff({ email: 'wh@example.test', password: 'local-test-1', name: 'W', role: 'warehouse' });
  assert.strictEqual((await signIn('shop.kinan.ship', 'a-5', 'wh@example.test')).status, 403);
});
