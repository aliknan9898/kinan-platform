// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* A chargeback on the payment of a gift card freezes the card, or what is left of the credit it added to a wallet. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-dispute-'));
delete process.env.STRIPE_SECRET_KEY; delete process.env.TELEGRAM_BOT_TOKEN;
const db = require('../src/db');
const gift = require('../src/services/giftcards');
const shop = require('../src/services/shop');
const { HANDLERS } = require('../src/services/stripeEvents');
const opened = HANDLERS['charge.dispute.created']; const closed = HANDLERS['charge.dispute.closed'];

let n = 0;
const person = () => db.users.insert({ role: 'buyer', status: 'active', email: `p${++n}@example.test`, name: 'P' });
/** A paid card of 50 and the dispute on its payment. */
function paidCard() {
  const k = ++n; const intent = `pi_gift${k}`;
  const g = db.giftcards.insert({ buyer_id: person().id, amount: 50, currency: 'USD', value: 50, value_currency: 'USD', to_email: 'friend@example.test', status: 'pending', payment: { provider: 'stripe', intent_id: intent } });
  gift.deliver(g.id, { intent_id: intent });
  return { id: g.id, code: db.giftcards.get(g.id).code, d: { id: `dp_${k}`, payment_intent: intent, amount: 5000, currency: 'usd', status: 'needs_response', reason: 'fraudulent' } };
}
const balance = (u) => shop.walletOf(u.id).balance;
const entries = (id) => db.wallet.all((w) => w.giftcard_id === id).length;

test('a card not used yet cannot be redeemed while disputed, and works again after a win', () => {
  const c = paidCard(); const u = person();
  opened(c.d);
  assert.equal(db.giftcards.get(c.id).status, 'frozen');
  assert.throws(() => gift.redeem(u, c.code), (e) => e.status === 409);
  assert.equal(balance(u), 0);
  closed({ ...c.d, status: 'won' });
  assert.equal(gift.redeem(u, c.code).balance, 50);
});

test('redeemed credit is held once, and comes back once after a win', () => {
  const c = paidCard(); const u = person(); gift.redeem(u, c.code);
  opened(c.d); opened(c.d);
  assert.equal(balance(u), 0); assert.equal(entries(c.id), 2);
  assert.equal(gift.mine({ id: db.giftcards.get(c.id).buyer_id })[0].redeemed, true, 'the buyer still sees it as used');
  closed({ ...c.d, status: 'warning_closed' }); closed({ ...c.d, status: 'warning_closed' });
  assert.equal(balance(u), 50); assert.equal(entries(c.id), 3);
  assert.equal(db.giftcards.get(c.id).status, 'redeemed');
});

test('partly spent credit: only what is left is held, the rest is recorded, the balance never goes below zero', () => {
  const c = paidCard(); const u = person(); gift.redeem(u, c.code);
  shop.walletEntry(u.id, -30, 'order', { kind: 'payment' });
  opened(c.d);
  assert.equal(balance(u), 0);
  assert.deepEqual([db.giftcards.get(c.id).dispute.held, db.giftcards.get(c.id).dispute.spent], [20, 30]);
  closed({ ...c.d, status: 'lost' });
  assert.equal(balance(u), 0); assert.equal(db.giftcards.get(c.id).status, 'blocked');
});

test('money reserved on an unpaid order is not taken', () => {
  const c = paidCard(); const u = person(); gift.redeem(u, c.code);
  db.orders.insert({ buyer_id: u.id, status: 'pending_payment', wallet_applied: 40, lines: [] });
  opened(c.d);
  assert.equal(db.giftcards.get(c.id).dispute.held, 10);
  assert.equal(balance(u), 0);
});

test('"closed" delivered before "created": lost blocks the card, and the late event changes nothing', () => {
  const c = paidCard(); const u = person();
  closed({ ...c.d, status: 'lost' }); opened(c.d);
  assert.equal(db.giftcards.get(c.id).status, 'blocked');
  assert.throws(() => gift.redeem(u, c.code), (e) => e.status === 409);
});

test('the card is also found by the payment metadata; other payments are left alone', () => {
  const c = paidCard();
  opened({ ...c.d, payment_intent: 'pi_retry', metadata: { order_id: c.id } });
  assert.equal(db.giftcards.get(c.id).status, 'frozen');
  assert.equal(opened({ id: 'dp_x', payment_intent: 'pi_unknown', amount: 1, currency: 'usd' }), null);
});
