// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin ERP / logistics read models and actions behind /api/admin/consolidation, /api/admin/ledger and
   /admin/erp-dashboard. Owner actions:
     forceRelease(groupId)   all parcels are in, but the merge window is still open → release now.
     splitMissing(groupId)   ship what is ready now: orders whose parcels have all arrived stay and are released;
                             orders with any parcel missing move (with their parcels) to a new group that keeps waiting.
   Both refuse a group that was already released (carrier_locked) — its DDP order may be with the carrier. */
'use strict';
const erp = require('../../erp/pg');
const G = require('../../erp/consolidation');
const { scaled, fixed } = require('../../erp/calc');

const fail = (code, message, status = 409) => Object.assign(new Error(message), { code, status });
const OPEN_STATES = ['COLLECTING', 'WAITING_PARCELS', 'EXCEPTION_HOLD'];
const signedCents = (s) => (String(s).startsWith('-') ? -scaled(String(s).slice(1), 2) : scaled(String(s), 2));

/** Live and recent groups with arrival progress, weights and shipping margin (GBP). */
async function listConsolidation({ limit = 100, includeDispatchedDays = 14 } = {}) {
  return erp.tx(async (c) => {
    const { rows } = await c.query(
      `SELECT g.id, g.group_code, g.customer_id, g.destination_country, g.status, g.carrier_locked, g.expected_parcel_count, g.arrived_parcel_count,
              g.merge_window_until, g.max_sla_deadline, g.created_at,
              p.id AS package_id, p.carrier_code, p.service_code, p.packaging_sku, p.actual_weight_kg::text AS package_actual_kg,
              p.volumetric_weight_kg::text AS package_volumetric_kg, p.chargeable_weight_kg::text AS package_chargeable_kg,
              p.total_logistics_cost_gbp::text AS logistics_gbp, p.international_tracking_no,
              (SELECT COALESCE(SUM(raw_weight_kg), 0)::text FROM inbound_supplier_parcels s WHERE s.consolidation_group_id = g.id AND s.raw_weight_kg IS NOT NULL) AS parcels_actual_kg,
              (SELECT ROUND(COALESCE(SUM(raw_l_cm * raw_w_cm * raw_h_cm), 0))::bigint::text FROM inbound_supplier_parcels s WHERE s.consolidation_group_id = g.id AND s.raw_l_cm IS NOT NULL) AS parcels_cm3,
              (SELECT COUNT(*) FROM order_logistics o WHERE o.consolidation_group_id = g.id)::int AS orders,
              (SELECT COALESCE(SUM(shipping_paid_gbp), 0)::text FROM order_logistics o WHERE o.consolidation_group_id = g.id) AS shipping_paid_gbp,
              (SELECT COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END), 0)::text
                 FROM ledger_entries l WHERE l.consolidation_group_id = g.id AND l.account_code = 'SHIPPING_MARGIN') AS margin_posted_gbp,
              (SELECT status || ':' || carrier_code FROM carrier_requests r WHERE r.consolidation_group_id = g.id AND r.kind = 'DDP_ORDER' ORDER BY updated_at DESC LIMIT 1) AS ddp
         FROM consolidation_groups g
         LEFT JOIN outbound_packages p ON p.consolidation_group_id = g.id
        WHERE g.status <> 'DISPATCHED' OR g.updated_at > now() - make_interval(days => $2)
        ORDER BY CASE g.status WHEN 'EXCEPTION_HOLD' THEN 0 WHEN 'READY_FOR_REPACK' THEN 1 WHEN 'WAITING_PARCELS' THEN 2 WHEN 'COLLECTING' THEN 3 ELSE 4 END, g.max_sla_deadline
        LIMIT $1`, [Math.min(500, Math.max(1, Number(limit) || 100)), Math.max(0, Number(includeDispatchedDays) || 0)]);
    return rows.map((g) => {
      const divisor = 8000n;
      const estVolG = (scaled(g.parcels_cm3, 0) * 2000n + divisor) / (2n * divisor); // grams, half up, parcels as they arrived (before stripping)
      const paid = scaled(g.shipping_paid_gbp, 2);
      const cost = g.logistics_gbp != null ? scaled(g.logistics_gbp, 2) : null;
      return {
        id: g.id, group_code: g.group_code, customer_id: g.customer_id, destination_country: g.destination_country, status: g.status, carrier_locked: g.carrier_locked,
        orders: g.orders, expected_parcels: g.expected_parcel_count, arrived_parcels: g.arrived_parcel_count,
        progress_pct: g.expected_parcel_count ? Math.min(100, Math.round((g.arrived_parcel_count * 100) / g.expected_parcel_count)) : 0,
        merge_window_until: g.merge_window_until, max_sla_deadline: g.max_sla_deadline,
        weight: g.package_id
          ? { basis: 'PACKED_BOX', actual_kg: g.package_actual_kg, volumetric_kg: g.package_volumetric_kg, chargeable_kg: g.package_chargeable_kg }
          : { basis: 'ARRIVED_PARCELS', actual_kg: g.parcels_actual_kg, volumetric_kg: fixed(estVolG, 3) },
        package: g.package_id ? { carrier: g.carrier_code, service: g.service_code, packaging_sku: g.packaging_sku, tracking_no: g.international_tracking_no } : null,
        ddp_order: g.ddp ? { status: g.ddp.split(':')[0], carrier: g.ddp.split(':')[1] } : null,
        shipping_paid_gbp: fixed(paid, 2),
        logistics_cost_gbp: cost == null ? null : fixed(cost, 2),
        net_shipping_margin_gbp: cost == null ? null : fixed(paid - cost, 2),
        margin_posted_gbp: g.margin_posted_gbp,
        can_force_release: OPEN_STATES.includes(g.status) && !g.carrier_locked && g.arrived_parcel_count >= g.expected_parcel_count && g.expected_parcel_count > 0,
        can_split: OPEN_STATES.includes(g.status) && !g.carrier_locked && g.arrived_parcel_count > 0 && g.arrived_parcel_count < g.expected_parcel_count
      };
    });
  });
}

async function lockOpen(c, groupId) {
  const g = (await c.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
  if (!g) throw fail('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
  if (g.carrier_locked || !OPEN_STATES.includes(g.status)) throw fail('ERP_GROUP_LOCKED', `group ${g.group_code} is ${g.status}: it can no longer be changed here`);
  return g;
}
const release = (c, g, extra = '', params = []) => c.query(
  `UPDATE consolidation_groups SET status = 'READY_FOR_REPACK', carrier_locked = TRUE, merge_window_until = LEAST(merge_window_until, now()), version = version + 1${extra}
    WHERE id = $1 RETURNING *`, [g.id, ...params]);

/** All parcels are in: release now instead of waiting for the merge window. */
async function forceRelease(groupId, { adminId } = {}) {
  if (!adminId) throw fail('ERP_BAD_INPUT', 'adminId is required', 400);
  return erp.tx(async (c) => {
    const g = await lockOpen(c, groupId);
    if (g.expected_parcel_count === 0 || g.arrived_parcel_count < g.expected_parcel_count) {
      throw fail('ERP_PARCELS_MISSING', `group ${g.group_code}: ${g.expected_parcel_count - g.arrived_parcel_count} parcel(s) not arrived — use Split to ship the ready items`);
    }
    const out = (await release(c, g)).rows[0];
    console.log(`[erp] ${g.group_code} force-released by ${adminId}`);
    return { group: out, released_by: adminId };
  });
}

/**
 * Ship the ready orders now and keep waiting for the rest. An order is ready when it has at least one parcel and all
 * of its parcels have arrived. Moved orders keep their parcels; the new group keeps the customer, address and SLA
 * (at least ERP_SPLIT_MIN_SLA_DAYS, default 3, from now) and waits for the missing parcels.
 */
async function splitMissing(groupId, { adminId, now = new Date() } = {}) {
  if (!adminId) throw fail('ERP_BAD_INPUT', 'adminId is required', 400);
  return erp.tx(async (c) => {
    const g = await lockOpen(c, groupId);
    const orders = (await c.query('SELECT order_id FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [g.id])).rows.map((r) => r.order_id);
    const parcels = (await c.query("SELECT order_id, status FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status NOT IN ('CANCELLED', 'RETURNED_TO_SUPPLIER')", [g.id])).rows;
    const arrived = (p) => ['ARRIVED_WAREHOUSE', 'MEASURED'].includes(p.status);
    const ready = orders.filter((o) => { const ps = parcels.filter((p) => p.order_id === o); return ps.length > 0 && ps.every(arrived); });
    const waiting = orders.filter((o) => !ready.includes(o));
    if (!ready.length) throw fail('ERP_NOTHING_READY', `group ${g.group_code}: no order has all its parcels yet`);
    if (!waiting.length) throw fail('ERP_NOTHING_MISSING', `group ${g.group_code}: every order is complete — use Force Release`);
    const readyParcels = parcels.filter((p) => ready.includes(p.order_id)).length;
    const movedArrived = parcels.filter((p) => waiting.includes(p.order_id) && arrived(p)).length;
    const movedExpected = Math.max(g.expected_parcel_count - readyParcels, parcels.filter((p) => waiting.includes(p.order_id)).length, movedArrived + 1);

    const shipped = (await release(c, g, ', expected_parcel_count = $2, arrived_parcel_count = $2', [readyParcels])).rows[0];
    const minSla = new Date(now.getTime() + Number(process.env.ERP_SPLIT_MIN_SLA_DAYS || 3) * 86400e3);
    const sla = new Date(Math.max(new Date(g.max_sla_deadline).getTime(), minSla.getTime()));
    let rest = null;
    for (let i = 0; i < 5 && !rest; i += 1) {
      try {
        rest = (await c.query(
          `INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint, expected_parcel_count, arrived_parcel_count,
             merge_window_until, max_sla_deadline, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'WAITING_PARCELS') RETURNING *`,
          [G.groupCode(), g.customer_id, g.destination_country, g.address_fingerprint, movedExpected, movedArrived, now, sla])).rows[0];
      } catch (e) { if (!(e.code === '23505' && /group_code/.test(e.constraint || e.detail || ''))) throw e; }
    }
    await c.query('UPDATE order_logistics SET consolidation_group_id = $2 WHERE order_id = ANY($1)', [waiting, rest.id]);
    await c.query('UPDATE inbound_supplier_parcels SET consolidation_group_id = $2 WHERE order_id = ANY($1) AND consolidation_group_id = $3', [waiting, rest.id, g.id]);
    console.log(`[erp] ${g.group_code} split by ${adminId}: ${ready.length} order(s) released, ${waiting.length} moved to ${rest.group_code}`);
    return { released: { group: shipped, orders: ready }, waiting: { group: rest, orders: waiting }, split_by: adminId };
  });
}

/** Trial balance, recent postings, pending auto-pay approvals, packaging and wallet alerts, profitability. */
async function ledgerSummary({ now = new Date() } = {}) {
  const L = require('../money/ledgerService');
  const ledger = require('../../erp/ledger');
  return erp.tx(async (c) => {
    const balances = await ledger.balances(c);
    const totals = (await c.query(
      `SELECT COALESCE(SUM(amount_gbp) FILTER (WHERE entry_type = 'DEBIT'), 0)::text AS debit, COALESCE(SUM(amount_gbp) FILTER (WHERE entry_type = 'CREDIT'), 0)::text AS credit,
              COUNT(DISTINCT transaction_group_id)::int AS postings FROM ledger_entries`)).rows[0];
    const recent = (await c.query(
      `SELECT transaction_group_id, MIN(created_at) AS at, MIN(description) AS description, MIN(order_id) AS order_id,
              SUM(amount_gbp) FILTER (WHERE entry_type = 'DEBIT')::text AS amount_gbp, COUNT(*)::int AS lines
         FROM ledger_entries GROUP BY transaction_group_id ORDER BY MIN(created_at) DESC LIMIT 25`)).rows;
    const approvals = (await c.query(
      "SELECT order_id, amount_cnh::text, order_gbp::text, reasons, created_at FROM procurement_approvals WHERE status = 'PENDING_OWNER_APPROVAL' ORDER BY created_at")).rows;
    const packaging = (await c.query(
      `SELECT i.sku, i.warehouse_code, i.stock_qty, i.low_stock_threshold, COALESCE(p.pending, 0)::int AS pending_qty, (i.stock_qty - COALESCE(p.pending, 0))::int AS available_qty
         FROM packaging_materials_inventory i
         LEFT JOIN (SELECT sku, warehouse_code, SUM(qty) AS pending FROM outbound_package_materials WHERE consumed_at IS NULL GROUP BY 1, 2) p
                ON p.sku = i.sku AND p.warehouse_code = i.warehouse_code
        WHERE i.sku LIKE 'PKG-KINAN-%' ORDER BY (i.stock_qty - COALESCE(p.pending, 0)) - i.low_stock_threshold, i.sku`)).rows
      .map((r) => ({ ...r, level: r.available_qty <= 0 ? 'critical' : r.available_qty <= r.low_stock_threshold ? 'warning' : 'ok' }));
    const wallets = await L.checkLowBalances(c, { now });
    const profitability = await L.getOrderTrueProfitability(c, { limit: 25 });
    const balanced = signedCents(totals.debit) === signedCents(totals.credit);
    return { totals: { ...totals, balanced }, balances, recent, approvals, packaging, packaging_alerts: packaging.filter((p) => p.level !== 'ok'), wallets, profitability };
  });
}

/** Owner decision on a pending auto-pay approval. */
async function decideApproval(orderId, { approve, adminId }) {
  if (!adminId) throw fail('ERP_BAD_INPUT', 'adminId is required', 400);
  return erp.tx((c) => require('../money/ledgerService').decideProcurement(c, { orderId, approve: Boolean(approve), decidedBy: String(adminId) }));
}

module.exports = { listConsolidation, forceRelease, splitMissing, ledgerSummary, decideApproval };
