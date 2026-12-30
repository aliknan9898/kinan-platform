// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Buying a courier label for shop orders, at most once.
 *
 * The purchase is written on every order of the box (`label_purchase`) and saved before the courier is asked:
 *   buying   the courier is being asked now. Older than STALE_MS: cut off (a restart), so it counts as unclear
 *   unclear  no certain answer (a timeout, a 5xx): the courier may have booked and charged it
 *   bought   the courier booked it, but the order could not be marked shipped
 * A certain refusal removes it. While it is there no other label is bought and the order is not refunded. A person looks
 * at the courier's site, then either ships by hand with the tracking number found there, or says that nothing was booked.
 */
const db = require('../db');
const { httpError } = require('../auth');

const STALE_MS = 5 * 60e3; // couriers answer or time out within 30 seconds
const RUNNING = 'A label for this order is already being made. Wait a moment and refresh.';
const CHECK = 'The last label purchase had no clear answer. Look for this shipment on the courier’s website before buying again: it may be booked and charged.';

const running = (x, at = Date.now()) => x?.state === 'buying' && at - x.at <= STALE_MS;
/** The purchase that waits for a person, or null. */
const open = (o) => (o?.label_purchase && !running(o.label_purchase) ? o.label_purchase : null);
/** Refuses while the courier is being asked; with `strict` also while a purchase is unclear. */
function assertFree(o, { strict = false } = {}) {
  if (running(o?.label_purchase)) throw httpError(409, RUNNING);
  if (strict && open(o)) throw httpError(409, CHECK);
}
const mark = (ids, value) => { for (const id of ids) db.orders.update(id, { label_purchase: value }); };
/** The courier certainly booked nothing: it refused, or it was never asked. */
const certain = (e) => e.refused === true || (e.status >= 400 && e.status < 500);

async function buy(orderId, b, user) {
  const warehouse = require('./warehouse');
  const group = warehouse.shippingGroup(orderId, b.with); const [o] = group; const ids = group.map((x) => x.id);
  warehouse.checkBox({ weight_g: b.weight_g }); warehouse.dutyPayer(b.duties_paid_by); // refused before anything is bought
  for (const x of group) assertFree(x, { strict: true });
  const claim = { state: 'buying', carrier: String(b.carrier || '').slice(0, 40), order_ids: ids, at: Date.now(), by: user.id };
  mark(ids, claim);
  let out;
  try {
    await db.flush(); // never ask the courier before the claim is saved
    out = await require('./couriers').label(o, b, b);
  } catch (e) {
    mark(ids, certain(e) ? null : { ...claim, state: 'unclear' });
    await db.flush();
    if (certain(e)) throw e;
    console.warn(`[label] ${claim.carrier} gave no clear answer: ${e.message}`);
    throw httpError(502, CHECK);
  }
  try {
    mark(ids, null);
    const s = warehouse.ship(o.id, { carrier: out.carrier, tracking: out.tracking, weight_g: b.weight_g, cost: out.cost, label: out.label, duties_paid_by: b.duties_paid_by, with: b.with }, user);
    await db.flush();
    return s;
  } catch (e) {
    // Paid, but the order changed meanwhile (cancelled, held …): keep the number so the label can be used or voided
    if (!db.orders.get(o.id).shipment_id) { mark(ids, { ...claim, state: 'bought', carrier: out.carrier, tracking: out.tracking, cost: out.cost || null }); await db.flush(); }
    throw e;
  }
}

/** A person checked with the courier: nothing is booked, or the label was cancelled there. */
async function notBooked(orderId, user) {
  const o = db.orders.get(orderId);
  if (!o) throw httpError(404, 'Order not found');
  assertFree(o);
  const p = open(o);
  if (!p) throw httpError(409, 'This order has no label purchase to check');
  for (const id of p.order_ids) {
    if (db.orders.get(id)?.label_purchase?.at !== p.at) continue; // already closed, or another purchase
    db.orders.update(id, (x) => ({ ...x, label_purchase: null, timeline: [...(x.timeline || []), { at: Date.now(), event: 'label_not_booked', by: user.id }] }));
  }
  await db.flush();
  return { ok: true };
}

/** For the warehouse screen. */
const view = (o) => { const p = o.label_purchase; return p ? { state: running(p) ? 'buying' : p.state === 'bought' ? 'bought' : 'unclear', carrier: p.carrier, tracking: p.tracking || null, at: p.at } : null; };

module.exports = { buy, notBooked, assertFree, open, view, CHECK, RUNNING, STALE_MS };
