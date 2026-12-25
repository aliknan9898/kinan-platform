// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The 50% code of each new customer: emailed, for the first order, once, by its owner only. Temporary data, Brevo faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.CHARM_PRICES = '0'; delete process.env.STRIPE_SECRET_KEY;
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
  return { id: r.body.id, reply: r.body, html, subject: mine().subject, code: (html.match(/KINAN50[A-Z2-9]{6}/) || [])[0], token: await login(email, 'buyerpass1', 'shop') };
}
const tryCode = (u, code, subtotal = 50) => api('POST', '/api/buyer/coupon', { code, subtotal }, u.token);
const addr = { name: 'B', phone: '+966', country_code: 'SA', city: 'Riyadh', line1: 'St 1' };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
let lina; let omar; let item;
const order = (u, code) => api('POST', '/api/buyer/checkout', { items: [item], shipping_address: addr, coupon: code }, u.token);

test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; boss = await login('boss@x.com', 'adminpass1'); });
test.after(() => server.close());

test('each new customer is emailed a 50% code of their own, with no largest discount, and only the email shows it', async () => {
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'S' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const p = (await api('POST', '/api/seller/products/manual', { title: 'Lamp', category: 'home', weight_kg: 0.5, images: [PNG], variants: [{ name: 'One', price: 50, stock: 5 }] }, await login('s@x.com', 'sellerpass'))).body;
  await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss); item = { listing_id: p.id, mp_sku_id: p.skus[0].mp_sku_id, qty: 1 };
  lina = await join('lina@x.com'); omar = await join('omar@x.com');
  assert.ok(lina.code && omar.code && lina.code !== omar.code);
  assert.match(lina.html, /Your 50% code/); assert.match(lina.html, /50% off the items of your first order\./); assert.doesNotMatch(lina.html, /WELCOME10/);
  assert.ok(!JSON.stringify(lina.reply).includes(lina.code));
  assert.strictEqual((await tryCode(lina, ` ${lina.code.toLowerCase()} `, 12)).body.discount, 6);
  assert.strictEqual((await tryCode(lina, lina.code, 500)).body.discount, 250);
  const r = await tryCode(lina, omar.code); assert.strictEqual(r.status, 400); assert.strictEqual(r.body.error, 'This code is not valid');
});

test('pasted once in the account: kept there for checkout, checked for the owner, and gone when removed', async () => {
  assert.ok(lina.html.includes(`https://kinan.example/code/${lina.code}`)); assert.match(lina.html, />Copy the code</); assert.match(lina.html, /href="https:\/\/kinan\.example\/shop"[^>]*>Start shopping</); assert.ok(require('../src/services/system/appLinks').LINK_PATHS.includes('/shop'));
  const U = '/api/buyer/my-code'; assert.strictEqual((await api('GET', U)).status, 401);
  assert.strictEqual((await api('PUT', U, { code: omar.code }, lina.token)).status, 400); assert.strictEqual((await api('GET', U, null, lina.token)).body.code, null);
  assert.deepStrictEqual((await api('PUT', U, { code: ` ${lina.code.toLowerCase()}` }, lina.token)).body, { code: lina.code, label: '50% off' });
  assert.deepStrictEqual((await api('GET', U, null, lina.token)).body, { code: lina.code, label: '50% off' });
  assert.strictEqual((await api('DELETE', U, null, lina.token)).body.code, null); assert.strictEqual((await api('GET', U, null, lina.token)).body.code, null);
  await api('PUT', U, { code: lina.code }, lina.token);
});

test('one order only: not on a second unpaid order, free again when it is cancelled, used once paid; the seller is paid in full', async () => {
  const a = await order(lina, lina.code); assert.ok(a.status < 300, JSON.stringify(a.body)); assert.strictEqual(a.body.discount, 25);
  const b = await order(lina, lina.code); assert.strictEqual(b.status, 409); assert.match(b.body.error, /waiting for payment/);
  assert.deepStrictEqual((await api('GET', '/api/buyer/my-code', null, lina.token)).body, { code: lina.code, waiting: true });
  assert.ok((await api('POST', `/api/buyer/orders/${a.body.id}/cancel`, {}, lina.token)).status < 300);
  const c = await order(lina, lina.code); assert.strictEqual(c.body.total, 50 + c.body.shipping_fee - 25);
  await api('POST', `/api/buyer/orders/${c.body.id}/demo-pay`, null, lina.token);
  assert.strictEqual(db.ledger.find((l) => l.order_id === c.body.id).gross, 50);
  assert.strictEqual((await order(lina, lina.code)).status, 400); assert.strictEqual((await api('GET', '/api/buyer/my-code', null, lina.token)).body.code, null, 'a used code leaves the account');
});

test('the order link of the emails opens by order number, for its buyer only', async () => {
  const o = db.orders.find((x) => x.buyer_id === lina.id); const number = o.id.slice(-8).toUpperCase();
  const r = await realFetch(`${base}/orders/${number}`, { redirect: 'manual' }); assert.deepStrictEqual([r.status, r.headers.get('location')], [302, `/#/orders/${number}`]);
  const mine = await api('GET', `/api/buyer/orders/${number}`, null, lina.token); assert.deepStrictEqual([mine.status, mine.body.id], [200, o.id]);
  assert.strictEqual((await api('GET', `/api/buyer/orders/${number}`, null, omar.token)).status, 404); assert.strictEqual((await api('GET', `/api/buyer/orders/${number}`)).status, 401);
});

test('one code per mailbox: other spellings and a deleted then reopened account get the general code only', async () => {
  assert.ok((await join('sara.k@gmail.com')).code);
  const again = await join('sarak+2@gmail.com'); assert.strictEqual(again.code, undefined);
  assert.strictEqual((await api('POST', '/api/buyer/account/delete', { password: 'buyerpass1', confirm: 'DELETE' }, omar.token)).status, 200);
  mails.length = 0; assert.strictEqual((await join('omar@x.com')).code, undefined);
});

test('Arabic sign-up: the code and how to use it in Arabic only', async () => {
  const u = await join('noor@x.com', 'ar'); assert.ok(u.code); assert.match(u.html, /كود خصم 50% الخاص بك/); assert.match(u.html, /خصم 50% على منتجات طلبك الأول\./); assert.doesNotMatch(u.html, /بحد أقصى/); assert.doesNotMatch(u.html, /Your 50% code/);
});

test('admin: only staff see or change it; off or at the limit no code is sent, and codes already sent keep their terms', async () => {
  const U = '/api/admin/welcome-code';
  assert.strictEqual((await api('GET', U, null, lina.token)).status, 403); assert.strictEqual((await api('PUT', U, { limit: 9999 }, lina.token)).status, 403);
  const s = (await api('GET', U, null, boss)).body;
  assert.deepStrictEqual([s.enabled, s.percent, s.max_discount, s.limit, s.given, s.used, s.cost], [true, 50, null, 100, 4, 1, 25]);
  for (const bad of [{ limit: -1 }, { max_discount: 0 }, { enabled: 'yes' }]) assert.strictEqual((await api('PUT', U, bad, boss)).status, 400);
  assert.ok((await api('GET', '/api/admin/coupons', null, boss)).body.every((c) => !/^KINAN50/.test(c.code)), 'personal codes stay out of the list');
  await api('PUT', U, { limit: 5 }, boss);
  const last = await join('last@x.com'); assert.ok(last.code); assert.strictEqual((await join('over@x.com')).code, undefined);
  await api('PUT', U, { limit: 50, max_discount: 20 }, boss);
  const capped = await join('capped@x.com'); assert.match(capped.html, /up to \$20\.00/); assert.strictEqual((await tryCode(capped, capped.code, 100)).body.discount, 20);
  assert.strictEqual((await api('PUT', U, { enabled: false, max_discount: null }, boss)).body.max_discount, null); assert.strictEqual((await join('off@x.com')).code, undefined);
  assert.strictEqual((await tryCode(last, last.code, 100)).body.discount, 50);
});

test('the email link and the state of a code, before signing in', async () => {
  const r = await realFetch(`${base}/code/${omar.code}`, { redirect: 'manual' }); assert.strictEqual(r.status, 302); assert.strictEqual(r.headers.get('location'), `/shop#/code/${omar.code}`);
  assert.strictEqual((await realFetch(`${base}/code/${encodeURIComponent('a"b//evil.example')}`, { redirect: 'manual' })).headers.get('location'), null);
  const state = async (c) => (await api('GET', `/api/code-status?code=${encodeURIComponent(c)}`)).body;
  const fresh = db.coupons.find((c) => c.welcome && !c.uses);
  assert.deepStrictEqual(await state(fresh.code.toLowerCase()), { available: true, label: '50% off', personal: true }, 'nothing about the owner');
  for (const c of [lina.code, 'KINAN50AAAAAA', '']) assert.deepStrictEqual(await state(c), { available: false }, 'used, unknown or empty');
});

test('copying works in browsers opened from a mail app: by selection first, the clipboard permission only after it', () => {
  const read = (p) => fs.readFileSync(path.join(__dirname, '..', 'public/assets', p), 'utf8');
  const fn = read('core.js').match(/async function copyText\(text\) \{[\s\S]*?\n\}/)[0];
  assert.ok(fn.indexOf("execCommand('copy')") > 0 && fn.indexOf("execCommand('copy')") < fn.indexOf('navigator.clipboard'));
  assert.ok(!fn.slice(0, fn.indexOf("execCommand('copy')")).includes('await'), 'still inside the tap');
  assert.doesNotMatch(read('route-account.js'), /await navigator\.clipboard/, 'every copy button of the account uses it');
});
