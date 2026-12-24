// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Customer sign-in choices: Google, Facebook and Apple in the browser for the Shop, Reels and Ship apps (PKCE hand-back)
   and Apple on the website; codes by WhatsApp. Google, Facebook, Apple and Twilio are faked: no network. */
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-signin-'));
const team = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
Object.assign(process.env, {
  PUBLIC_BASE_URL: 'https://kinan.example', ADMIN_EMAIL: 'boss@example.test', ADMIN_PASSWORD: 'adminpass1', ADMIN_GOOGLE_EMAILS: 'boss@example.test',
  GOOGLE_CLIENT_ID: 'web-client.test', GOOGLE_CLIENT_SECRET: 'not-a-secret-test', FACEBOOK_APP_ID: '111', FACEBOOK_APP_SECRET: 'fb-test',
  APPLE_SERVICE_ID: 'shop.kinan.web', APPLE_BUNDLE_ID: 'shop.kinan.app', APPLE_TEAM_ID: 'TEAM123456', APPLE_KEY_ID: 'KEY1234567', APPLE_PRIVATE_KEY: team.privateKey.export({ type: 'pkcs8', format: 'pem' }),
  TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'test', TWILIO_VERIFY_SID: 'VAtest', TWILIO_VERIFY_WHATSAPP: '1'
});
for (const k of ['DATABASE_URL', 'BREVO_API_KEY', 'SMS_SENDER', 'PHONE_LOGIN_PREFIXES']) delete process.env[k];

const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');

const key = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const signed = (claims) => { const s = `${b64({ alg: 'RS256', kid: 'a1' })}.${b64(claims)}`; return `${s}.${crypto.sign('RSA-SHA256', Buffer.from(s), key.privateKey).toString('base64url')}`; };
const now = () => Math.floor(Date.now() / 1000);
let who = {}; let nonce = null; const twilio = []; const appleCalls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url); const form = new URLSearchParams(typeof opts.body === 'string' || opts.body instanceof URLSearchParams ? opts.body : '');
  if (u.hostname === 'oauth2.googleapis.com') return Response.json({ id_token: `x.${b64({ iss: 'https://accounts.google.com', aud: 'web-client.test', exp: now() + 600, nonce, email_verified: true, ...who })}.y` });
  if (u.hostname === 'graph.facebook.com') return Response.json(u.pathname.endsWith('/me') ? who : { access_token: 't' });
  if (u.hostname === 'verify.twilio.com') {
    twilio.push([u.pathname.split('/').pop(), Object.fromEntries(form)]);
    return Response.json({ status: form.get('Code') === '123456' ? 'approved' : 'pending' });
  }
  if (u.hostname === 'appleid.apple.com') {
    if (u.pathname === '/auth/keys') return Response.json({ keys: [{ ...key.publicKey.export({ format: 'jwk' }), kid: 'a1', alg: 'RS256' }] });
    appleCalls.push([u.pathname, Object.fromEntries(form)]);
    if (u.pathname === '/auth/revoke') return Response.json({});
    return Response.json({ refresh_token: 'rt-web', id_token: signed({ iss: 'https://appleid.apple.com', aud: 'shop.kinan.web', iat: now(), exp: now() + 600, nonce, email_verified: 'true', ...who }) });
  }
  return realFetch(url, opts);
};

let base; let ip = 0;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { server.close(); globalThis.fetch = realFetch; });
async function req(method, p, body, headers = {}) {
  const form = body instanceof URLSearchParams;
  const r = await realFetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', 'X-Forwarded-For': `10.0.0.${ip++ % 200}`, ...headers }, body: body && (form ? body.toString() : JSON.stringify(body)) });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* not JSON */ }
  return { status: r.status, body: j, location: r.headers.get('location'), cookie: r.headers.get('set-cookie') };
}
const pkce = () => { const verifier = crypto.randomBytes(32).toString('base64url'); return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') }; };
const HOME = { shop_app: 'kinanshop://signin', reels_app: 'kinanreels://signin', ship: 'kinanship://signin' };

/** The whole browser part; returns the provider's answer to the callback. */
async function browser(provider, app, person, { challenge, next, bad = {} } = {}) {
  const start = await req('GET', `/auth/${provider}?app=${app}&lang=ar${challenge ? `&challenge=${challenge}` : ''}${next ? `&next=${encodeURIComponent(next)}` : ''}`);
  assert.strictEqual(start.status, 302);
  const to = new URL(start.location);
  if (!to.protocol.startsWith('http')) return start; // refused before the provider
  assert.strictEqual(to.host, { google: 'accounts.google.com', facebook: 'www.facebook.com', apple: 'appleid.apple.com' }[provider]);
  who = person; nonce = bad.nonce || to.searchParams.get('nonce');
  const answer = new URLSearchParams({ code: 'c', state: to.searchParams.get('state'), ...bad.answer });
  if (provider !== 'apple') return req('GET', `/auth/${provider}/callback?${answer}`);
  assert.strictEqual(to.searchParams.get('response_mode'), 'form_post');
  assert.strictEqual(to.searchParams.get('redirect_uri'), 'https://kinan.example/auth/apple/callback');
  if (person.user) answer.set('user', person.user);
  return req('POST', '/auth/apple/callback', answer);
}
const people = { google: { sub: 'g1', email: 'g@example.test', name: 'G' }, facebook: { id: 'f1', email: 'f@example.test', name: 'F' }, apple: { sub: 'a1', email: 'a@example.test', user: JSON.stringify({ name: { firstName: 'Lina', lastName: 'Borg' } }) } };

test('the config says which choices work', async () => {
  const c = (await req('GET', '/api/config/public')).body;
  const apps = ['shop_app', 'reels_app', 'ship'];
  assert.deepStrictEqual(c.app_signin, { google: apps, facebook: apps, apple: apps });
  assert.strictEqual(c.apple_web, true); assert.strictEqual(c.whatsapp_signin, true);
});

for (const provider of ['google', 'facebook', 'apple']) {
  test(`${provider}: the same customer in the Shop, Reels and Ship apps, only with the app's own verifier`, async () => {
    const ids = new Set();
    for (const app of Object.keys(HOME)) {
      const { verifier, challenge } = pkce();
      const back = await browser(provider, app, people[provider], { challenge });
      const link = new URL(back.location);
      assert.strictEqual(`${link.protocol}//${link.host}`, HOME[app]);
      assert.strictEqual(back.cookie, null, 'no browser session for the app flow');
      const code = link.searchParams.get('code');
      const ok = await req('POST', '/api/auth/google/handoff', { code, verifier });
      assert.strictEqual(ok.status, 200, JSON.stringify(ok.body)); assert.strictEqual(ok.body.user.role, 'buyer');
      ids.add(ok.body.user.id);
      assert.strictEqual((await req('POST', '/api/auth/google/handoff', { code, verifier })).status, 400, 'once');
      const stolen = new URL((await browser(provider, app, people[provider], { challenge })).location).searchParams.get('code');
      assert.strictEqual((await req('POST', '/api/auth/google/handoff', { code: stolen, verifier: pkce().verifier })).status, 400);
    }
    assert.strictEqual(ids.size, 1);
  });

  test(`${provider}: no challenge, a closed page and a repeated state are refused`, async () => {
    assert.match(decodeURIComponent((await browser(provider, 'shop_app', people[provider])).location), /^kinanshop:\/\/signin\?login_error=Update the app/);
    const closed = await browser(provider, 'shop_app', people[provider], { challenge: pkce().challenge, bad: { answer: { error: 'user_cancelled_authorize' } } });
    assert.strictEqual(closed.location, 'kinanshop://signin');
    const forged = await browser(provider, 'shop_app', people[provider], { challenge: pkce().challenge, bad: { answer: { state: 'other' } } });
    assert.match(forged.location, /^\/\?login_error=/);
  });
}

test('Ship records no shop terms, Shop and Reels do', async () => {
  for (const [app, terms] of [['ship', false], ['shop_app', true], ['reels_app', true]]) {
    for (const provider of ['google', 'facebook', 'apple']) {
      const email = `${provider}-${app}@example.test`.replace('_', '-');
      await browser(provider, app, { sub: email, id: email, email, name: 'N' }, { challenge: pkce().challenge });
      const u = db.users.find((x) => x.email === email);
      assert.strictEqual(Boolean(u?.terms), terms, `${provider} ${app}`);
    }
  }
});

test('Apple on the website: cookie session, the name of the first time, back to the page; deletion revokes it', async () => {
  const r = await browser('apple', 'shop', { sub: 'a2', email: 'mona@example.test', user: JSON.stringify({ name: { firstName: 'Mona', lastName: 'Zed' } }) }, { next: '#/cart' });
  assert.strictEqual(r.status, 303); assert.strictEqual(r.location, '/#/cart'); assert.match(r.cookie, /HttpOnly; SameSite=Lax/);
  const u = db.users.find((x) => x.email === 'mona@example.test');
  assert.strictEqual(u.name, 'Mona Zed'); assert.strictEqual(u.role, 'buyer'); assert.ok(u.terms);
  const cookie = r.cookie.split(';')[0];
  assert.ok(!JSON.stringify((await req('GET', '/api/me', null, { Cookie: cookie })).body).includes('rt-web'));
  appleCalls.length = 0;
  const token = decodeURIComponent(cookie.split('=')[1]);
  const d = await req('POST', '/api/buyer/account/delete', { confirm: 'DELETE' }, { Authorization: `Bearer ${token}` });
  assert.strictEqual(d.status, 200, JSON.stringify(d.body));
  assert.deepStrictEqual(appleCalls.map(([p, f]) => [p, f.client_id, f.token]), [['/auth/revoke', 'shop.kinan.web', 'rt-web']]);
});

test('Apple: a wrong nonce, the owner and staff are refused', async () => {
  auth.createStaff({ email: 'wh@example.test', password: 'local-test-1', name: 'W', role: 'warehouse' });
  const cases = [[{ sub: 'a9', email: 'x9@example.test' }, { nonce: 'other' }, /could not be verified/], [{ sub: 'a8', email: 'boss@example.test' }, {}, /signs in with Google/], [{ sub: 'a7', email: 'wh@example.test' }, {}, /Staff accounts/]];
  for (const [person, bad, text] of cases) {
    const r = await browser('apple', 'shop', person, { bad });
    assert.match(decodeURIComponent(r.location), text); assert.strictEqual(r.cookie, null);
    assert.ok(!db.users.find((x) => x.apple_sub === person.sub));
  }
});

test('WhatsApp: the code goes by WhatsApp, with the limits of SMS codes', async () => {
  const phone = '+35679123456';
  const s = await req('POST', '/api/auth/phone/start', { phone, channel: 'whatsapp', lang: 'ar' });
  assert.strictEqual(s.status, 200, JSON.stringify(s.body));
  assert.deepStrictEqual(twilio.pop(), ['Verifications', { To: phone, Channel: 'whatsapp', Locale: 'ar' }]);
  assert.strictEqual((await req('POST', '/api/auth/phone/start', { phone })).status, 429, 'one code a minute, whatever the channel');
  assert.strictEqual((await req('POST', '/api/auth/phone/start', { phone: '+2348012345678', channel: 'whatsapp' })).status, 400);
  assert.strictEqual((await req('POST', '/api/auth/phone/verify', { phone, code: '000000', app: 'ship' })).status, 400);
  const v = await req('POST', '/api/auth/phone/verify', { phone, code: '123456', name: 'Sami', app: 'ship' });
  assert.strictEqual(v.status, 200); assert.strictEqual(v.body.user.name, 'Sami'); assert.ok(v.body.token);
  assert.ok(!db.users.get(v.body.user.id).terms, 'Ship shows no shop terms');
  await req('POST', '/api/auth/phone/start', { phone: '+35679123457', channel: 'anything' });
  assert.strictEqual(twilio.pop()[1].Channel, 'sms');
});

test('nothing is offered or started until it is set up', async () => {
  const keep = { ...process.env };
  try {
    delete process.env.TWILIO_VERIFY_WHATSAPP; delete process.env.APPLE_SERVICE_ID; delete process.env.FACEBOOK_APP_SECRET;
    const c = (await req('GET', '/api/config/public')).body;
    assert.strictEqual(c.whatsapp_signin, false); assert.strictEqual(c.phone_signin, true, 'SMS stays');
    assert.strictEqual(c.apple_web, false); assert.deepStrictEqual([c.app_signin.apple, c.app_signin.facebook], [[], []]);
    const w = await req('POST', '/api/auth/phone/start', { phone: '+35679123458', channel: 'whatsapp' });
    assert.strictEqual(w.status, 503);
    for (const p of ['apple', 'facebook']) assert.match((await req('GET', `/auth/${p}?app=ship&challenge=${pkce().challenge}`)).location, /^kinanship:\/\/signin\?login_error=/);
  } finally { Object.assign(process.env, keep); }
});
