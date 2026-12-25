// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Dual-mode auto-consolidation for kinan.shop orders (rules in src/erp/consolidation.js):
     assignOrderToConsolidationGroup  paid order → merge into the customer's open, unlocked group for the address
                                      (+6 h window, capped by the SLA) or open GRP-XXXXXX (12 h window, 5-day SLA);
                                      returns the China warehouse receiver tag "KINAN-Y7422 #GRP-XXXXXX".
     handleInboundParcelArrival       warehouse scan → ARRIVED_WAREHOUSE, arrived count +1, evaluateAndReleaseGroup.
     evaluateAndReleaseGroup          all parcels in AND window over → READY_FOR_REPACK + carrier_locked.
     allocateConsolidatedCostToOrders one box's DDP + repack cost split over its orders by item weight, and the
                                      shipping margin (paid − allocated) posted to the ledger.
   Each function runs in its own transaction, or in the caller's when { client } is given.
   NOT wired into the Stripe webhook / checkout yet (owner approval required). */
'use strict';
const erp = require('../../erp/pg');
const G = require('../../erp/consolidation');
const ledger = require('../../erp/ledger');
const { scaled, fixed } = require('../../erp/calc');

const RECEIVER_PREFIX = () => process.env.ERP_WAREHOUSE_RECEIVER_PREFIX || 'KINAN-Y7422';
const fail = (code, message, status = 400) => Object.assign(new Error(message), { code, status });
const withTx = (opts, fn) => (opts && opts.client ? fn(opts.client) : erp.tx(fn));

/** The receiver line suppliers (TaoWorld / Taobao / 1688) must print, so the warehouse can match the parcel to its group. */
const receiverTag = (groupCode) => `${RECEIVER_PREFIX()} #${groupCode}`;

/** Expected supplier parcels for an order: one per seller (or per line when lines carry no seller). */
function expectedParcelsOf(order) {
  const lines = Array.isArray(order.lines) ? order.lines : [];
  return Math.max(1, new Set(lines.map((l, i) => l.seller_id || l.shop_id || `line${i}`)).size);
}

/** Declared item weight of an order (kg): line weight, else listing weight, × qty. Null if any line has none. */
function itemWeightOf(order, getListing) {
  let g = 0n;
  for (const l of order.lines || []) {
    const listing = getListing ? getListing(l.listing_id) : null;
    const w = l.weight_kg ?? listing?.skus?.find((s) => s.mp_sku_id === l.mp_sku_id)?.weight_kg ?? listing?.weight_kg;
    if (!(Number(w) > 0)) return null;
    g += scaled(w, 3) * BigInt(Math.max(1, Math.floor(Number(l.qty) || 1)));
  }
  return g > 0n ? fixed(g, 3) : null;
}

/**
 * A customer paid for an order on kinan.shop: put it in a consolidation group.
 * order: a kinan order document ({ id, buyer_id, shipping_address: { country_code, postal_code, line1, line2, phone }, lines })
 * options: { now, client, expectedParcels, shippingPaidGbp, itemWeightKg, getListing }
 * Idempotent per order id.
 */
async function assignOrderToConsolidationGroup(order, options = {}) {
  if (!order || !order.id || !order.buyer_id) throw fail('ERP_BAD_INPUT', 'order.id and order.buyer_id are required');
  const address = order.shipping_address || {};
  const getListing = options.getListing || ((id) => { try { return require('../../db').listings.get(id); } catch { return null; } });
  const r = await withTx(options, async (c) => {
    // Shipping paid, in GBP: explicit, else what the payment posting credited to SHIPPING_COLLECTED, else 0.
    let shipping = options.shippingPaidGbp;
    if (shipping === undefined) {
      shipping = (await c.query(
        `SELECT COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END), 0)::text AS s
           FROM ledger_entries WHERE order_id = $1 AND account_code = 'SHIPPING_COLLECTED'`, [order.id])).rows[0].s;
    }
    return G.joinGroup(c, {
      orderId: order.id, customerId: order.buyer_id, address,
      expectedParcels: options.expectedParcels ?? expectedParcelsOf(order),
      shippingPaidGbp: shipping, itemWeightKg: options.itemWeightKg ?? itemWeightOf(order, getListing), now: options.now || new Date()
    });
  });
  return {
    group_id: r.group.id, group_code: r.group.group_code, receiver_tag: receiverTag(r.group.group_code),
    mode: !r.joined ? 'ALREADY_ASSIGNED' : r.merged ? 'MERGED' : 'NEW_GROUP',
    status: r.group.status, expected_parcel_count: r.group.expected_parcel_count,
    merge_window_until: r.group.merge_window_until, max_sla_deadline: r.group.max_sla_deadline
  };
}

/** Lock the group and release it if every parcel arrived and its merge window is over. */
async function evaluateAndReleaseGroup(groupId, options = {}) {
  const g = await withTx(options, (c) => G.advance(c, groupId, options.now || new Date()));
  return { group_id: g.id, group_code: g.group_code, status: g.status, carrier_locked: g.carrier_locked, released: g.status === 'READY_FOR_REPACK' };
}

/** Warehouse scan of a supplier parcel. measuredDims: { weightKg, l, w, h } (cm / kg). Idempotent per tracking number. */
async function handleInboundParcelArrival(cnTrackingNo, measuredDims = {}, options = {}) {
  const r = await withTx(options, (c) => G.recordArrival(c, { cnTrackingNo, ...measuredDims, now: options.now || new Date() }));
  return {
    parcel_status: r.parcel.status, duplicate: r.duplicate,
    group: r.group ? { group_id: r.group.id, group_code: r.group.group_code, status: r.group.status, carrier_locked: r.group.carrier_locked,
      arrived_parcel_count: r.group.arrived_parcel_count, expected_parcel_count: r.group.expected_parcel_count } : null
  };
}

/**
 * Split one outbound box's total logistics cost (DDP shipping + repack + packaging, GBP) over the group's orders by
 * item weight, then post the shipping margin, per order:
 *   DEBIT  SHIPPING_COLLECTED      what the customer paid for shipping (S)
 *   CREDIT SHIPPING_COST_RECOVERY  the order's allocated cost (A)
 *   CREDIT SHIPPING_MARGIN         S − A when positive (gain)   /   DEBIT SHIPPING_MARGIN  A − S (loss)
 * Revenue is unchanged (the view counts all three accounts); the margin becomes visible per order.
 * Orders with no SHIPPING_COLLECTED posting yet are allocated but skipped for the margin (listed in the result).
 * Re-running with the same total is a no-op; a different total after the margin was posted is refused.
 */
async function allocateConsolidatedCostToOrders(groupId, totalLogisticsGbp, options = {}) {
  if (!(scaled(totalLogisticsGbp, 2, 'totalLogisticsGbp') > 0n)) throw fail('ERP_BAD_AMOUNT', 'totalLogisticsGbp must be positive');
  return withTx(options, async (c) => {
    const g = (await c.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
    if (!g) throw fail('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
    if (!g.carrier_locked) throw fail('ERP_GROUP_NOT_LOCKED', `group ${g.group_code} is still open: release it before allocating its cost`, 409);
    const key = `shipping-margin:${groupId}`;
    const posted = (await c.query('SELECT 1 FROM ledger_entries WHERE transaction_group_id = $1 LIMIT 1', [ledger.groupIdFor(key)])).rowCount > 0;
    const before = (await c.query('SELECT order_id, allocated_logistics_cost_gbp FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [groupId])).rows;
    const allocations = await G.allocateGroupCost(c, groupId, fixed(scaled(totalLogisticsGbp, 2), 2));
    if (posted) {
      const same = allocations.every((a) => before.find((b) => b.order_id === a.order_id)?.allocated_logistics_cost_gbp === a.amount_gbp);
      if (!same) throw fail('ERP_ALLOCATION_LOCKED', `group ${g.group_code}: the shipping margin was already posted for a different total; post a reversal first`, 409);
      return { group_code: g.group_code, allocations, margin: null, duplicate: true };
    }
    // Shipping each order paid, as booked at payment.
    const paid = new Map((await c.query(
      `SELECT order_id, SUM(CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END)::text AS s
         FROM ledger_entries WHERE account_code = 'SHIPPING_COLLECTED' AND order_id = ANY($1) GROUP BY order_id`,
      [allocations.map((a) => a.order_id)])).rows.map((r) => [r.order_id, scaled(r.s.replace(/^-/, ''), 2) * (r.s.startsWith('-') ? -1n : 1n)]));
    const lines = []; const perOrder = []; const skipped = [];
    for (const a of allocations) {
      if (!paid.has(a.order_id)) { skipped.push(a.order_id); continue; }
      const S = paid.get(a.order_id); const A = scaled(a.amount_gbp, 2); const M = S - A;
      const gbp = (account, type, pence, what) => (pence > 0n ? lines.push({ account_code: account, entry_type: type, original_currency: 'GBP', original_amount: fixed(pence, 2), amount_gbp: fixed(pence, 2), order_id: a.order_id, consolidation_group_id: groupId, description: `${what}, order ${a.order_id}, ${g.group_code}` }) : 0);
      gbp('SHIPPING_COLLECTED', 'DEBIT', S, 'Shipping collected, closed to cost recovery and margin');
      gbp('SHIPPING_COST_RECOVERY', 'CREDIT', A, 'Allocated DDP + repack cost recovered');
      if (M > 0n) gbp('SHIPPING_MARGIN', 'CREDIT', M, 'Shipping margin gain');
      if (M < 0n) gbp('SHIPPING_MARGIN', 'DEBIT', -M, 'Shipping margin loss');
      perOrder.push({ order_id: a.order_id, shipping_paid_gbp: fixed(S, 2), allocated_gbp: a.amount_gbp, margin_gbp: fixed(M, 2) });
    }
    let posting = null;
    if (lines.length >= 2) posting = await ledger.post(c, { key, consolidation_group_id: groupId, description: `Shipping margin ${g.group_code}`, lines });
    const total = perOrder.reduce((x, o) => x + scaled(o.margin_gbp.replace(/^-/, ''), 2) * (o.margin_gbp.startsWith('-') ? -1n : 1n), 0n);
    return { group_code: g.group_code, allocations, margin: { per_order: perOrder, total_gbp: fixed(total, 2), skipped_orders: skipped, transaction_group_id: posting?.transaction_group_id || null }, duplicate: false };
  });
}

module.exports = {
  receiverTag, expectedParcelsOf, itemWeightOf,
  assignOrderToConsolidationGroup, handleInboundParcelArrival, evaluateAndReleaseGroup, allocateConsolidatedCostToOrders
};
