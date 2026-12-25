// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Money safety around Stripe: cancel vs payment races, failed automatic refunds, idempotency keys, closed inquiries. Fake Stripe. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'stripe-safety-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_PUBLISHABLE_KEY: 'pk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_t', AI_AUTO_REVIEW: 'off', CAMPAIGNS_JSON: '[]', XMAS_AUTO: '0' });
delete process.env.CJ_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.GEMINI_API_KEY;
const intents = {}; let n = 0; const idem = {}; const refunds = []; const refundKeys = []; let failRefund = false; let onCancel = null;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname !== 'api.stripe.com') return realFetch(url, opts);
  const method = opts.method || 'GET'; const b = new URLSearchParams(opts.body || '');
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  const err = (st, e) => ({ ok: false, status: st, json: async () => ({ error: e }) });
  const key = opts.headers && opts.headers['Idempotency-Key'];
  if (key && idem[key]) { if (idem[key].body !== String(opts.body)) return err(400, { type: 'idempotency_error', message: 'Keys for idempotent requests can only be used with the same parameters' }); if (u.pathname === '/v1/payment_intents') return ok(idem[key].res); }
  if (u.pathname === '/v1/payment_intents' && method === 'POST') {
    const id = `pi_${++n}`;
    intents[id] = { id, amount: Number(b.get('amount')), currency: b.get('currency'), status: 'requires_payment_method', client_secret: `${id}_secret`, metadata: { order_id: b.get('metadata[order_id]') }, livemode: false };
    if (key) idem[key] = { body: String(opts.body), res: { ...intents[id] } };
    return ok(intents[id]);
  }
  let m = u.pathname.match(/^\/v1\/payment_intents\/(pi_\d+)$/);
  if (m && method === 'GET') return ok(intents[m[1]]);
  m = u.pathname.match(/^\/v1\/payment_intents\/(pi_\d+)\/cancel$/);
  if (m) { if (onCancel) await onCancel(m[1]); if (intents[m[1]].status === 'succeeded') return err(400, { type: 'invalid_request_error', message: 'already succeeded' }); intents[m[1]].status = 'canceled'; return ok(intents[m[1]]); }
  if (u.pathname === '/v1/refunds') { refundKeys.push(key); if (failRefund) return err(400, { type: 'invalid_request_error', code: 'balance_insufficient', message: 'Insufficient funds' }); refunds.push(b.get('payment_intent')); await new Promise((r) => setTimeout(r, 20)); return ok({ id: 're_1' }); }
  if (u.pathname === '/v1/account') return ok({ default_currency: 'gbp' });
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


const orders = require('../src/services/orders/orders');
const webhooks = require('../src/webhooks');
let P, c, me;
const order = async () => (await api('POST', '/api/buyer/checkout', { items: [{ listing_id: P.id, mp_sku_id: P.skus[0].mp_sku_id, qty: 2 }], shipping_address: addr }, c)).body;
const buyer = (o, action) => api('POST', `/api/buyer/orders/${o.id}/${action}`, null, c);
const intentOf = (o) => db.orders.get(o.id).payment.intent_id;
const events = (o) => db.orders.get(o.id).timeline.map((t) => t.event);

test('setup: a product and a customer with 10 in the wallet', async () => {
  const boss = await login('boss@x.com', 'adminpass1');
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 'sel@x.com', password: 'sellerpass', shop_name: 'Atlas' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  const sel = await login('sel@x.com', 'sellerpass');
  P = (await api('POST', '/api/seller/products/manual', { title: 'Table Lamp', category: 'home', weight_kg: 1, images: ['data:image/jpeg;base64,/9j/4AAQSkZJRg=='], variants: [{ name: 'One', price: 20, stock: 50 }] }, sel)).body;
  await api('POST', `/api/admin/listings/${P.id}/approve`, null, boss);
  await api('POST', '/api/auth/register', { role: 'buyer', email: 'c@x.com', password: 'buyerpass1', name: 'C' });
  c = await login('c@x.com', 'buyerpass1'); me = db.users.find((u) => u.email === 'c@x.com');
  shop.walletEntry(me.id, 10, 'credit');
});

test('wallet put on and taken off again: the card form still opens, each time with a payable intent for the right amount', async () => {
  const o = await order();
  for (const action of ['apply-wallet', 'remove-wallet', 'apply-wallet', 'remove-wallet']) {
    await buyer(o, action);
    const r = await buyer(o, 'card-payment');
    assert.equal(r.status, 200, `${action}: ${JSON.stringify(r.body)}`);
    const pi = intents[r.body.client_secret.replace('_secret', '')];
    assert.equal(pi.status, 'requires_payment_method');
    assert.equal(pi.amount, Math.round(db.orders.get(o.id).total * 100));
  }
});

test('two cancels at once: one refund, the wallet part comes back once, stock once', async () => {
  const o = await order(); await buyer(o, 'apply-wallet'); await buyer(o, 'card-payment');
  await hook(succeed(intentOf(o))); await wait(100);
  assert.equal(db.orders.get(o.id).wallet_applied, 10);
  const before = shop.walletOf(me.id).ledger; const stock = db.listings.get(P.id).skus[0].stock; const n0 = refunds.length;
  const r = await Promise.allSettled([orders.cancelOrder(o.id, 'x'), orders.cancelOrder(o.id, 'x')]);
  assert.deepEqual(r.map((x) => x.status), ['fulfilled', 'rejected']); assert.equal(r[1].reason.status, 409);
  assert.equal(shop.walletOf(me.id).ledger - before, 10); assert.equal(refunds.length - n0, 1);
  assert.equal(db.listings.get(P.id).skus[0].stock, stock + 2); assert.equal(db.orders.get(o.id).status, 'refunded');
});

test('a failed refund leaves the cancel undone, and it can be tried again', async () => {
  const o = await order(); await hook(succeed(intentOf(o))); await wait(100);
  failRefund = true;
  await assert.rejects(orders.cancelOrder(o.id, 'x')); failRefund = false;
  assert.notEqual(db.orders.get(o.id).status, 'refunded');
  assert.equal((await orders.cancelOrder(o.id, 'x')).status, 'refunded');
});

test('payment lands while the unpaid order is being cancelled: the customer is refunded, nothing is bought', async () => {
  const o = await order(); const id = intentOf(o);
  onCancel = async () => { onCancel = null; await hook(succeed(id)); await wait(100); };
  await orders.cancelOrder(o.id, me.id); await wait(100);
  assert.equal(db.orders.get(o.id).status, 'cancelled'); assert.ok(refunds.includes(id));
  assert.equal(db.orders.get(o.id).sub_orders.length, 0); assert.equal(db.ledger.all((l) => l.order_id === o.id).length, 0);
});

test('paid but the webhook never came, then cancelled: refunded at once', async () => {
  const o = await order(); const id = intentOf(o); succeed(id);
  await orders.cancelOrder(o.id, me.id);
  assert.ok(refunds.includes(id));
});

test('a failed automatic refund stays open, is retried later with a new key, and is then closed', async () => {
  const o = await order(); const id = intentOf(o); await orders.cancelOrder(o.id, me.id);
  failRefund = true; refundKeys.length = 0;
  await hook(succeed(id)); await wait(100);
  const item = () => db.inbox.find((m) => m.msg?.payment_intent?.id === id);
  assert.equal(item().processed, false); assert.equal(db.orders.get(o.id).refund_due.intent, id);
  await webhooks.processInbox(); assert.equal(refundKeys.length, 1, 'waits before trying again');
  failRefund = false; db.inbox.update(item().id, { retry_at: 0 });
  await webhooks.processInbox();
  assert.equal(item().processed, true); assert.equal(db.orders.get(o.id).refund_due, null);
  assert.deepEqual(refundKeys, [`rf_pi_${id}`, `rf_pi_${id}_r1`]); assert.ok(refunds.includes(id));
  assert.deepEqual(events(o).filter((e) => /refund/.test(e)), ['card_refund_failed', 'card_payment_refunded']);
});

test('the hourly check also pays back a refund still due', async () => {
  const o = await order(); const id = intentOf(o); await orders.cancelOrder(o.id, me.id);
  succeed(id); failRefund = true;
  await assert.rejects(orders.stripePaid(intents[id])); failRefund = false;
  await webhooks.checkUnpaidCards();
  assert.equal(db.orders.get(o.id).refund_due, null); assert.ok(refunds.includes(id));
});

test('gift card paid with a wrong amount: a failed refund keeps the event open', async () => {
  const g = db.giftcards.insert({ buyer_id: me.id, amount: 25, currency: 'USD', value: 25, status: 'pending', to_email: 'f@x.com' });
  const pi = { id: 'pi_990', status: 'succeeded', amount_received: 100, currency: 'usd', metadata: { order_id: g.id } };
  assert.ok(g.id.startsWith('gc_'));
  failRefund = true; await hook(pi); await wait(); failRefund = false;
  assert.equal(db.inbox.find((m) => m.msg?.payment_intent?.id === 'pi_990').processed, false);
  assert.equal(db.giftcards.get(g.id).status, 'pending');
});

test('a bank inquiry closed without a chargeback releases the seller earnings', async () => {
  const S = require('../src/services/money/stripeEvents');
  const o = await order(); await hook(succeed(intentOf(o))); await wait(100);
  const status = () => db.ledger.find((l) => l.order_id === o.id).status;
  const d = { id: 'dp_1', payment_intent: intentOf(o), amount: 1, currency: 'usd' };
  S.disputeCreated({ ...d, status: 'warning_needs_response' }); assert.equal(status(), 'on_hold_dispute');
  S.disputeClosed({ ...d, status: 'warning_closed' }); assert.equal(status(), 'pending_payout');
});
