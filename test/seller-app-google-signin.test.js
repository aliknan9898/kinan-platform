// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Seller app: "Continue with Google" in the phone's browser, handed back by a kinanseller://signin link with a one-time
   code that only the app holding the PKCE verifier can trade for a session. The app signs existing sellers (and the
   owner) in; it never opens a new shop. Google's token endpoint is faked: no network. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'seller-google-'));
Object.assign(process.env, { ADMIN_EMAIL: 'owner@gmail.com', PUBLIC_BASE_URL: 'https://kinan.example', GOOGLE_CLIENT_ID: 'web-client.test', GOOGLE_CLIENT_SECRET: 'not-a-secret-test' });
delete process.env.ADMIN_PASSWORD; delete process.env.ADMIN_GOOGLE_EMAILS;

const db = require('../src/db');
const { server } = require('../src/server');

const realFetch = globalThis.fetch;
let claims = null;
const jwt = (c) => `x.${Buffer.from(JSON.stringify(c)).toString('base64url')}.y`;
globalThis.fetch = async (url, opts) => {
  if (String(url) === 'https://oauth2.googleapis.com/token') {
    return new Response(JSON.stringify({ id_token: jwt(claims) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  return realFetch(url, opts);
};

let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); globalThis.fetch = realFetch; });

const pkce = () => {
  const verifier = crypto.randomBytes(32).toString('base64url');
  return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
};
const get = (p) => realFetch(base + p, { redirect: 'manual' });
const post = async (p, body) => {
  const r = await realFetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.get('set-cookie') };
};

async function browserSignIn(challenge, who) {
  const start = await get(`/auth/google?app=seller_app&lang=ar&challenge=${challenge}`);
  assert.strictEqual(start.status, 302);
  const google = new URL(start.headers.get('location'));
  assert.strictEqual(google.host, 'accounts.google.com');
  const state = google.searchParams.get('state');
  claims = { iss: 'https://accounts.google.com', aud: 'web-client.test', exp: Date.now() / 1000 + 600, nonce: db.oauthStates.get(`gg_${state}`).nonce, email_verified: true, ...who };
  const back = await get(`/auth/google/callback?code=google-code&state=${state}`);
  assert.strictEqual(back.status, 302);
  assert.strictEqual(back.headers.get('set-cookie'), null, 'no browser session for the app flow');
  return new URL(back.headers.get('location'));
}

test('the owner (Google-only account) signs in to the Seller app', async () => {
  // As in production: the owner already has an account with their Gmail (first made in the shop)
  db.users.insert({ email: 'owner@gmail.com', name: 'Owner', role: 'buyer', status: 'active', pass: null });
  const { verifier, challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-owner', email: 'owner@gmail.com', name: 'Owner' });
  assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanseller://signin');
  const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.user.email, 'owner@gmail.com');
  assert.strictEqual(r.body.user.owner, true);
  assert.strictEqual(r.cookie, null, 'bearer token only');
});

test('an existing seller signs in with Google and the account is linked', async () => {
  const u = db.users.insert({ email: 'shop@example.test', name: 'Shop', role: 'seller', status: 'active', pass: null });
  const s = db.sellers.insert({ user_id: u.id, shop_name: 'Shop', status: 'active' });
  db.users.update(u.id, { seller_id: s.id });
  const { verifier, challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-shop', email: 'shop@example.test' });
  const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.user.role, 'seller');
  assert.strictEqual(db.users.get(u.id).google_sub, 'g-shop');
});

test('the app never opens a new shop: an unknown or customer-only Gmail goes back with an error', async () => {
  const sellersBefore = db.sellers.all().length;
  db.users.insert({ email: 'buyer@example.test', name: 'Buyer', role: 'buyer', status: 'active', pass: null });
  for (const email of ['new@example.test', 'buyer@example.test']) {
    const { challenge } = pkce();
    const link = await browserSignIn(challenge, { sub: `g-${email}`, email });
    assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanseller://signin');
    assert.strictEqual(link.searchParams.get('code'), null);
    assert.match(link.searchParams.get('login_error'), /no seller account yet/);
  }
  assert.strictEqual(db.sellers.all().length, sellersBefore);
  assert.strictEqual(db.users.find((x) => x.email === 'new@example.test'), undefined);
});

test('the Seller app flow needs a PKCE challenge, and a caught link is useless without the verifier', async () => {
  const no = await get('/auth/google?app=seller_app');
  assert.match(no.headers.get('location'), /^kinanseller:\/\/signin\?login_error=/);
  const { challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-owner', email: 'owner@gmail.com' });
  const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier: pkce().verifier });
  assert.strictEqual(r.status, 400);
});

test('the website seller flow still opens new shops (unchanged)', () => {
  const google = require('../src/googleAuth');
  assert.strictEqual(google.homeFor('seller'), '/seller');
  assert.strictEqual(google.homeFor('shop'), '/');
  const u = google._upsertUser({ sub: 'g-web', email: 'web@example.test', name: 'Web' }, 'seller');
  assert.strictEqual(u.role, 'seller');
  assert.ok(u.seller_id);
});
