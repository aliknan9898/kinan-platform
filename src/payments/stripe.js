// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Stripe over plain REST (no SDK). Buyer pays the platform; the native app confirms
 * the PaymentIntent with the Stripe mobile SDK using `client_secret`.
 * Seller payouts: Stripe Connect transfers (see docs/ARCHITECTURE.md) — ledger kept in db.ledger.
 */
const crypto = require('crypto');
const db = require('../db');
const { config } = require('../config');

const ZERO_DECIMAL = new Set(['jpy', 'krw', 'vnd', 'clp', 'pyg', 'ugx', 'xaf', 'xof']);
const toMinor = (amount, cur) => Math.round(Number(amount) * (ZERO_DECIMAL.has(cur) ? 1 : 100));

const demoMode = () => !config.stripeSecretKey;

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out); else out.append(key, String(v));
  }
  return out;
}

async function stripe(path, params, idempotencyKey, method = 'POST') {
  const res = await fetch(`${config.stripeApiUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.stripeSecretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {})
    },
    body: method === 'POST' ? form(params || {}) : undefined,
    signal: AbortSignal.timeout(20000)
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw stripeError(res.status, j.error);
  return j;
}

/**
 * A Stripe error as the customer may see it. Card problems (declined, wrong CVC…) keep Stripe's own text, written for
 * the cardholder; anything else (keys, setup, Stripe down) is logged and shown as a plain "try again later", so
 * account details never reach the page. `stripe_message` keeps Stripe's text for code that checks it.
 */
function stripeError(httpStatus, err = {}) {
  const card = err.type === 'card_error';
  if (!card) console.warn(`[stripe] ${httpStatus} ${err.type || ''} ${err.code || ''}: ${err.message || 'no message'}`);
  const message = card && err.message ? err.message : 'Card payments are not available right now. Please try again in a few minutes.';
  return Object.assign(new Error(message), { status: card ? 402 : 502, httpStatus, code: err.code, type: err.type, param: err.param, stripe_message: err.message || '' });
}

/** What the customer pays: the order total in their currency (EUR / GBP) when it has one, else the sale currency. */
function chargeOf(o) { return o.charge && o.charge.currency ? { amount: o.charge.total, currency: o.charge.currency, rate: o.charge.rate } : { amount: o.total, currency: o.currency, rate: 1 }; }

async function createPaymentIntent(order, attempt = 0, customer = null) {
  if (demoMode()) return { provider: 'demo', intent_id: `demo_${order.id}`, client_secret: null, status: 'requires_payment_method' };
  const pi = await stripe('/payment_intents', {
    amount: toMinor(chargeOf(order).amount, chargeOf(order).currency),
    currency: chargeOf(order).currency,
    automatic_payment_methods: { enabled: true },
    ...(customer ? { customer } : {}),
    metadata: { order_id: order.id, buyer_id: order.buyer_id }
  }, `pi_${order.id}${attempt ? `_${attempt}` : ''}${customer ? '_c' : ''}`);
  return { provider: 'stripe', intent_id: pi.id, client_secret: pi.client_secret, status: pi.status, amount: pi.amount, mode: pi.livemode ? 'live' : 'test' };
}

/** Read a PaymentIntent from Stripe (used to confirm a payment right after the buyer pays, without waiting for the webhook). */
async function retrieveIntent(id) {
  if (demoMode() || !/^pi_[\w]+$/.test(String(id))) return null;
  return stripe(`/payment_intents/${id}`, null, null, 'GET');
}

/**
 * Read-only: the BalanceTransaction of a PaymentIntent's charge (Stripe's actual fee, net and FX rate).
 * Errors carry the HTTP status (e.g. 403 when a restricted key lacks balance-read permission).
 */
async function retrieveBalanceTransaction(intentId) {
  if (demoMode() || !/^pi_[\w]+$/.test(String(intentId))) return null;
  const res = await fetch(`${config.stripeApiUrl}/payment_intents/${intentId}?expand[]=latest_charge.balance_transaction`, {
    headers: { Authorization: `Bearer ${config.stripeSecretKey}` }, signal: AbortSignal.timeout(20000)
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(j.error?.message || `Stripe error ${res.status}`), { httpStatus: res.status, code: j.error?.code, type: j.error?.type });
  const bt = j.latest_charge?.balance_transaction;
  return bt && typeof bt === 'object' ? bt : null; // null: not settled yet (balance transaction still pending creation)
}

/** Cancel an unpaid PaymentIntent (e.g. the order was paid from the wallet instead). Best effort. */
async function cancelIntent(id) {
  if (demoMode() || !/^pi_[\w]+$/.test(String(id))) return null;
  try { return await stripe(`/payment_intents/${id}/cancel`, {}, `cancel_${id}`); } catch { return null; }
}

/** Stripe answered and refused: nothing was done. Timeouts, 5xx and key conflicts are not refusals: the first request may have gone through. */
const refused = (httpStatus, type) => httpStatus >= 400 && httpStatus < 500 && httpStatus !== 409 && type !== 'idempotency_error';

/**
 * One refund request. Stripe replays the stored answer of an idempotency key, failures included, for at least 24 hours,
 * so after a refusal (e.g. not enough balance) the next try uses a new key. A timeout or 5xx keeps the key: the money
 * may already have moved. The refusals are counted in the settings document `docId`.
 */
const refundTries = (docId) => db.settings.get(docId)?.tries || 0;
async function sendRefund(params, baseKey, docId, label) {
  const tries = refundTries(docId);
  try {
    return await stripe('/refunds', params, `${baseKey}${tries ? `_r${tries}` : ''}`);
  } catch (e) {
    if (e.code !== 'charge_already_refunded' && refused(e.httpStatus, e.type)) {
      const doc = { tries: tries + 1, at: Date.now(), error: String(e.stripe_message || e.message).slice(0, 300) };
      if (tries) db.settings.update(docId, doc); else db.settings.insert({ id: docId, ...doc });
      if (!tries) { try { require('../push').telegram(`⚠️ Stripe refused to refund ${label}: ${doc.error}. The customer has not been refunded — check the Stripe balance.`); } catch { /* optional */ } }
    }
    throw e;
  }
}

/**
 * Refund a whole PaymentIntent (money taken for an order that cannot use it). Throws when Stripe did not refund it.
 * A whole refund cannot be paid twice: Stripe answers charge_already_refunded.
 */
async function refundIntent(id, reason = 'requested_by_customer') {
  if (demoMode()) return { demo: true };
  const docId = `refund_retry_${id}`;
  const done = (out) => { if (refundTries(docId)) db.settings.remove(docId); return out; };
  try { return done(await sendRefund({ payment_intent: id, reason }, `rf_pi_${id}`, docId, id)); } catch (e) {
    if (e.code === 'charge_already_refunded') return done({ already_refunded: true });
    throw e;
  }
}

/** Refund an order's card payment: all of it, or `amount`. key: one refund per return, even of equal amounts. */
async function refund(order, amount, key = '') {
  if (demoMode() || order.payment?.provider !== 'stripe') return { demo: true };
  const c = chargeOf(order); // amounts are in the sale currency; the card was charged in the customer's currency
  const baseKey = `rf_${order.id}_${key || amount || 'full'}`;
  // The refusal count is kept after a success: a repeat of the same refund then replays that success instead of paying again
  try {
    return await sendRefund({ payment_intent: order.payment.intent_id, amount: amount ? toMinor(Math.min(c.amount, Math.round(amount * c.rate * 100) / 100), c.currency) : undefined },
      baseKey, `refund_retry_${baseKey}`, `order ${order.id.slice(-8).toUpperCase()}`);
  } catch (e) {
    if (!amount && e.code === 'charge_already_refunded') return { already_refunded: true }; // the whole payment is back with the customer
    throw e;
  }
}

// ---------- automatic setup: webhook endpoint + Apple Pay / Google Pay domain ----------
const SETUP_ID = 'stripe_setup';
/** Events Kinan acts on: a payment went through, a chargeback was opened / decided, a charge was refunded. */
const EVENTS = ['payment_intent.succeeded', 'charge.dispute.created', 'charge.dispute.closed', 'charge.refunded'];
const keyMode = () => (config.stripeSecretKey.startsWith('sk_live') || config.stripeSecretKey.startsWith('rk_live') ? 'live' : 'test');
const keyFingerprint = () => crypto.createHash('sha256').update(config.stripeSecretKey).digest('hex').slice(0, 16);
const hookUrl = () => `${config.publicBaseUrl}/webhooks/stripe`;

/** Webhook signing secrets to accept: the one set by hand (STRIPE_WEBHOOK_SECRET) and the one created automatically. */
function webhookSecrets() {
  const s = db.settings.get(SETUP_ID);
  return [config.stripeWebhookSecret, s && s.key === keyFingerprint() && s.url === hookUrl() ? s.webhook_secret : ''].filter(Boolean);
}

/**
 * With only the API keys set, make sure this site's webhook endpoint exists and listens to [EVENTS], and register the
 * domain for Apple Pay / Google Pay. Runs at start-up; does nothing once done.
 *
 * It never deletes an endpoint: deleting one to get a fresh signing secret would break every other server still using
 * the old secret. An existing endpoint only gets its event list updated (its secret stays the same). When this server
 * does not know the secret of an existing endpoint, it says so in the log: set STRIPE_WEBHOOK_SECRET to that endpoint's
 * signing secret (Stripe Dashboard → Developers → Webhooks). Meanwhile payments are still confirmed when the buyer
 * returns from paying, and by the hourly check.
 */
async function setup() {
  if (demoMode() || !/^https:\/\//.test(config.publicBaseUrl)) return { skipped: true };
  const saved = db.settings.get(SETUP_ID);
  const fp = keyFingerprint();
  const same = Boolean(saved && saved.key === fp && saved.url === hookUrl());
  const events = EVENTS.join(',');
  if (same && (saved.webhook_secret || config.stripeWebhookSecret) && saved.domain_done && saved.events === events) return { ok: true, mode: saved.mode };
  const doc = { key: fp, mode: keyMode(), url: hookUrl(), webhook_secret: same ? saved.webhook_secret || '' : '', webhook_id: same ? saved.webhook_id : undefined, domain_done: Boolean(same && saved.domain_done), events: same ? saved.events : undefined };
  const list = await stripe('/webhook_endpoints?limit=100', null, null, 'GET');
  const found = (list.data || []).find((w) => w.url === doc.url);
  if (found) {
    doc.webhook_id = found.id;
    const has = found.enabled_events || [];
    if (!has.includes('*') && EVENTS.some((e) => !has.includes(e))) {
      await stripe(`/webhook_endpoints/${found.id}`, { enabled_events: [...new Set([...has, ...EVENTS])] });
      console.log(`[stripe] webhook endpoint ${found.id} now also receives: ${EVENTS.filter((e) => !has.includes(e)).join(', ')}`);
    }
    doc.events = events;
    if (!doc.webhook_secret && !config.stripeWebhookSecret) {
      console.warn(`[stripe] webhook endpoint ${found.id} exists but this server does not know its signing secret: set STRIPE_WEBHOOK_SECRET (Stripe Dashboard → Developers → Webhooks → ${doc.url} → Signing secret). It is not replaced automatically.`);
    }
  } else {
    const w = await stripe('/webhook_endpoints', { url: doc.url, enabled_events: EVENTS, description: 'Kinan — payments, refunds and chargebacks' });
    doc.webhook_secret = w.secret; doc.webhook_id = w.id; doc.events = events;
    console.log(`[stripe] webhook endpoint created (${doc.mode}) → ${doc.url}`);
  }
  if (!doc.domain_done) {
    try {
      await stripe('/payment_method_domains', { domain_name: new URL(config.publicBaseUrl).hostname, enabled: true });
      console.log('[stripe] domain registered for Apple Pay / Google Pay');
    } catch (e) { if (!/already/i.test(e.stripe_message || e.message)) console.warn('[stripe] domain registration:', e.stripe_message || e.message); }
    doc.domain_done = true;
  }
  if (saved) db.settings.update(SETUP_ID, doc); else db.settings.insert({ id: SETUP_ID, ...doc });
  return { ok: true, mode: doc.mode, ...(doc.webhook_secret || config.stripeWebhookSecret ? {} : { webhook_secret_missing: true }) };
}

/** The Stripe account's own currency (its balance and payouts), read once. Null when it cannot be read. */
let accountCurrencyCache = null;
async function accountCurrency() {
  if (demoMode()) return null;
  if (accountCurrencyCache) return accountCurrencyCache;
  try {
    const a = await stripe('/account', null, null, 'GET');
    if (/^[a-z]{3}$/.test(a.default_currency || '')) accountCurrencyCache = a.default_currency;
  } catch (e) { console.warn('[stripe] could not read the account currency:', e.stripe_message || e.message); }
  return accountCurrencyCache;
}

function status() {
  if (demoMode()) return { mode: 'demo' };
  return { mode: keyMode(), webhook: webhookSecrets().length > 0, publishable_key: Boolean(config.stripePublishableKey) };
}

/** Verify `Stripe-Signature` (t=…,v1=…) over the RAW body, 5-minute tolerance. */
function verifyWebhook(rawBody, header, secret, now = Date.now()) {
  const secrets = secret ? [secret] : webhookSecrets();
  if (!header || !secrets.length) return false;
  return secrets.some((sec) => verifyWith(rawBody, header, sec, now));
}

function verifyWith(rawBody, header, secret, now) {
  const parts = Object.fromEntries(String(header).split(',').map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v.trim()]));
  const sigs = String(header).split(',').filter((p) => p.trim().startsWith('v1=')).map((p) => p.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > 300) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`, 'utf8').digest('hex');
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}

/** Money that was not really received: the old test button, or a card paid with Stripe test keys. */
const isTestPayment = (o) => o?.payment?.provider === 'demo' || (o?.payment?.provider === 'stripe' && o.payment.mode === 'test');

// ---------- Saved cards ----------
// Card numbers never touch Kinan: the buyer types them into Stripe's own secure field, and Stripe keeps the card
// on a Stripe customer. Kinan stores only the customer id and shows the brand, last 4 digits and expiry.
const bad = (status, message) => Object.assign(new Error(message), { status });

/** Stripe says the customer is gone: deleted, or it lives in another Stripe account / test-vs-live mode. */
const missingCustomer = (e) => e && (e.code === 'resource_missing' || /no such customer/i.test(e.stripe_message || e.message || ''));

/**
 * The buyer's Stripe customer (created the first time). A saved id is tied to the Stripe key that made it:
 * after a switch from test to live keys (or to another Stripe account) the old id does not exist there, so it is
 * checked once against the current key and replaced if Stripe no longer knows it.
 */
async function customerFor(user, create = true) {
  const u = db.users.get(user.id) || user;
  if (demoMode()) return u.stripe_customer_id || null;
  const fp = keyFingerprint();
  if (u.stripe_customer_id && u.stripe_customer_key === fp) return u.stripe_customer_id;
  let replacing = false;
  if (u.stripe_customer_id) {
    try {
      const c = await stripe(`/customers/${u.stripe_customer_id}`, null, null, 'GET');
      if (!c.deleted) { db.users.update(u.id, { stripe_customer_key: fp }); return c.id; }
      replacing = true;
    } catch (e) {
      if (!missingCustomer(e)) throw e;
      replacing = true;
    }
    console.warn(`[stripe] customer ${u.stripe_customer_id} of user ${u.id} not found with the current key — replacing it`);
    db.users.update(u.id, { stripe_customer_id: null, stripe_customer_key: null });
  }
  if (!create) return null;
  const c = await stripe('/customers', { email: u.email || undefined, name: u.name || undefined, metadata: { user_id: u.id } }, `cus_${u.id}_${fp}${replacing ? `_${Date.now()}` : ''}`);
  db.users.update(u.id, { stripe_customer_id: c.id, stripe_customer_key: fp });
  return c.id;
}

/** Forget a customer id Stripe rejected, so the next call makes a fresh one. */
function forgetCustomer(user) {
  db.users.update(user.id, { stripe_customer_id: null, stripe_customer_key: null });
}

/** Start adding a card: Stripe's secure form confirms this SetupIntent in the browser. */
async function cardSetup(user) {
  if (demoMode()) throw bad(409, 'Card payments are not switched on yet');
  const make = async () => stripe('/setup_intents', { customer: await customerFor(user), automatic_payment_methods: { enabled: true, allow_redirects: 'never' }, usage: 'on_session', metadata: { user_id: user.id } });
  let si;
  try { si = await make(); } catch (e) {
    if (!missingCustomer(e)) throw e;
    forgetCustomer(user); si = await make();
  }
  return { client_secret: si.client_secret };
}

const cardView = (pm) => ({ id: pm.id, brand: pm.card?.brand || 'card', last4: pm.card?.last4 || '', exp_month: pm.card?.exp_month || null, exp_year: pm.card?.exp_year || null });

async function listCards(user) {
  if (demoMode()) return [];
  const customer = await customerFor(user, false);
  if (!customer) return [];
  try {
    const j = await stripe(`/customers/${customer}/payment_methods?type=card&limit=10`, null, null, 'GET');
    return (j.data || []).map(cardView);
  } catch (e) {
    if (!missingCustomer(e)) throw e;
    forgetCustomer(user); // a customer Stripe does not know has no saved cards
    return [];
  }
}

async function removeCard(user, id) {
  if (!/^pm_[\w]+$/.test(String(id))) throw bad(400, 'Unknown card');
  const cards = await listCards(user);
  if (!cards.some((c) => c.id === id)) throw bad(404, 'Card not found');
  await stripe(`/payment_methods/${id}/detach`, {});
  return listCards(user);
}

/** Account deletion: delete the buyer's Stripe customer (and with it the saved cards). Best effort, no-op without one. */
async function deleteCustomer(user) {
  const u = db.users.get(user.id) || user;
  if (demoMode() || !u.stripe_customer_id || u.stripe_customer_key !== keyFingerprint()) return null;
  try { return await stripe(`/customers/${u.stripe_customer_id}`, null, null, 'DELETE'); } catch (e) { if (missingCustomer(e)) return null; throw e; }
}

/** Give an existing unpaid PaymentIntent the buyer's customer so a saved card can pay it. */
async function attachCustomer(intentId, customer) {
  if (demoMode() || !customer || !/^pi_[\w]+$/.test(String(intentId))) return null;
  return stripe(`/payment_intents/${intentId}`, { customer });
}

/** A Stripe-hosted payment page (for sellers paying Kinan for an eBay order). The PaymentIntent carries order_id, so the
 *  usual payment webhook marks the order paid. */
async function checkoutUrl({ amount, currency, name, order_id, success_url, cancel_url }) {
  const s = await stripe('/checkout/sessions', {
    mode: 'payment', success_url, cancel_url,
    line_items: [{ quantity: 1, price_data: { currency: String(currency).toLowerCase(), unit_amount: toMinor(amount, currency), product_data: { name } } }],
    payment_intent_data: { metadata: { order_id } }, metadata: { order_id }
  }, `cs_${order_id}_${toMinor(amount, currency)}`);
  return s.url;
}

/**
 * Kinan Ship: a Stripe-hosted payment page for one booking (EUR cents). The PaymentIntent carries ship_booking_id (never
 * order_id), so the payment webhook routes it to src/ship/bookings.js. Returns { id, url }.
 */
async function shipCheckout({ booking, success_url, cancel_url }) {
  const s = await stripe('/checkout/sessions', {
    mode: 'payment', success_url, cancel_url, customer_email: booking.sender.email || undefined,
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: booking.price_minor, product_data: { name: `Kinan Ship ${booking.ref} — ${booking.option.carrier} ${booking.option.service}`.slice(0, 250), description: require('../ship/terms').line(require('../ship/terms').of(booking.option)).slice(0, 500) } } }],
    payment_intent_data: { metadata: { ship_booking_id: booking.id, ship_ref: booking.ref } }, metadata: { ship_booking_id: booking.id }
  }, `ks_${booking.id}_${booking.price_minor}`);
  return { id: s.id, url: s.url };
}

/** A paid service on a stored parcel (services/parcelCare.js). Its payment carries parcel_job_id, never order_id. */
async function careCheckout({ job, name, email, success_url, cancel_url }) {
  const s = await stripe('/checkout/sessions', {
    mode: 'payment', success_url, cancel_url, customer_email: email || undefined,
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: job.price_minor, product_data: { name: name.slice(0, 250) } } }],
    payment_intent_data: { metadata: { parcel_job_id: job.id, parcel_job_ref: job.ref } }, metadata: { parcel_job_id: job.id }
  }, `kc_${job.id}_${job.price_minor}`);
  return { id: s.id, url: s.url };
}

/** Kinan Ship: read a Checkout Session (to confirm a payment when the customer comes back, before the webhook). */
async function retrieveCheckout(id) {
  if (demoMode() || !/^cs_[\w]+$/.test(String(id))) return null;
  return stripe(`/checkout/sessions/${id}`, null, null, 'GET');
}

module.exports = { refused, shipCheckout, careCheckout, retrieveCheckout, keyMode, EVENTS, accountCurrency, stripeError, form, checkoutUrl, customerFor, deleteCustomer, cardSetup, listCards, removeCard, attachCustomer, chargeOf, isTestPayment, createPaymentIntent, retrieveIntent, retrieveBalanceTransaction, cancelIntent, refundIntent, refund, verifyWebhook, demoMode, toMinor, setup, status, webhookSecrets };
