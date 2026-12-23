// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship app: "Continue with Google" in the phone's browser, handed back to the app with a one-time code that
   only the app holding the PKCE verifier can trade for a session. Google's token endpoint is faked: no network. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-google-'));
Object.assign(process.env, { ADMIN_EMAIL: 'owner@gmail.com', PUBLIC_BASE_URL: 'https://kinan.example', GOOGLE_CLIENT_ID: 'web-client.test', GOOGLE_CLIENT_SECRET: 'not-a-secret-test' });
delete process.env.ADMIN_PASSWORD; delete process.env.ADMIN_GOOGLE_EMAILS; delete process.env.KINAN_SHIP_MODE;

const db = require('../src/db');
const shipSettings = require('../src/ship/settings');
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
const post = async (p, body, token) => {
  const r = await realFetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.get('set-cookie') };
};

/** Browser part: /auth/google?app=ship → Google → callback. Returns the kinanship:// link the browser is sent to. */
async function browserSignIn(challenge, who) {
  const start = await get(`/auth/google?app=ship&lang=ar&challenge=${challenge}`);
  assert.strictEqual(start.status, 302);
  const google = new URL(start.headers.get('location'));
  assert.strictEqual(google.host, 'accounts.google.com');
  assert.strictEqual(google.searchParams.get('redirect_uri'), 'https://kinan.example/auth/google/callback', 'same redirect URI as the website');
  const state = google.searchParams.get('state');
  claims = { iss: 'https://accounts.google.com', aud: 'web-client.test', exp: Date.now() / 1000 + 600, nonce: db.oauthStates.get(`gg_${state}`).nonce, email_verified: true, ...who };
  const back = await get(`/auth/google/callback?code=google-code&state=${state}`);
  assert.strictEqual(back.status, 302);
  assert.strictEqual(back.headers.get('set-cookie'), null, 'no browser session for the app flow');
  return new URL(back.headers.get('location'));
}

test('the owner signs in to the Ship app with Google and gets in while the staff preview is on', async () => {
  shipSettings.set({ preview: true }, 'test');
  const { verifier, challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-owner', email: 'owner@gmail.com', name: 'Owner' });
  assert.strictEqual(`${link.protocol}//${link.host}`, 'kinanship://signin');
  const code = link.searchParams.get('code');
  assert.ok(code && code.length >= 32);

  const r = await post('/api/auth/google/handoff', { code, verifier });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.user.email, 'owner@gmail.com');
  assert.strictEqual(r.body.user.owner, true);
  assert.strictEqual(r.cookie, null, 'bearer token only');
  const cfg = await realFetch(`${base}/api/ship/config`, { headers: { Authorization: `Bearer ${r.body.token}` } });
  assert.strictEqual(cfg.status, 200, 'the owner opens Kinan Ship');

  // The code works once
  assert.strictEqual((await post('/api/auth/google/handoff', { code, verifier })).status, 400);
});

test('a caught kinanship:// link is useless without the app’s verifier', async () => {
  const { challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-owner', email: 'owner@gmail.com' });
  const thief = pkce();
  const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier: thief.verifier });
  assert.strictEqual(r.status, 400);
  assert.strictEqual(r.body.token, undefined);
});

test('the app flow needs a PKCE challenge; expired codes are refused', async () => {
  const noChallenge = await get('/auth/google?app=ship');
  assert.strictEqual(noChallenge.status, 302);
  assert.match(noChallenge.headers.get('location'), /^kinanship:\/\/signin\?login_error=/);

  const { verifier, challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-owner', email: 'owner@gmail.com' });
  const code = link.searchParams.get('code');
  db.oauthStates.update(`gh_${code}`, { expires_at: Date.now() - 1 });
  assert.strictEqual((await post('/api/auth/google/handoff', { code, verifier })).status, 400);
});

test('a customer’s Google account signs in but Kinan Ship stays closed to it', async () => {
  const { verifier, challenge } = pkce();
  const link = await browserSignIn(challenge, { sub: 'g-cust', email: 'someone@example.test', name: 'Someone' });
  const r = await post('/api/auth/google/handoff', { code: link.searchParams.get('code'), verifier });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.user.role, 'buyer');
  const cfg = await realFetch(`${base}/api/ship/config`, { headers: { Authorization: `Bearer ${r.body.token}` } });
  assert.strictEqual(cfg.status, 404);
});

test('cancelling on Google’s page goes back to the app without a code', async () => {
  const { challenge } = pkce();
  const start = await get(`/auth/google?app=ship&challenge=${challenge}`);
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const back = await get(`/auth/google/callback?error=access_denied&state=${state}`);
  assert.strictEqual(back.headers.get('location'), 'kinanship://signin');
});
