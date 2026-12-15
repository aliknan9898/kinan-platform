// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Stripe automatic setup: webhook endpoint (never deleted) + wallet domain, from the API keys alone; error mapping. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'stripe-'));
Object.assign(process.env, { PUBLIC_BASE_URL: 'https://kinan.example', STRIPE_SECRET_KEY: 'sk_test_abc', STRIPE_PUBLISHABLE_KEY: 'pk_test_abc', STRIPE_WEBHOOK_SECRET: '' });

const calls = [];
let endpoints = [{ id: 'we_old', url: 'https://kinan.example/webhooks/stripe', enabled_events: ['payment_intent.succeeded'] }, { id: 'we_other', url: 'https://other.example/hook', enabled_events: ['*'] }];
const EVENTS = ['payment_intent.succeeded', 'charge.dispute.created', 'charge.dispute.closed', 'charge.refunded'];
const events = (b) => [...b.keys()].filter((k) => k.startsWith('enabled_events')).map((k) => b.get(k));
global.fetch = async (url, opts = {}) => {
  const u = new URL(url); const method = opts.method || 'GET';
  calls.push([method, u.pathname]);
  const ok = (j) => ({ ok: true, status: 200, json: async () => j });
  if (u.pathname === '/v1/webhook_endpoints' && method === 'GET') return ok({ data: endpoints });
  if (u.pathname === '/v1/webhook_endpoints/we_old' && method === 'POST') {
    assert.deepStrictEqual(events(new URLSearchParams(opts.body)), EVENTS);
    return ok({ id: 'we_old' });
  }
  if (u.pathname === '/v1/webhook_endpoints' && method === 'POST') {
    const b = new URLSearchParams(opts.body);
    assert.strictEqual(b.get('url'), 'https://kinan.example/webhooks/stripe');
    assert.deepStrictEqual(events(b), EVENTS);
    return ok({ id: 'we_new', secret: 'whsec_auto' });
  }
  if (u.pathname === '/v1/payment_method_domains') { assert.strictEqual(new URLSearchParams(opts.body).get('domain_name'), 'kinan.example'); return ok({ id: 'pmd_1' }); }
  if (u.pathname === '/v1/account') return ok({ id: 'acct_1', default_currency: 'gbp' });
  throw new Error(`unexpected ${method} ${u.pathname}`);
};

const db = require('../src/db');
const stripe = require('../src/payments/stripe');

test('an existing endpoint is never deleted: it only gets the missing events, and a missing secret is reported', async () => {
  await db.init();
  const r = await stripe.setup();
  assert.deepStrictEqual(r, { ok: true, mode: 'test', webhook_secret_missing: true });
  assert.deepStrictEqual(calls.map((c) => c.join(' ')), ['GET /v1/webhook_endpoints', 'POST /v1/webhook_endpoints/we_old', 'POST /v1/payment_method_domains']);
  assert.ok(!calls.some(([m]) => m === 'DELETE'));
  assert.strictEqual(stripe.status().webhook, false);
});

test('with no endpoint for this site, one is created for every event, and its secret verifies signatures', async () => {
  endpoints = [{ id: 'we_other', url: 'https://other.example/hook', enabled_events: ['*'] }];
  calls.length = 0;
  const r = await stripe.setup();
  assert.deepStrictEqual(r, { ok: true, mode: 'test' });
  assert.deepStrictEqual(calls.map((c) => c.join(' ')), ['GET /v1/webhook_endpoints', 'POST /v1/webhook_endpoints']);

  calls.length = 0;
  await stripe.setup();
  assert.strictEqual(calls.length, 0, 'next start does nothing');

  const body = JSON.stringify({ id: 'evt_1', type: 'payment_intent.succeeded' });
  const t = Math.floor(Date.now() / 1000);
  const sig = crypto.createHmac('sha256', 'whsec_auto').update(`${t}.${body}`).digest('hex');
  assert.ok(stripe.verifyWebhook(body, `t=${t},v1=${sig}`));
  assert.ok(!stripe.verifyWebhook(body, `t=${t},v1=${'0'.repeat(64)}`));
  assert.deepStrictEqual(stripe.status(), { mode: 'test', webhook: true, publishable_key: true });
});

test('the account currency is read once from Stripe', async () => {
  calls.length = 0;
  assert.strictEqual(await stripe.accountCurrency(), 'gbp');
  assert.strictEqual(await stripe.accountCurrency(), 'gbp');
  assert.deepStrictEqual(calls.map((c) => c.join(' ')), ['GET /v1/account']);
});

test('Stripe errors: card problems keep Stripe\'s text, anything else becomes a plain message', () => {
  const card = stripe.stripeError(402, { type: 'card_error', code: 'card_declined', message: 'Your card was declined.' });
  assert.strictEqual(card.status, 402); assert.strictEqual(card.message, 'Your card was declined.');
  const key = stripe.stripeError(401, { type: 'invalid_request_error', message: 'Invalid API Key provided: sk_live_****' });
  assert.strictEqual(key.status, 502); assert.doesNotMatch(key.message, /sk_|API Key/);
  assert.match(key.stripe_message, /Invalid API Key/);
});
