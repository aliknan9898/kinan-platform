'use strict';
/*
 * One owner identity across the four apps (OWNER_EMAIL): Google-verified, linked to the password admin account, never
 * resettable or suspendable by anyone else. Synthetic accounts, temporary DATA_DIR, a local signing key — no network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ownerauth-'));
Object.assign(process.env, {
  OWNER_EMAIL: 'Owner@Example.test', ADMIN_EMAIL: 'owner@example.test', ADMIN_PASSWORD: 'owner-pass-1', GOOGLE_ANDROID_CLIENT_ID: 'other-client, test-android-client',
  PUBLIC_BASE_URL: 'https://kinan.example', AI_AUTO_REVIEW: 'off', CAMPAIGNS_JSON: '[]', XMAS_AUTO: '0',
});
for (const k of ['STRIPE_SECRET_KEY', 'CJ_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'DATABASE_URL', 'ADMIN_GOOGLE_EMAILS', 'GOOGLE_IOS_CLIENT_ID', 'GOOGLE_CLIENT_ID']) delete process.env[k];

const auth = require('../src/auth');
const db = require('../src/db');
const { config } = require('../src/config');
const nativeAuth = require('../src/nativeAuth');
const { server } = require('../src/server');

// A local RSA key stands in for Google's published keys
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
nativeAuth._jwksCache.set('https://www.googleapis.com/oauth2/v3/certs', { at: Date.now(), keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test-kid', alg: 'RS256', use: 'sig' }] });
function googleToken(claims) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const head = b64({ alg: 'RS256', kid: 'test-kid', typ: 'JWT' });
  const body = b64({ iss: 'https://accounts.google.com', aud: 'test-android-client', exp: Math.floor(Date.now() / 1000) + 600, iat: Math.floor(Date.now() / 1000), ...claims });
  return `${head}.${body}.${crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
}

let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token) {
  const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j };
}
const native = (app, claims) => api('POST', '/api/auth/google/native', { app, id_token: googleToken(claims) });
const OWNER = { sub: 'google-owner-1', email: 'owner@example.test', email_verified: true, name: 'Owner' };
const T = {};

test('OWNER_EMAIL is on the owner allowlist (trimmed, lower-case)', () => {
  assert.ok(config.adminGoogleEmails.includes('owner@example.test'));
  assert.ok(auth.ownerEmail(' OWNER@example.test '));
});

test('the owner signs in with Google in the Admin app and lands on the password admin account (linked, not duplicated)', async () => {
  const admin = db.users.find((u) => u.email === 'owner@example.test' && u.role === 'admin');
  assert.ok(admin, 'bootstrap admin exists');
  const r = await native('admin', OWNER);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.user.id, admin.id);
  assert.equal(r.body.user.owner, true);
  assert.equal(Object.keys(r.body.user.access).length, 20, 'Manage on all 20 sections');
  assert.ok(Object.values(r.body.user.access).every((v) => v === 'manage'));
  assert.equal(db.users.all((u) => u.email === 'owner@example.test').length, 1);
  T.ownerGoogle = r.body.token;
  // the password still opens the same account
  const p = await api('POST', '/api/auth/login', { email: 'owner@example.test', password: 'owner-pass-1', app: 'admin' });
  assert.equal(p.status, 200); assert.equal(p.body.user.id, admin.id);
  T.ownerPass = p.body.token;
});

test('the same Google identity opens the Seller, Ship and Shop apps as the owner', async () => {
  for (const app of ['seller', 'ship', 'shop']) {
    const r = await native(app, OWNER);
    assert.equal(r.status, 200, `${app}: ${JSON.stringify(r.body)}`);
    assert.equal(r.body.user.owner, true, app);
  }
  assert.equal(db.users.all((u) => u.email === 'owner@example.test').length, 1, 'still one account');
  const seller = await api('GET', '/api/seller/me', null, T.ownerGoogle);
  assert.equal(seller.status, 200, 'owner runs the Kinan store in Seller Center (pre-approved)');
  const ship = await api('GET', '/api/ship/config', null, T.ownerGoogle);
  assert.equal(ship.status, 200, 'owner sees the Ship staff preview');
  const pass = await api('POST', '/api/auth/login', { email: 'owner@example.test', password: 'owner-pass-1', app: 'seller' });
  assert.equal(pass.status, 200, 'email + password works in the Seller app too');
});

test('an unverified Google email, or a different Google account on the owner address, never becomes the owner', async () => {
  assert.equal((await native('admin', { ...OWNER, email_verified: false })).status, 403);
  assert.equal((await native('shop', { ...OWNER, email_verified: false })).status, 403);
  assert.equal((await native('admin', { ...OWNER, sub: 'someone-else' })).status, 403);
});

test('Google in the Admin app is the owner allowlist only; the Seller app signs existing sellers in only', async () => {
  assert.equal((await native('admin', { sub: 'g-stranger', email: 'stranger@example.test', email_verified: true })).status, 403);
  assert.equal((await native('seller', { sub: 'g-new', email: 'new@example.test', email_verified: true })).status, 403);
  const shop = await native('shop', { sub: 'g-cust', email: 'cust@example.test', email_verified: true });
  assert.equal(shop.status, 200); assert.equal(shop.body.user.role, 'buyer'); assert.ok(!shop.body.user.owner);
  assert.equal(shop.body.user.access, undefined, 'customers carry no admin access map');
});

test('an e-mail+password sign-up on the owner address gives no owner rights', async () => {
  const r = await api('POST', '/api/auth/register', { email: 'owner@example.test', password: 'attacker-pass-1', name: 'X', app: 'shop' });
  if (r.status < 300) assert.ok(!r.body.user?.owner);
  const login = await api('POST', '/api/auth/login', { email: 'owner@example.test', password: 'attacker-pass-1', app: 'shop' });
  assert.notEqual(login.status, 200);
});

test('another admin cannot reset the owner\'s password or suspend the owner', async () => {
  db.users.insert({ email: 'admin2@example.test', name: 'Second admin', role: 'admin', status: 'active', pass: auth.hashPassword('admin2-pass-1') });
  const t2 = (await api('POST', '/api/auth/login', { email: 'admin2@example.test', password: 'admin2-pass-1', app: 'admin' })).body.token;
  assert.ok(t2);
  const owner = db.users.find((u) => u.email === 'owner@example.test' && u.role === 'admin');
  assert.equal((await api('POST', `/api/admin/users/${owner.id}/reset-link`, {}, t2)).status, 403);
  assert.notEqual((await api('PATCH', `/api/admin/team/${owner.id}`, { status: 'suspended' }, t2)).status, 200);
  assert.notEqual((await api('PATCH', `/api/admin/team/${owner.id}`, { status: 'suspended' }, T.ownerPass)).status, 200, 'not even from the team page');
  assert.equal(db.users.get(owner.id).status, 'active');
  // the owner may still create their own reset link
  assert.equal((await api('POST', `/api/admin/users/${owner.id}/reset-link`, {}, T.ownerPass)).status, 200);
});

test('the Admin app\'s browser sign-in (admin_app) follows the admin dashboard rule and hands off to kinanadmin://', () => {
  const google = require('../src/googleAuth');
  assert.equal(google.homeFor('admin_app'), 'kinanadmin://signin');
  assert.throws(() => google._upsertUser({ sub: 'g-x', email: 'stranger@example.test', email_verified: true }, 'admin_app'), (e) => e.status === 403);
  assert.throws(() => google._upsertUser({ ...OWNER, sub: 'g-someone-else' }, 'admin_app'), (e) => e.status === 403, 'another Google account on the owner address');
  const owner = google._upsertUser(OWNER, 'admin_app');
  assert.ok(auth.isOwner(owner), 'the allowlisted owner lands on their admin account');
});
