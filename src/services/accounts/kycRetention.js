// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Retention of seller identity data (Privacy Policy, section 6): the document photos, the selfie and the identity
 * details are erased SELLER_ID_RETENTION_MONTHS calendar months after the shop closes. This cannot be undone.
 *
 * - Off until the variable is set to a whole number from 1 to 120 (the owner decides the period). Runs daily.
 * - "Closed" is the status "suspended". A paused or waiting shop is not closed. Re-opening the shop stops the clock.
 * - Shops closed before `closed_at` was recorded count from their last change, which is never earlier than the closing.
 * - Nothing is erased while the shop has open orders or returns, or money that is not settled.
 * - The shop, its orders, ledger, payouts and payout accounts stay. To sell again, the seller verifies again.
 */
const db = require('../../db');

const OPEN_ORDERS = new Set(['pending_payment', 'paid', 'procuring', 'awaiting_parcels', 'ready_to_ship', 'shipped', 'attention']);
const OPEN_RETURNS = new Set(['requested', 'approved', 'refunding']);

function months(env = process.env) {
  const raw = String(env.SELLER_ID_RETENTION_MONTHS || '').trim();
  if (!raw) return 0;
  const n = /^\d{1,3}$/.test(raw) ? Number(raw) : 0;
  if (n >= 1 && n <= 120) return n;
  console.warn('[kyc] SELLER_ID_RETENTION_MONTHS must be a whole number from 1 to 120: nothing is erased');
  return 0;
}

/** The same day n months later; the last day of the month when that day does not exist (31 August + 6 → 28 February). */
function addMonths(t, n) {
  const d = new Date(t); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

const closedAt = (seller) => (seller.status === 'suspended' ? seller.closed_at || seller.updated_at || null : null);
const photosOf = (sellerId) => db.kyc_docs.peek((d) => d.seller_id === sellerId).map((d) => d.id);
const holdsData = (seller) => Boolean(seller.kyc?.details || seller.kyc?.docs || photosOf(seller.id).length);

/** Why the data must stay for now: a list of 'orders', 'returns' and 'money' (empty: nothing in the way). */
function blockers(seller) {
  const mine = (o) => (o.lines || []).some((l) => l.seller_id === seller.id);
  const out = [];
  if (db.orders.peek((o) => OPEN_ORDERS.has(o.status) && mine(o)).length) out.push('orders');
  if (db.returns.peek((r) => OPEN_RETURNS.has(r.status)).some((r) => { const o = db.orders.get(r.order_id); return !o || mine(o); })) out.push('returns');
  const bal = require('../money/money').sellerBalance(seller.id);
  const disputed = db.ledger.peek((l) => l.seller_id === seller.id && l.status === 'on_hold_dispute').length;
  if (bal.pending || bal.available || bal.requested || disputed) out.push('money');
  return out;
}

/** For the admin's identity window: when the data goes, and what holds it back. null: the shop is open or nothing is kept. */
function plan(seller) {
  const closed = closedAt(seller);
  if (!closed || !holdsData(seller)) return null;
  const n = months();
  return { on: Boolean(n), closed_at: closed, erase_on: n ? addMonths(closed, n) : null, blocked_by: blockers(seller) };
}

function erase(seller, now) {
  // photos first: if the process stops in between, the details are still there and the next run finishes the job
  for (const id of photosOf(seller.id)) db.kyc_docs.remove(id);
  db.sellers.update(seller.id, (s) => {
    const k = s.kyc || {};
    const history = [...(k.history || []).map(({ at, event }) => ({ at, event })), { at: now, event: 'erased' }].slice(-20);
    return { ...s, kyc: { state: 'erased', submitted_at: k.submitted_at || null, decided_at: k.decided_at || null, erased_at: now, history } };
  });
}

/** Daily: erase what is due. Returns { erased, waiting } (shops). */
function run(now = Date.now()) {
  const n = months(); const out = { erased: 0, waiting: 0 };
  if (!n) return out;
  for (const seller of db.sellers.all((s) => s.status === 'suspended' && !s.system)) {
    const closed = closedAt(seller);
    if (!closed || !holdsData(seller)) continue;
    if (!seller.closed_at) db.sellers.update(seller.id, { closed_at: closed }); // later changes must not restart the clock
    if (now < addMonths(closed, n)) continue;
    if (blockers(seller).length) { out.waiting++; continue; }
    erase(seller, now); out.erased++;
  }
  if (out.erased || out.waiting) console.log(`[kyc] identity data of ${out.erased} closed shop(s) erased, ${out.waiting} waiting for open orders or money`);
  return out;
}

module.exports = { months, addMonths, blockers, plan, run };
