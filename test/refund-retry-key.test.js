// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
'use strict';
/* Order and return refunds that Stripe refused can be tried again. The fake Stripe replays the stored answer of an idempotency key, as the real one does. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'refund-retry-'));
process.env.STRIPE_SECRET_KEY = 'sk_test_x';
for (const k of ['DATABASE_URL', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];

const stored = new Map(); let keys = []; let moved = []; let mode = 'ok';
const answer = (status, j) => ({ ok: status < 400, status, json: async () => j });
global.fetch = async (url, opts) => {
  assert.equal(new URL(url).pathname, '/v1/refunds');
  const key = opts.headers['Idempotency-Key']; const b = new URLSearchParams(opts.body);
  keys.push(key);
  if (!stored.has(key)) {
    if (mode === 'poor') stored.set(key, [400, { error: { type: 'invalid_request_error', code: 'balance_insufficient', message: 'Insufficient funds' } }]);
    else if (mode === 'already') stored.set(key, [400, { error: { type: 'invalid_request_error', code: 'charge_already_refunded', message: 'Already refunded' } }]);
    else { moved.push(b.get('amount') || 'full'); stored.set(key, [200, { id: `re_${moved.length}` }]); }
  }
  if (mode === 'lost') throw new Error('timeout'); // Stripe did the work, the answer never arrived
  return answer(...stored.get(key));
};
const stripe = require('../src/payments/stripe');
const order = (id) => ({ id, total: 50, currency: 'usd', payment: { provider: 'stripe', intent_id: `pi_${id}` } });
test.beforeEach(() => { keys = []; moved = []; mode = 'ok'; });

test('a refused order refund goes through once there is balance', async () => {
  mode = 'poor'; await assert.rejects(stripe.refund(order('ord_a')));
  mode = 'ok'; assert.equal((await stripe.refund(order('ord_a'))).id, 're_1');
  assert.deepEqual(keys, ['rf_ord_a_full', 'rf_ord_a_full_r1']);
  assert.deepEqual(moved, ['full']);
});

test('a refused return refund goes through too, and repeating it never pays twice', async () => {
  const again = () => stripe.refund(order('ord_b'), 20, 'ret_1');
  mode = 'poor'; await assert.rejects(again()); await assert.rejects(again());
  mode = 'ok'; await again(); await again();
  assert.deepEqual(keys, ['rf_ord_b_ret_1', 'rf_ord_b_ret_1_r1', 'rf_ord_b_ret_1_r2', 'rf_ord_b_ret_1_r2']);
  assert.deepEqual(moved, ['2000']);
});

test('an answer that never arrived keeps the same key, so the money moves once', async () => {
  mode = 'lost'; await assert.rejects(stripe.refund(order('ord_c'), 10, 'ret_2'));
  mode = 'ok'; await stripe.refund(order('ord_c'), 10, 'ret_2');
  assert.deepEqual(keys, ['rf_ord_c_ret_2', 'rf_ord_c_ret_2']);
  assert.deepEqual(moved, ['1000']);
});

test('already refunded: done for a whole refund, still an error for a partial one', async () => {
  mode = 'already';
  assert.deepEqual(await stripe.refund(order('ord_d')), { already_refunded: true });
  await assert.rejects(stripe.refund(order('ord_e'), 10, 'ret_3'));
});
