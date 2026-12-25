// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Flutter app: FCM HTTP v1 sending (mocked Google endpoints), FCM device registration, app-link verification files. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nativepush-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', CONTACT_EMAIL: 'support@kinan.example' });
for (const k of ['STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'APPLE_TEAM_ID', 'ANDROID_CERT_SHA256', 'FCM_SERVICE_ACCOUNT_JSON']) delete process.env[k];

// A throwaway service account (generated here; not a real credential)
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const serviceAccount = { type: 'service_account', project_id: 'kinan-test', client_email: 'push@kinan-test.iam.example', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' };

const calls = { token: [], send: [] };
let sendStatus = () => ({ status: 200, body: { name: 'projects/kinan-test/messages/1' } });
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname === 'oauth2.googleapis.com') { calls.token.push(Object.fromEntries(new URLSearchParams(opts.body))); return { ok: true, status: 200, json: async () => ({ access_token: 'ya29.test', expires_in: 3600 }) }; }
  if (u.hostname === 'fcm.googleapis.com') {
    const body = JSON.parse(opts.body); calls.send.push({ url: String(url), headers: opts.headers, body });
    const r = sendStatus(body.message.token);
    return { ok: r.status === 200, status: r.status, json: async () => r.body };
  }
  return realFetch(url, opts);
};
const db = require('../src/db');
const auth = require('../src/auth');
const push = require('../src/push');
const fcm = require('../src/services/system/fcm');
const appLinks = require('../src/services/system/appLinks');
const { server } = require('../src/server');
let base;
test.before(async () => { await db.init(); auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const api = async (method, p, body, token) => { const r = await realFetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j, headers: r.headers }; };
const wait = () => new Promise((r) => setTimeout(r, 60));
const TOKEN_A = `fcmA:${'a'.repeat(140)}`;
const TOKEN_B = `fcmB:${'b'.repeat(140)}`;

test('FCM devices: registration, sending with deep-link data, removal of unregistered tokens', async () => {
  await api('POST', '/api/auth/register', { role: 'buyer', email: 'n@x.com', password: 'buyerpass1', name: 'Nora' });
  const t = (await api('POST', '/api/auth/login', { email: 'n@x.com', password: 'buyerpass1' })).body.token;
  const uid = db.users.find((u) => u.email === 'n@x.com').id;

  assert.strictEqual((await api('POST', '/api/push/devices', { token: 'short', provider: 'fcm' }, t)).status, 400);
  assert.strictEqual((await api('POST', '/api/push/devices', { token: TOKEN_A, provider: 'fcm', platform: 'ios' }, t)).status, 200);
  assert.strictEqual((await api('POST', '/api/push/devices', { token: TOKEN_B, provider: 'fcm', platform: 'android' }, t)).status, 200);
  assert.deepStrictEqual(db.devices.all((d) => d.user_id === uid).map((d) => [d.provider, d.platform]), [['fcm', 'ios'], ['fcm', 'android']]);

  // FCM off (no service account): nothing is sent
  push.toUser(uid, { title: 'Hi', body: 'x', url: '/#/orders/ord_1' });
  await wait();
  assert.strictEqual(calls.send.length, 0);

  process.env.FCM_SERVICE_ACCOUNT_JSON = Buffer.from(JSON.stringify(serviceAccount)).toString('base64');
  sendStatus = (tok) => (tok === TOKEN_B ? { status: 404, body: { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } } } : { status: 200, body: {} });
  push.toUser(uid, { title: 'Return approved', body: 'RMA-1A2B3C4D', url: '/#/orders/ord_1', tag: 'rma-1', data: { kind: 'rma', rma_code: 'RMA-1A2B3C4D', order_id: 'ord_1', secret: 'dropped' } });
  await wait();

  // OAuth: a JWT bearer grant signed with the service-account key
  assert.strictEqual(calls.token.length, 1);
  const [h, p, sig] = calls.token[0].assertion.split('.');
  assert.ok(crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(sig, 'base64url')));
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.strictEqual(claims.iss, serviceAccount.client_email);
  assert.strictEqual(claims.scope, 'https://www.googleapis.com/auth/firebase.messaging');

  assert.strictEqual(calls.send.length, 2);
  const m = calls.send[0];
  assert.strictEqual(m.url, 'https://fcm.googleapis.com/v1/projects/kinan-test/messages:send');
  assert.strictEqual(m.headers.Authorization, 'Bearer ya29.test');
  assert.deepStrictEqual(m.body.message.data, { kind: 'rma', order_id: 'ord_1', rma_code: 'RMA-1A2B3C4D', url: '/#/orders/ord_1', tag: 'rma-1' });
  assert.strictEqual(m.body.message.apns.headers['apns-collapse-id'], 'rma-1');
  assert.strictEqual(m.body.message.android.notification.channel_id, 'kinan_orders');
  // The unregistered token is forgotten; the other stays
  assert.deepStrictEqual(db.devices.all((d) => d.user_id === uid).map((d) => d.token), [TOKEN_A]);

  // Without explicit data, shop links still route in the app; the access token is reused
  push.toUser(uid, { title: 'Shipped', body: 'x', url: '/#/orders/ord_9' });
  await wait();
  assert.deepStrictEqual(calls.send.at(-1).body.message.data, { kind: 'order', order_id: 'ord_9', url: '/#/orders/ord_9' });
  assert.strictEqual(calls.token.length, 1);

  // Signing out on the phone removes its token
  assert.strictEqual((await api('DELETE', '/api/push/devices', { token: TOKEN_A }, t)).status, 200);
  assert.strictEqual(db.devices.all((d) => d.user_id === uid).length, 0);
  delete process.env.FCM_SERVICE_ACCOUNT_JSON; fcm._reset();
});

test('dataFromUrl maps shop links to app routes', () => {
  assert.deepStrictEqual(push.dataFromUrl('/#/orders/ord_7'), { kind: 'order', order_id: 'ord_7' });
  assert.deepStrictEqual(push.dataFromUrl('/#/p/lst_3'), { kind: 'product', listing_id: 'lst_3' });
  assert.deepStrictEqual(push.dataFromUrl('/seller#/orders'), { kind: 'home' });
});

test('app-link verification files: 404 until configured, then exact JSON; invalid identifiers ignored', async () => {
  assert.strictEqual((await api('GET', '/.well-known/apple-app-site-association')).status, 404);
  assert.strictEqual((await api('GET', '/.well-known/assetlinks.json')).status, 404);
  Object.assign(process.env, { APPLE_TEAM_ID: 'ABCDE12345', IOS_APP_BUNDLE_IDS: 'shop.kinan.app, bad id', ANDROID_CERT_SHA256: `${'AB:'.repeat(31)}AB, not-a-hash` });
  try {
    const a = await api('GET', '/.well-known/apple-app-site-association');
    assert.strictEqual(a.status, 200);
    assert.strictEqual(a.headers.get('content-type'), 'application/json');
    assert.deepStrictEqual(a.body.applinks.details[0].appIDs, ['ABCDE12345.shop.kinan.app']);
    assert.deepStrictEqual(a.body.applinks.details[0].components.map((c) => c['/']), appLinks.LINK_PATHS);
    const g = await api('GET', '/.well-known/assetlinks.json');
    assert.strictEqual(g.status, 200);
    assert.deepStrictEqual(g.body, [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'shop.kinan.app', sha256_cert_fingerprints: [`${'AB:'.repeat(31)}AB`] } }]);
  } finally { for (const k of ['APPLE_TEAM_ID', 'IOS_APP_BUNDLE_IDS', 'ANDROID_CERT_SHA256']) delete process.env[k]; }
});

test('/orders/<id> opens the order in the shop (App Link fallback without the app)', async () => {
  const r = await api('GET', '/orders/ord_42');
  assert.strictEqual(r.status, 302);
  assert.strictEqual(r.headers.get('location'), '/#/orders/ord_42');
});

test('the committed templates (mobile/deploy/well-known) match what the server serves', () => {
  const dir = path.join(__dirname, '..', 'mobile', 'deploy', 'well-known');
  const env = { APPLE_TEAM_ID: 'ABCDE12345', ANDROID_CERT_SHA256: `${'AB:'.repeat(31)}AB` };
  const aasa = JSON.parse(fs.readFileSync(path.join(dir, 'apple-app-site-association'), 'utf8').replace('APPLE_TEAM_ID', env.APPLE_TEAM_ID));
  const links = JSON.parse(fs.readFileSync(path.join(dir, 'assetlinks.json'), 'utf8').replace('PLAY_APP_SIGNING_SHA256', env.ANDROID_CERT_SHA256));
  assert.deepStrictEqual(aasa, appLinks.appleAppSiteAssociation(env));
  assert.deepStrictEqual(links, appLinks.assetLinks(env));
});
