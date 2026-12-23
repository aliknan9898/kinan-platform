// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Warehouse and Reels apps: "Continue with Google" in the phone's browser, handed back by kinanwarehouse://signin or
   kinanreels://signin with a one-time code (PKCE). Warehouse: only the owner's allowlisted addresses, like the Admin
   app. Reels: the customer's own Kinan account, never a second one. Google's token endpoint is faked: no network. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'new-apps-google-'));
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

async function browserSignIn(app, challenge, who) {
  const start = await get(`/auth/google?app=${app}&lang=ar&challenge=${challenge}`);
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

const signIn = async (app, who) => {
  const { verifier, challenge } = pkce();
  const link = await browserSignIn(app, challenge, who);
  return { link, r: link.searchParams.get('code') ? await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier }) : null };
};
const overview = (token) => realFetch(`${base}/api/warehouse/overview`, { headers: { Authorization: `Bearer ${token}` } });

test('the owner opens the Warehouse app with Google', async () => {
  const { link, r } = await signIn('warehouse_app', { sub: 'g-owner', email: 'owner@gmail.com', name: 'Owner' });
  assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanwarehouse://signin');
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.cookie, null, 'bearer token only');
  assert.strictEqual((await overview(r.body.token)).status, 200);
});

test('the Admin app reaches its own flow too (it used to fall back to the shop)', async () => {
  const { link, r } = await signIn('admin_app', { sub: 'g-owner', email: 'owner@gmail.com', name: 'Owner' });
  assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanadmin://signin');
  assert.strictEqual(r.status, 200);
  for (const app of ['nope', 'constructor', '__proto__', '']) {
    const r = await get(`/auth/google?app=${app}`);
    assert.strictEqual(new URL(r.headers.get('location')).host, 'accounts.google.com', `${app}: an unknown name is the shop, never an error page`);
  }
});

test('no other Google account gets into the Warehouse app, and none is created', async () => {
  const before = db.users.all().length;
  const { link, r } = await signIn('warehouse_app', { sub: 'g-x', email: 'stranger@example.test' });
  assert.strictEqual(r, null);
  assert.match(link.searchParams.get('login_error'), /not allowed/);
  assert.strictEqual(db.users.all().length, before);
});

test('Reels signs a customer into their existing Kinan account', async () => {
  const u = db.users.insert({ email: 'buyer@example.test', name: 'Buyer', role: 'buyer', status: 'active', pass: null });
  const { link, r } = await signIn('reels_app', { sub: 'g-buyer', email: 'buyer@example.test' });
  assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanreels://signin');
  assert.strictEqual(r.body.user.id, u.id);
  assert.strictEqual(db.users.all((x) => x.email === 'buyer@example.test').length, 1);
  assert.strictEqual((await overview(r.body.token)).status, 403, 'a customer never sees the warehouse');
});

test('a new customer in Reels gets one buyer account, used by the shop too', async () => {
  const { r } = await signIn('reels_app', { sub: 'g-new', email: 'new@example.test' });
  assert.strictEqual(r.body.user.role, 'buyer');
  assert.ok(db.users.get(r.body.user.id).terms, 'the terms shown on the sign-in page are recorded');
  const again = require('../src/googleAuth')._upsertUser({ sub: 'g-new', email: 'new@example.test' }, 'shop');
  assert.strictEqual(again.id, r.body.user.id);
});

test('both apps need PKCE, and a caught link is useless without the verifier', async () => {
  for (const [app, scheme] of [['warehouse_app', 'kinanwarehouse'], ['reels_app', 'kinanreels']]) {
    const no = await get(`/auth/google?app=${app}`);
    assert.match(no.headers.get('location'), new RegExp(`^${scheme}://signin\\?login_error=`));
    const link = await browserSignIn(app, pkce().challenge, { sub: 'g-owner', email: 'owner@gmail.com' });
    const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier: pkce().verifier });
    assert.strictEqual(r.status, 400);
  }
});
