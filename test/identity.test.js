// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* One Kinan ID per person: the ID, the welcome emails and stamped letters, one sign-in for the shop and the Seller
   Center, and customer parcels at the warehouse. Temporary data; Brevo is faked, no real email is sent. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'identity-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', BREVO_API_KEY: 'x', MAIL_FROM: 'noreply@kinan.example' });
const mails = []; const realFetch = global.fetch; let brevoFails = false;
global.fetch = async (url, o = {}) => {
  if (new URL(url).hostname !== 'api.brevo.com') return realFetch(url, o);
  if (!String(url).endsWith('/smtp/email')) return { ok: false, status: 404, text: async () => '{}' };
  if (brevoFails) return { ok: false, status: 500, text: async () => 'down' };
  mails.push(JSON.parse(o.body)); return { ok: true, status: 201, text: async () => '{}', json: async () => ({}) };
};
const auth = require('../src/auth');
const db = require('../src/db');
const identity = require('../src/services/accounts/identity');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function call(method, p, body, headers = {}) {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined });
  const buf = Buffer.from(await r.arrayBuffer()); let j; try { j = JSON.parse(buf.toString()); } catch { j = null; }
  return { status: r.status, body: j, buf, type: r.headers.get('content-type'), cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
}
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const settle = async (n, to) => { for (let i = 0; i < 100 && mails.filter((m) => m.to[0].email === to).length < n; i++) await new Promise((r) => setTimeout(r, 20)); await new Promise((r) => setTimeout(r, 40)); return mails.filter((m) => m.to[0].email === to); };
const isPdf = (a) => Buffer.from(a.content, 'base64').subarray(0, 5).toString() === '%PDF-';
const buyer = (email, more = {}) => call('POST', '/api/auth/register', { role: 'buyer', email, password: 'buyerpass1', name: 'Lina Haddad', ...more }, { 'X-Kinan-Lang': 'en' });
const signIn = (email, password, app) => call('POST', '/api/auth/login', { email, password, app });
const NAMES = { name: 'KINAN Malta', country: 'mt', recipient: 'KINAN', line1: '1 Test Street', city: 'Valletta' };
let bossToken;

test('no warehouse open: the ID, a stamped welcome letter and the invitation to sell — no warehouse email yet', async () => {
  bossToken = (await signIn('boss@x.com', 'adminpass1')).body.token;
  assert.strictEqual(db.users.find((u) => u.role === 'admin').kinan_id, undefined, 'staff have no customer ID');
  const r = await buyer('lina@x.com');
  assert.match(r.body.kinan_id, identity.ID_RE);
  const got = await settle(2, 'lina@x.com');
  assert.deepStrictEqual(got.map((m) => m.subject), ['Welcome to Kinan 🎁', 'Want to sell on Kinan?']);
  assert.strictEqual(got[0].attachment.length, 1); assert.ok(isPdf(got[0].attachment[0])); assert.ok(got[0].attachment[0].name.includes(r.body.kinan_id));
  assert.ok(got[0].htmlContent.includes(r.body.kinan_id));
  const u = db.users.get(r.body.id);
  assert.strictEqual(u.terms.version, require('../src/legal').UPDATED); assert.ok(u.terms.accepted_at);
  const token = (await signIn('lina@x.com', 'buyerpass1', 'shop')).body.token;
  assert.deepStrictEqual((await call('GET', '/api/buyer/kinan-id', null, bearer(token))).body, { kinan_id: r.body.kinan_id, warehouses: [] });
  const pdf = await call('GET', '/api/buyer/welcome-letter', null, bearer(token));
  assert.strictEqual(pdf.type, 'application/pdf'); assert.strictEqual(pdf.buf.subarray(0, 5).toString(), '%PDF-');
  assert.strictEqual((await call('GET', '/api/buyer/welcome-letter')).status, 401);
});

test('admin opens a warehouse: new customers get it as the third email, earlier ones at the next sign-in, once', async () => {
  const U = '/api/admin/customer-warehouses';
  const lina = (await signIn('lina@x.com', 'buyerpass1', 'shop')).body.token;
  assert.strictEqual((await call('GET', U, null, bearer(lina))).status, 403);
  let list = (await call('GET', U, null, bearer(bossToken))).body.warehouses;
  assert.ok(list.length && list.every((w) => w.enabled === false), 'every address starts closed');
  assert.strictEqual((await call('POST', U, { ...NAMES, city: '' }, bearer(bossToken))).status, 400);
  list = (await call('POST', U, NAMES, bearer(bossToken))).body.warehouses;
  const w = list.find((x) => x.custom); assert.strictEqual(w.enabled, false); assert.strictEqual(w.country, 'MT');
  await call('PATCH', U, { key: w.key, enabled: true }, bearer(bossToken));

  const omar = (await buyer('omar@x.com')).body;
  const got = await settle(3, 'omar@x.com');
  assert.deepStrictEqual(got.map((m) => m.subject), ['Welcome to Kinan 🎁', 'Want to sell on Kinan?', 'Your Kinan warehouse addresses']);
  assert.ok(got[2].htmlContent.includes(`1 Test Street · ID ${omar.kinan_id}`));

  db.users.update(db.users.find((x) => x.email === 'lina@x.com').id, { created_at: Date.now() - 86400e3 });
  brevoFails = true; await signIn('lina@x.com', 'buyerpass1', 'shop'); await new Promise((r) => setTimeout(r, 80)); brevoFails = false;
  await signIn('lina@x.com', 'buyerpass1', 'shop'); // the failed email is tried again
  await signIn('lina@x.com', 'buyerpass1', 'shop');
  assert.strictEqual((await settle(3, 'lina@x.com')).filter((m) => /warehouse/.test(m.subject)).length, 1);
});

test('the signed-in customer opens a shop with the same account: same ID, terms required, letter and guide attached', async () => {
  const shop = await signIn('omar@x.com', 'buyerpass1', 'shop'); const jar = { cookie: shop.cookie, 'X-Kinan-App': 'seller' };
  assert.deepStrictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body, { available: true, email: 'omar@x.com', name: 'Lina Haddad', state: 'create' });
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller')).body.available, false);
  assert.strictEqual((await call('POST', '/api/auth/app-access', { app: 'seller' }, jar)).status, 400, 'terms first');
  assert.strictEqual((await call('POST', '/api/auth/app-access', { app: 'admin', accept_terms: true }, jar)).status, 400, 'never the admin');
  const r = await call('POST', '/api/auth/app-access', { app: 'seller', accept_terms: true, shop_name: 'Omar Home' }, jar);
  assert.strictEqual(r.status, 200); assert.match(r.cookie, /^ssid=/); assert.strictEqual(r.body.user.role, 'seller');
  assert.strictEqual(r.body.user.kinan_id, shop.body.user.kinan_id);
  const s = db.sellers.get(r.body.user.seller_id);
  assert.strictEqual(s.status, 'pending', 'Kinan still approves the shop'); assert.strictEqual(s.terms.version, auth.SELLER_TERMS_VERSION);
  const mail = (await settle(4, 'omar@x.com')).find((m) => m.subject === 'Welcome to Kinan Seller');
  assert.strictEqual(mail.attachment.length, 2); assert.ok(mail.attachment.every(isPdf)); assert.match(mail.attachment[1].name, /Kinan-seller-guide-en/);
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body.state, 'open');
  // still no staff rights
  for (const p of ['/api/admin/users', '/api/warehouse/overview']) assert.strictEqual((await call('GET', p, null, bearer(shop.body.token))).status, 403, p);
});

test('an account made with someone else’s email never opens their other account', async () => {
  await call('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 'victim@x.com', password: 'victimpass1', shop_name: 'Victim' });
  await buyer('victim@x.com', { password: 'attacker123' });
  const bad = await signIn('victim@x.com', 'attacker123', 'shop'); const jar = { cookie: bad.cookie, 'X-Kinan-App': 'seller' };
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body.state, 'password');
  assert.strictEqual((await call('POST', '/api/auth/app-access', { app: 'seller', accept_terms: true }, jar)).status, 401);
  assert.strictEqual((await call('POST', '/api/auth/app-access', { app: 'seller', password: 'attacker123' }, jar)).status, 401);
  // the same Google account on a password account proves nothing about who set the password
  const [b, s] = ['buyer', 'seller'].map((role) => db.users.find((u) => u.email === 'victim@x.com' && u.role === role));
  db.users.update(b.id, { google_sub: 'g1' }); db.users.update(s.id, { google_sub: 'g1' });
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body.state, 'password');
  // with the right password the accounts are connected; a password reset disconnects them again
  assert.strictEqual((await call('POST', '/api/auth/app-access', { app: 'seller', password: 'victimpass1' }, jar)).status, 200);
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body.state, 'open');
  auth.resetPassword(auth.createResetToken(db.users.get(s.id)), 'newpassword1');
  assert.strictEqual((await call('GET', '/api/auth/app-access?app=seller', null, jar)).body.state, 'password');
});

test('warehouse: staff see whose parcel it is by the Kinan ID; a wrong or foreign ID is refused', async () => {
  const lina = db.users.find((u) => u.email === 'lina@x.com'); const H = bearer(bossToken);
  const typed = `${lina.kinan_id.slice(0, 2)}-${lina.kinan_id.slice(2, 6)} ${lina.kinan_id.slice(6)}`.toLowerCase();
  const got = await call('POST', '/api/warehouse/receive', { tracking: 'OWN1', kinan_id: typed }, H);
  assert.deepStrictEqual(got.body.readback.customer, { kinan_id: lina.kinan_id, name: 'Lina Haddad' });
  assert.strictEqual(db.parcels.find((p) => p.tracking === 'OWN1').customer_id, lina.id);
  assert.strictEqual((await call('GET', `/api/warehouse/customers/${lina.kinan_id}`, null, H)).body.email, 'lina@x.com');
  assert.strictEqual((await call('POST', '/api/warehouse/receive', { tracking: 'OWN2', kinan_id: 'KN123' }, H)).status, 400);
  assert.strictEqual((await call('POST', '/api/warehouse/receive', { tracking: 'OWN2', kinan_id: 'KN00000000' }, H)).status, 404);
  assert.ok(!db.parcels.find((p) => p.tracking === 'OWN2'));
  const o = db.orders.insert({ buyer_id: 'usr_other', lines: [], timeline: [], status: 'awaiting_parcels', shipping_address: {} });
  db.parcels.insert({ tracking: 'OTHER1', order_id: o.id, status: 'expected' });
  assert.strictEqual((await call('POST', '/api/warehouse/receive', { tracking: 'OTHER1', kinan_id: lina.kinan_id }, H)).status, 409);
  db.orders.remove(o.id); db.parcels.remove(db.parcels.find((p) => p.tracking === 'OTHER1').id);
});

test('a letter states an agreement only when it is on record; a deleted account loses its ID', async () => {
  const docs = require('../src/services/system/welcomeDocs'); const lina = db.users.find((u) => u.email === 'lina@x.com');
  const { PDF } = require('../src/pdf'); const drawn = []; const real = PDF.prototype.text;
  PDF.prototype.text = function text(s, ...a) { drawn.push(String(s)); return real.call(this, s, ...a); };
  try {
    docs.customerLetter(lina); assert.ok(drawn.includes('Your agreement to the terms'));
    drawn.length = 0; docs.customerLetter({ ...lina, terms: undefined }); assert.ok(!drawn.some((s) => /agree/i.test(s)));
  } finally { PDF.prototype.text = real; }
  const { token } = (await signIn('lina@x.com', 'buyerpass1', 'shop')).body;
  assert.strictEqual((await call('POST', '/api/buyer/account/delete', { confirm: 'DELETE', password: 'buyerpass1' }, bearer(token))).status, 200);
  assert.strictEqual(db.users.get(lina.id).kinan_id, undefined);
  assert.throws(() => identity.whoIs(lina.kinan_id), /No customer/);
});

test('each subject leaves from its own Kinan address once the domain is authenticated, else from the general one', async () => {
  assert.ok(mails.every((m) => m.sender.email === 'noreply@kinan.example'));
  db.settings.insert({ id: 'mail_domain', domain: 'kinan.example', authenticated: true, sender_ready: true });
  await buyer('nora@x.com'); const got = await settle(3, 'nora@x.com');
  assert.deepStrictEqual(got.map((m) => [m.sender.email, m.replyTo.email]), ['hello', 'sellers', 'support'].map((d) => [`${d}@kinan.example`, `${d}@kinan.example`]));
});

test('one language and one platform logo per email: the language of the sign-in, never both', async () => {
  const arabic = /[\u0600-\u06FF]/; const reg = (email, lang) => call('POST', '/api/auth/register', { role: 'buyer', email, password: 'buyerpass1', name: 'Sam' }, lang ? { 'X-Kinan-Lang': lang } : {});
  await reg('ar1@x.com', 'ar'); await reg('fr1@x.com', 'fr'); await reg('none@x.com');
  for (const [to, ar] of [['ar1@x.com', true], ['fr1@x.com', false], ['none@x.com', false]]) {
    const got = await settle(3, to); assert.strictEqual(got.length, 3);
    for (const m of got) {
      assert.strictEqual(arabic.test(m.subject + m.htmlContent), ar, `${to} ${m.subject}`);
      assert.ok(!/<hr/.test(m.htmlContent), 'one version only');
      if (ar) assert.ok(!/Kinan ID|Seller Center|Warehouses|>Shop</.test(m.htmlContent), m.subject);
    }
    assert.deepStrictEqual(got.map((m) => m.htmlContent.match(/assets\/(icon[\w-]*\.png)/)[1]), ['icon-192.png', 'icon-seller-192.png', 'icon-warehouse-192.png']);
    assert.deepStrictEqual(got.map((m) => m.htmlContent.match(/<body style="margin:0;background:(#\w+)/)[1]), ['#f5f7f4', '#f5f7f4', '#e8eefd'], 'the warehouse email has its own background');
  }
  // Signing in with the app in another language moves the account, and its letter, to that language
  const u = db.users.find((x) => x.email === 'fr1@x.com');
  await call('POST', '/api/auth/login', { email: 'fr1@x.com', password: 'buyerpass1', app: 'shop' }, { 'X-Kinan-Lang': 'ar' });
  assert.strictEqual(db.users.get(u.id).lang, 'ar');
  await signIn('fr1@x.com', 'buyerpass1', 'shop');
  assert.strictEqual(db.users.get(u.id).lang, 'ar', 'a sign-in that names no language keeps it');
  assert.deepStrictEqual(['ar', 'de', null].map((l) => require('../src/services/system/welcomeDocs').guides('seller', l).map((x) => x.name).join()), ['Kinan-seller-guide-ar.pdf', 'Kinan-seller-guide-en.pdf', 'Kinan-seller-guide-en.pdf']);
});

test('an approved API partner gets the working guide with the approval email', async () => {
  const O = require('../src/partner/onboarding');
  const a = O.apply({ business_name: 'Souq', website: 'https://souq.example', platform: 'shopify', contact_name: 'Sam', email: 'sam@souq.example', country: 'MT', markets: ['DE'], accept: true });
  O.approve(a.id, {}, { id: 'boss' });
  const mail = (await settle(2, 'sam@souq.example')).find((m) => /approved/.test(m.subject));
  assert.strictEqual(mail.sender.email, 'info@kinan.example');
  assert.strictEqual(mail.attachment.length, 1); assert.ok(isPdf(mail.attachment[0]));
  assert.ok(!/knp_(test|live)_/.test(JSON.stringify(mail)), 'keys are never in the email');
});
