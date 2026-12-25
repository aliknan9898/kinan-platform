// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Wallet money is spent once: a balance put on an unpaid order is reserved, and paying an order fully from the wallet
   also takes the part already put on it. Fake Stripe. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wallet-reserve-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PUBLISHABLE_KEY: 'pk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_t', AI_AUTO_REVIEW: 'off', CAMPAIGNS_JSON: '[]', XMAS_AUTO: '0' });
delete process.env.CJ_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.GEMINI_API_KEY;
const intents = {}; let n = 0;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname !== 'api.stripe.com') return realFetch(url, opts);
  const method = opts.method || 'GET'; const b = new URLSearchParams(opts.body || '');
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (u.pathname === '/v1/payment_intents' && method === 'POST') {
    const id = `pi_${++n}`;
    intents[id] = { id, amount: Number(b.get('amount')), currency: b.get('currency'), status: 'requires_payment_method', client_secret: `${id}_secret`, metadata: { order_id: b.get('metadata[order_id]') }, livemode: false };
    return ok(intents[id]);
  }
  let m = u.pathname.match(/^\/v1\/payment_intents\/(pi_\d+)$/);
  if (m && method === 'GET') return ok(intents[m[1]]);
  m = u.pathname.match(/^\/v1\/payment_intents\/(pi_\d+)\/cancel$/);
  if (m) { intents[m[1]].status = 'canceled'; return ok(intents[m[1]]); }
  if (u.pathname === '/v1/refunds') return ok({ id: 're_1' });
  if (u.pathname.startsWith('/v1/customers')) return ok({ data: [] });
  throw new Error(`unexpected ${method} ${u.pathname}`);
};
const succeed = (id) => Object.assign(intents[id], { status: 'succeeded', amount_received: intents[id].amount });

const auth = require('../src/auth');
const db = require('../src/db');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
async function api(method, p, body, token, headers = {}) {
  const res = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: res.status, body: j };
}
const login = async (e, p) => (await api('POST', '/api/auth/login', { email: e, password: p })).body.token;
function hook(pi) {
  const body = JSON.stringify({ id: `evt_${pi.id}_${Math.random()}`, type: 'payment_intent.succeeded', data: { object: pi } });
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', 'whsec_t').update(`${t}.${body}`).digest('hex');
  return api('POST', '/webhooks/stripe', body, null, { 'Stripe-Signature': `t=${t},v1=${sig}` });
}
const wait = (ms = 50) => new Promise((r) => setTimeout(r, ms));
const shop = require('../src/services/storefront/shop');
const addr = { name: 'C', phone: '+966', country_code: 'SA', city: 'Riyadh', line1: 'St 1' };

test('wallet: one balance cannot pay two orders; full wallet payment takes the reserved part too', async () => {
  const boss = await login('boss@x.com', 'adminpass1');
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 'sel@x.com', password: 'sellerpass', shop_name: 'Atlas' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const sel = await login('sel@x.com', 'sellerpass');
  const P = (await api('POST', '/api/seller/products/manual', { title: 'Table Lamp', category: 'home', weight_kg: 1, images: ['data:image/jpeg;base64,/9j/4AAQSkZJRg=='], variants: [{ name: 'One', price: 20, stock: 50 }] }, sel)).body;
  await api('POST', `/api/admin/listings/${P.id}/approve`, null, boss);
  await api('POST', '/api/auth/register', { role: 'buyer', email: 'c@x.com', password: 'buyerpass1', name: 'C' });
  const c = await login('c@x.com', 'buyerpass1');
  const me = db.users.find((u) => u.email === 'c@x.com');
  shop.walletEntry(me.id, 25, 'credit');
  const order = async () => (await api('POST', '/api/buyer/checkout', { items: [{ listing_id: P.id, mp_sku_id: P.skus[0].mp_sku_id, qty: 2 }], shipping_address: addr }, c)).body;

  // 1. the same 25 cannot be put on two orders
  const o1 = await order(); const o2 = await order();
  assert.ok(o1.total > 25);
  assert.strictEqual((await api('POST', `/api/buyer/orders/${o1.id}/apply-wallet`, null, c)).body.wallet_applied, 25);
  const w = (await api('GET', '/api/buyer/wallet', null, c)).body;
  assert.strictEqual(w.balance, 0, 'reserved money is not spendable');
  assert.strictEqual(w.ledger, 25); assert.strictEqual(w.reserved, 25);
  assert.strictEqual((await api('POST', `/api/buyer/orders/${o2.id}/apply-wallet`, null, c)).status, 409, 'nothing left for a second order');
  const cp = (await api('POST', `/api/buyer/orders/${o1.id}/card-payment`, null, c)).body;
  await hook(succeed(cp.client_secret.replace('_secret', ''))); await wait();
  assert.notStrictEqual(db.orders.get(o1.id).status, 'pending_payment');
  assert.strictEqual(shop.walletOf(me.id).ledger, 0, 'never below zero');

  // 2. removing the wallet from an unpaid order releases the reservation
  shop.walletEntry(me.id, 10, 'credit');
  await api('POST', `/api/buyer/orders/${o2.id}/apply-wallet`, null, c);
  assert.strictEqual(shop.walletOf(me.id).balance, 0);
  await api('POST', `/api/buyer/orders/${o2.id}/remove-wallet`, null, c);
  assert.strictEqual(shop.walletOf(me.id).balance, 10);

  // 3. wallet part on the order, then the whole rest from the wallet: both parts are taken, once
  const o3 = await order(); const full = o3.total;
  await api('POST', `/api/buyer/orders/${o3.id}/apply-wallet`, null, c); // 10 reserved, rest by card…
  shop.walletEntry(me.id, 100, 'top-up'); // …then the buyer gets more credit and pays the rest from the wallet
  const before = shop.walletOf(me.id).ledger;
  const paid = await api('POST', `/api/buyer/orders/${o3.id}/pay-wallet`, null, c);
  assert.strictEqual(paid.status, 200, JSON.stringify(paid.body));
  assert.strictEqual(Math.round((before - shop.walletOf(me.id).ledger) * 100) / 100, full, 'the whole order was paid');
  assert.strictEqual((await api('POST', `/api/buyer/orders/${o3.id}/pay-wallet`, null, c)).status, 409, 'only once');
  // cancelling gives everything back
  const mid = shop.walletOf(me.id).ledger;
  await require('../src/services/orders/orders').cancelOrder(o3.id, 'admin');
  assert.strictEqual(Math.round((shop.walletOf(me.id).ledger - mid) * 100) / 100, full);
});
