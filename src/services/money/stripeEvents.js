// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Stripe events other than a successful payment: chargebacks (disputes) and refunds.
 *
 * - charge.dispute.created: the buyer's bank took the money back for now. The order's seller earnings are put on hold
 *   (they stop counting as available, so they cannot be withdrawn), the order records the dispute and Kinan is alerted
 *   to send evidence in the Stripe Dashboard before the deadline.
 * - charge.dispute.closed: won, or warning_closed (a bank inquiry that ended without a chargeback: no money was taken)
 *   → the held earnings are released; lost → they stay on hold as `dispute_lost` for Kinan to decide; nothing is taken from the seller automatically.
 * - charge.refunded: records how much of the order's card payment was refunded (refunds Kinan made itself, and ones
 *   made by hand in the Stripe Dashboard). Earnings and stock are not changed here: Kinan's own refund flows do that.
 *
 * Every handler is idempotent: Stripe can deliver an event more than once.
 */
const db = require('../../db');

const HOLD = 'on_hold_dispute';
const LOST = 'dispute_lost';

const alert = (text) => { try { require('../../push').telegram(text); } catch { /* optional */ } };
const now = () => Date.now();
const log = (o, event, extra = {}) => [...(o.timeline || []), { at: now(), event, ...extra }];
const ref = (o) => o.id.slice(-8).toUpperCase();
const amountText = (minor, currency) => `${(Number(minor || 0) / 100).toFixed(2)} ${String(currency || '').toUpperCase()}`;

/** The order paid with this PaymentIntent (the one recorded when it was paid, or a later attempt of the same order). */
function orderFor(intentId, metadata = {}) {
  if (!intentId) return null;
  return db.orders.find((o) => o.payment?.intent_id === intentId) || (metadata.order_id ? db.orders.get(metadata.order_id) : null) || null;
}

function disputeCreated(d) {
  const o = orderFor(d.payment_intent, d.metadata);
  if (!o) { alert(`⚠️ Stripe chargeback ${d.id} (${amountText(d.amount, d.currency)}, ${d.reason || 'no reason'}) for a payment with no Kinan order — check it in Stripe.`); return null; }
  if (o.dispute?.id === d.id) return o; // already recorded
  for (const l of db.ledger.all((x) => x.order_id === o.id && (x.status === 'pending_payout' || x.status === 'payable'))) {
    db.ledger.update(l.id, { status: HOLD, held_from: l.status, dispute_id: d.id });
  }
  const out = db.orders.update(o.id, (x) => ({ ...x, dispute: { id: d.id, status: d.status, reason: d.reason || null, amount: d.amount, currency: d.currency, opened_at: now(), evidence_due_by: d.evidence_details?.due_by ? d.evidence_details.due_by * 1000 : null }, timeline: log(x, 'card_dispute_opened', { dispute: d.id, reason: d.reason || null }) }));
  const due = d.evidence_details?.due_by ? new Date(d.evidence_details.due_by * 1000).toISOString().slice(0, 10) : 'see Stripe';
  alert(`⚠️ Chargeback on order ${ref(o)}: ${amountText(d.amount, d.currency)}, reason ${d.reason || 'none'}. Seller earnings for this order are on hold. Send evidence in Stripe by ${due}.`);
  return out;
}

function disputeClosed(d) {
  const o = orderFor(d.payment_intent, d.metadata);
  if (!o) { alert(`Stripe chargeback ${d.id} closed: ${d.status} (no Kinan order).`); return null; }
  if (o.dispute?.closed_at && o.dispute.status === d.status) return o; // already recorded
  const won = d.status === 'won' || d.status === 'warning_closed';
  for (const l of db.ledger.all((x) => x.order_id === o.id && (x.status === HOLD || x.status === LOST) && (!x.dispute_id || x.dispute_id === d.id))) {
    if (won) {
      // Released: back where it was, or payable when the order was delivered while it was held
      const back = l.held_from === 'pending_payout' && o.status === 'delivered' ? 'payable' : l.held_from || 'pending_payout';
      db.ledger.update(l.id, { status: back, held_from: null });
    } else db.ledger.update(l.id, { status: LOST });
  }
  const out = db.orders.update(o.id, (x) => ({ ...x, dispute: { ...(x.dispute || { id: d.id }), status: d.status, closed_at: now() }, timeline: log(x, 'card_dispute_closed', { dispute: d.id, status: d.status }) }));
  alert(won
    ? `✅ ${d.status === 'won' ? `Chargeback on order ${ref(o)} won` : `Bank inquiry on order ${ref(o)} closed without a chargeback`}: seller earnings released.`
    : `❌ Chargeback on order ${ref(o)} closed: ${d.status}. Seller earnings stay on hold (dispute_lost) — decide in the admin.`);
  return out;
}

function chargeRefunded(c) {
  const o = orderFor(c.payment_intent, c.metadata);
  if (!o) return null;
  const refunded = Number(c.amount_refunded || 0);
  if ((o.card_refunded || 0) >= refunded) return o; // nothing new
  const out = db.orders.update(o.id, (x) => ({ ...x, card_refunded: refunded, card_refunded_currency: c.currency, timeline: log(x, 'card_refund_recorded', { amount: refunded, currency: c.currency, full: Boolean(c.refunded) }) }));
  alert(`↩️ Card refund on order ${ref(o)}: ${amountText(refunded, c.currency)} refunded in total${c.refunded ? ' (full)' : ''}. If it was made in the Stripe Dashboard, update the order and the seller's earnings in the admin.`);
  return out;
}

const HANDLERS = { 'charge.dispute.created': disputeCreated, 'charge.dispute.closed': disputeClosed, 'charge.refunded': chargeRefunded };

module.exports = { HANDLERS, HOLD, LOST, disputeCreated, disputeClosed, chargeRefunded };
