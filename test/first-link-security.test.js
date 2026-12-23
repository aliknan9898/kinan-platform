// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Sign-ups do not prove the email. When the real owner of an address first signs in with Google, Apple or Facebook, the
   account found by that email is theirs alone: whoever made it earlier loses the password, sessions and notifications. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'first-link-'));
process.env.APPLE_BUNDLE_ID = 'shop.kinan.app';
for (const k of ['DATABASE_URL', 'APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY']) delete process.env[k];

const appleKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  if (String(url) !== 'https://appleid.apple.com/auth/keys') throw new Error(`no network in tests: ${url}`);
  return new Response(JSON.stringify({ keys: [{ ...appleKey.publicKey.export({ format: 'jwk' }), kid: 'a1', alg: 'RS256' }] }), { status: 200 });
};
test.after(() => { globalThis.fetch = realFetch; });

const db = require('../src/db');
const auth = require('../src/auth');
const google = require('../src/googleAuth');
const facebook = require('../src/facebookAuth');
const native = require('../src/nativeAuth');

const PASS = 'made-earlier-1';
const who = (token) => auth.authenticate({ headers: { authorization: `Bearer ${token}` }, url: '/' });

/** Someone signs up with an address that is not theirs, stays signed in, and has notifications and a reset link. */
function takenEarly(email, role = 'buyer') {
  auth.register({ email, password: PASS, name: 'x', role, accept_terms: true });
  const s = auth.login(email, PASS, role === 'seller' ? 'seller' : 'shop');
  db.devices.insert({ user_id: s.user.id, token: `dev-${email}`, provider: 'fcm', platform: 'android' });
  db.push_subs.insert({ user_id: s.user.id, endpoint: `https://push.example/${email}` });
  return { ...s, reset: auth.createResetToken(db.users.get(s.user.id)) };
}
function lockedOut(early, email, app = 'shop') {
  const id = early.user.id;
  assert.strictEqual(who(early.token), null, 'the earlier session ended');
  assert.throws(() => auth.login(email, PASS, app), { status: 401 });
  assert.throws(() => auth.resetPassword(early.reset, 'another-pass-1'), { status: 400 });
  assert.strictEqual(db.devices.all((d) => d.user_id === id).length, 0);
  assert.strictEqual(db.push_subs.all((d) => d.user_id === id).length, 0);
}
async function appleSignIn(sub, email) {
  const nonce = 'raw-nonce-123456';
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://appleid.apple.com', aud: 'shop.kinan.app', sub, email, email_verified: true, nonce: crypto.createHash('sha256').update(nonce).digest('hex'), exp: now + 600, iat: now };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'RS256', kid: 'a1' })}.${b64(claims)}`;
  return native.apple({ identity_token: `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), appleKey.privateKey).toString('base64url')}`, nonce });
}

for (const [role, app] of [['buyer', 'shop'], ['seller', 'seller']]) {
  test(`Google, first link of a ${role} account: earlier password, session, reset link and devices are dropped`, () => {
    const email = `g-${role}@example.test`;
    const early = takenEarly(email, role);
    const u = google._upsertUser({ sub: `g-${role}`, email, email_verified: true, name: 'Real' }, app);
    assert.strictEqual(u.id, early.user.id, 'same account, orders and data kept');
    assert.strictEqual(u.google_sub, `g-${role}`);
    lockedOut(early, email, app);
  });
}

test('Apple, first link: the earlier holder is locked out and the new session works', async () => {
  const early = takenEarly('apple@example.test');
  const r = await appleSignIn('apple-1', 'apple@example.test');
  assert.strictEqual(r.user.id, early.user.id);
  assert.strictEqual(who(r.token).id, early.user.id);
  lockedOut(early, 'apple@example.test');
});

test('Facebook, first link: the earlier holder is locked out', () => {
  const early = takenEarly('fb@example.test');
  const u = facebook._upsertUser({ id: 'fb-1', email: 'fb@example.test', name: 'Real' }, 'shop');
  assert.strictEqual(u.id, early.user.id);
  lockedOut(early, 'fb@example.test');
});

test('only the FIRST link does this: a password set later through the emailed link and open sessions survive later sign-ins', () => {
  const email = 'later@example.test';
  takenEarly(email);
  const claims = { sub: 'g-later', email, email_verified: true, name: 'Real' };
  const u = google._upsertUser(claims, 'shop');
  const s = auth.resetPassword(auth.createResetToken(u), 'my-own-pass-1');
  google._upsertUser(claims, 'shop');
  assert.ok(who(s.token));
  assert.ok(auth.login(email, 'my-own-pass-1', 'shop').token);
});
