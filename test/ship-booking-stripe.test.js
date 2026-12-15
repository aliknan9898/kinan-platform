// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Kinan Ship bookings paid with Stripe Checkout: session, signed webhook, return check, amount mismatch, refund, and the
   rule that example prices can never be paid with live keys. Stripe's API is stubbed; keys and ids are fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-stripe-'));
for (const k of ['EASYPOST_API_KEY', 'DHL_API_KEY', 'ARAMEX_USERNAME', 'EU_IOSS_NUMBER', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];
Object.assign(process.env, { KINAN_SHIP_MODE: 'demo', PUBLIC_BASE_URL: 'https://kinan.example', STRIPE_SECRET_KEY: 'sk_test_fake', STRIPE_WEBHOOK_SECRET: 'whsec_fake' });

const db = require('../src/db');
const { config } = require('../src/config');
const ship = require('../src/ship/quotes');
const B = require('../src/ship/bookings');
const webhooks = require('../src/webhooks');

const realFetch = global.fetch;
const stripeCalls = [];
let intent = null; // what Stripe "has" for the session
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  assert.equal(u.hostname, 'api.stripe.com', `unexpected call to ${u.hostname}`);
  const body = opts.body ? Object.fromEntries(new URLSearchParams(String(opts.body))) : {};
  stripeCalls.push({ path: u.pathname, method: opts.method, body, key: opts.headers['Idempotency-Key'] });
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (u.pathname === '/v1/checkout/sessions' && opts.method === 'POST') return ok({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
  if (u.pathname === '/v1/checkout/sessions/cs_test_1') return ok({ id: 'cs_test_1', payment_status: intent ? 'paid' : 'unpaid', payment_intent: intent && intent.id });
  if (u.pathname.startsWith('/v1/payment_intents/')) return ok(intent);
  if (u.pathname === '/v1/refunds') return ok({ id: 're_1', status: 'succeeded' });
  throw new Error(`unstubbed ${u.pathname}`);
};
test.after(() => { global.fetch = realFetch; });

const SHIPMENT = { from: { country: 'GB', city: 'London' }, to: { country: 'MT', city: 'Valletta' }, parcels: [{ weight_kg: 3, length_cm: 30, width_cm: 20, height_cm: 15 }], goods: { value: 80, description: 'Cotton T-shirts' } };
const PEOPLE = { sender: { name: 'Test Sender', phone: '+44 7700 900000', email: 'sender@example.com', line1: '1 Test Street' }, receiver: { name: 'Test Receiver', phone: '+356 2100 0000', line1: '2 Test Road' }, accept_terms: true, no_prohibited: true };
async function newBooking() {
  const q = await ship.compare(SHIPMENT);
  return B.create({ quote_id: q.quote_id, option_id: q.options[0].id, ...PEOPLE });
}
const pi = (b, extra = {}) => ({ id: `pi_test_${b.ref}`, object: 'payment_intent', status: 'succeeded', amount_received: b.price_minor, currency: 'eur', livemode: false, metadata: { ship_booking_id: db.ship_bookings.find((x) => x.ref === b.ref).id }, ...extra });
function signed(evt) {
  const raw = JSON.stringify(evt); const t = Math.floor(Date.now() / 1000);
  return { raw, headers: { 'stripe-signature': `t=${t},v1=${crypto.createHmac('sha256', 'whsec_fake').update(`${t}.${raw}`).digest('hex')}` } };
}
const settle = () => new Promise((r) => setTimeout(r, 50));

test('booking opens a Stripe Checkout page in EUR for the exact quoted price; the webhook marks it paid once', async () => {
  const b = await newBooking();
  assert.equal(b.pay_url, 'https://checkout.stripe.com/c/pay/cs_test_1'); assert.equal(b.demo_payment, false);
  const cs = stripeCalls.find((c) => c.path === '/v1/checkout/sessions');
  assert.equal(cs.body['line_items[0][price_data][currency]'], 'eur');
  assert.equal(Number(cs.body['line_items[0][price_data][unit_amount]']), b.price_minor);
  assert.equal(cs.body['payment_intent_data[metadata][ship_booking_id]'], db.ship_bookings.find((x) => x.ref === b.ref).id);
  assert.equal(cs.body['payment_intent_data[metadata][order_id]'], undefined, 'never routed to shop orders');
  assert.match(cs.body.success_url, new RegExp(`^https://kinan\\.example/ship\\?booking=${b.ref}#t=`));
  assert.ok(cs.key.startsWith('ks_'), 'idempotent session creation');

  const evt = { id: 'evt_ship_1', type: 'payment_intent.succeeded', data: { object: pi(b) } };
  const bad = await webhooks.stripeHook(JSON.stringify(evt), { 'stripe-signature': 't=1,v1=00' });
  assert.equal(bad.status, 400, 'unsigned events are refused');
  const { raw, headers } = signed(evt);
  assert.equal((await webhooks.stripeHook(raw, headers)).status, 200);
  await settle();
  const after = db.ship_bookings.find((x) => x.ref === b.ref);
  assert.equal(after.status, 'paid'); assert.equal(after.payment.intent_id, pi(b).id); assert.equal(after.payment.mode, 'test');
  assert.equal((await webhooks.stripeHook(raw, headers)).body, 'dup');
  assert.equal((await B.paid(pi(b))).status, 'paid', 'the same payment again changes nothing');
  assert.equal(stripeCalls.filter((c) => c.path === '/v1/refunds').length, 0);
});

test('coming back from Stripe confirms the payment without waiting for the webhook', async () => {
  intent = null;
  const b = await newBooking();
  const id = db.ship_bookings.find((x) => x.ref === b.ref).id;
  assert.equal((await B.view(b.ref, b.token)).status, 'pending_payment');
  intent = pi(b);
  db.ship_bookings.update(id, (x) => ({ ...x, payment: { ...x.payment, checked_at: 0 } }));
  assert.equal((await B.view(b.ref, b.token)).status, 'paid');
  intent = null;
});

test('a wrong amount, or money for a cancelled booking, is refunded automatically', async () => {
  const b = await newBooking();
  const before = stripeCalls.filter((c) => c.path === '/v1/refunds').length;
  const out = await B.paid(pi(b, { amount_received: b.price_minor - 1 }));
  assert.equal(out.status, 'pending_payment');
  assert.equal(stripeCalls.filter((c) => c.path === '/v1/refunds').length, before + 1);
  const id = db.ship_bookings.find((x) => x.ref === b.ref).id;
  await B.cancel(id, { email: 'boss@x.com' });
  await B.paid(pi(b, { id: 'pi_test_late' }));
  const refunds = stripeCalls.filter((c) => c.path === '/v1/refunds');
  assert.equal(refunds.length, before + 2); assert.equal(refunds.at(-1).body.payment_intent, 'pi_test_late');
  assert.equal(db.ship_bookings.get(id).status, 'cancelled');
});

test('cancelling a paid booking refunds its payment once, with an idempotency key', async () => {
  const b = await newBooking();
  await B.paid(pi(b));
  const id = db.ship_bookings.find((x) => x.ref === b.ref).id;
  const out = await B.cancel(id, { email: 'boss@x.com' }, 'customer asked');
  assert.equal(out.status, 'refunded');
  const r = stripeCalls.filter((c) => c.path === '/v1/refunds').at(-1);
  assert.equal(r.body.payment_intent, pi(b).id); assert.equal(r.key, `rf_pi_${pi(b).id}`);
  await assert.rejects(B.cancel(id, { email: 'boss@x.com' }), { status: 409 });
});

test('example prices can never be paid with live Stripe keys', async () => {
  const prev = config.stripeSecretKey; config.stripeSecretKey = 'sk_live_fake';
  try { await assert.rejects(newBooking(), { status: 409 }); } finally { config.stripeSecretKey = prev; }
});
