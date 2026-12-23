// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The US$10 welcome code: emailed to each new customer, added to the wallet once, by its owner only. Temporary data, Brevo faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'welcome-gift-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', BREVO_API_KEY: 'x', MAIL_FROM: 'noreply@kinan.example', SALE_CURRENCY: 'usd' });
const mails = []; const realFetch = global.fetch;
global.fetch = async (url, o = {}) => {
  if (new URL(url).hostname !== 'api.brevo.com') return realFetch(url, o);
  if (!String(url).endsWith('/smtp/email')) return { ok: false, status: 404, text: async () => '{}' };
  mails.push(JSON.parse(o.body)); return { ok: true, status: 201, text: async () => '{}', json: async () => ({}) };
};
const auth = require('../src/auth'); const db = require('../src/db');
const { server } = require('../src/server');
let base; let boss;
async function api(method, p, body, token, lang = 'en') {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', 'X-Kinan-Lang': lang, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const login = async (email, password, app) => (await api('POST', '/api/auth/login', { email, password, app })).body.token;
/** A new customer: their session, their welcome email and the code in it. */
async function join(email, lang = 'en') {
  const r = await api('POST', '/api/auth/register', { role: 'buyer', email, password: 'buyerpass1', name: 'Lina', ...(lang === 'ar' ? { lang } : {}) }, null, lang);
  assert.strictEqual(r.status, 201, JSON.stringify(r.body));
  const mine = () => mails.find((m) => m.to[0].email === email && m.attachment);
  for (let i = 0; i < 100 && !mine(); i++) await new Promise((x) => setTimeout(x, 20));
  const html = mine().htmlContent;
  return { id: r.body.id, reply: r.body, html, subject: mine().subject, code: (html.match(/KINAN-[A-Z2-9]{4}-[A-Z2-9]{4}/) || [])[0], token: await login(email, 'buyerpass1', 'shop') };
}
const redeem = (u, code) => api('POST', '/api/buyer/giftcards/redeem', { code }, u.token);
const balance = async (u) => (await api('GET', '/api/buyer/wallet', null, u.token)).body.balance;
let lina; let omar;

test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; boss = await login('boss@x.com', 'adminpass1'); });
test.after(() => server.close());

test('each new customer is emailed a code of their own; pasting it adds US$10 once', async () => {
  lina = await join('lina@x.com'); omar = await join('omar@x.com');
  assert.ok(lina.code && omar.code && lina.code !== omar.code);
  assert.ok(lina.html.includes(`https://kinan.example/#/giftcards/${lina.code}`)); assert.match(lina.html, /Your \$10 code/);
  assert.ok(!JSON.stringify(lina.reply).includes(lina.code), 'the code is only in the email');
  assert.strictEqual(await balance(lina), 0, 'nothing is added before the code is pasted');
  const r = await redeem(lina, ` ${lina.code.toLowerCase()} `);
  assert.strictEqual(r.status, 200); assert.strictEqual(r.body.added, 10); assert.strictEqual(await balance(lina), 10);
  assert.strictEqual((await redeem(lina, lina.code)).status, 409); assert.strictEqual(await balance(lina), 10);
});

test('someone else’s code is refused like a wrong one, and still works for its owner', async () => {
  assert.strictEqual((await redeem(lina, omar.code)).status, 404); assert.strictEqual(await balance(lina), 10);
  assert.strictEqual((await api('POST', '/api/buyer/giftcards/redeem', { code: omar.code })).status, 401);
  const both = await Promise.all([redeem(omar, omar.code), redeem(omar, omar.code)]);
  assert.deepStrictEqual(both.map((r) => r.status).sort(), [200, 409], 'two clicks at once add it once'); assert.strictEqual(await balance(omar), 10);
});

test('one gift per mailbox: other spellings and a deleted then reopened account get no second code', async () => {
  assert.ok((await join('sara.k@gmail.com')).code);
  const again = await join('sarak+2@gmail.com'); assert.strictEqual(again.code, undefined); assert.match(again.html, /Start shopping/);
  assert.strictEqual((await api('POST', '/api/buyer/account/delete', { password: 'buyerpass1', confirm: 'DELETE', forfeit_wallet: true }, lina.token)).status, 200);
  mails.length = 0; assert.strictEqual((await join('lina@x.com')).code, undefined);
});

test('Arabic sign-up: the code and how to use it in Arabic; pasted at checkout, the customer is sent to the wallet', async () => {
  const u = await join('noor@x.com', 'ar'); assert.ok(u.code); assert.match(u.html, /كود هديتك بقيمة 10 دولار/); assert.doesNotMatch(u.html, /Your \$10 code/);
  const r = await api('POST', '/api/buyer/coupon', { code: u.code, subtotal: 50 }, u.token);
  assert.strictEqual(r.status, 400); assert.match(r.body.error, /Wallet page/);
});

test('admin: only staff see or change it; off or at the limit no code is sent, and codes already sent still work', async () => {
  const U = '/api/admin/welcome-gift';
  assert.strictEqual((await api('GET', U, null, omar.token)).status, 403); assert.strictEqual((await api('PUT', U, { limit: 9999 }, omar.token)).status, 403);
  const s = (await api('GET', U, null, boss)).body;
  assert.deepStrictEqual([s.enabled, s.limit, s.given, s.used, s.used_value], [true, 100, 4, 2, 20]);
  assert.strictEqual((await api('PUT', U, { limit: -1 }, boss)).status, 400);
  await api('PUT', U, { limit: 5 }, boss);
  const last = await join('last@x.com'); assert.ok(last.code); assert.strictEqual((await join('over@x.com')).code, undefined);
  await api('PUT', U, { limit: 50, enabled: false }, boss); assert.strictEqual((await join('off@x.com')).code, undefined);
  assert.strictEqual((await redeem(last, last.code)).status, 200);
  assert.strictEqual(db.wallet.all((w) => w.user_id === last.id).length, 1);
});
