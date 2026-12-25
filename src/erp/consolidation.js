// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Consolidation groups: every order a customer pays for one address while a group is open shares one outbound box.
   Lifecycle:
     joinGroup (per paid order) → registerParcel (per supplier parcel) → recordArrival (warehouse scan)
     → advance / sweep (release rule below) → packGroup (cost, stock, allocation) → markDispatched.
   Dual mode (joinGroup):
     an open (COLLECTING / WAITING_PARCELS), unlocked group for the customer + address → merge: expected parcels += n,
     merge window extended by 6 h (from the later of the window and now), never past max_sla_deadline;
     otherwise → new group GRP-XXXXXX with a 12 h merge window and a 5-day SLA.
   Release rule (nextStatus), for COLLECTING / WAITING_PARCELS:
     every expected parcel arrived AND now ≥ merge_window_until → READY_FOR_REPACK (carrier_locked = true)
     else now ≥ max_sla_deadline (parcels missing)               → EXCEPTION_HOLD (a person decides)
     else now ≥ merge_window_until                               → WAITING_PARCELS
     else                                                        → COLLECTING
   Every function takes a pg client that is already inside a transaction (pg.tx) and is safe to retry. */
'use strict';
const crypto = require('crypto');
const { allocatePence, quotePackage, scaled, fixed } = require('./calc');

const OPEN = ['COLLECTING', 'WAITING_PARCELS'];
const DEFAULT_WINDOW_HOURS = 12;
const DEFAULT_EXTEND_HOURS = 6;
const DEFAULT_SLA_DAYS = 5;
const err = (code, message, status = 409) => Object.assign(new Error(message), { code, status });
const lockKey = (client, key) => client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);

/**
 * SHA-256 of the normalised (country, postcode, street, last 9 digits of the phone).
 * Street = address lines 1 and 2, lower-cased, punctuation and repeated spaces removed; postcode without spaces;
 * the phone's last 9 digits ignore country prefixes (+44 7700 900123 and 07700 900123 match).
 */
function addressFingerprint(a) {
  const norm = (v) => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[\s,.;:#'"\/\\()-]+/g, ' ').trim();
  const country = String(a.country_code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw err('ERP_BAD_ADDRESS', 'address.country_code is required', 400);
  const street = norm([a.line1, a.line2].filter(Boolean).join(' '));
  if (!street) throw err('ERP_BAD_ADDRESS', 'address.line1 is required', 400);
  const phone = String(a.phone || '').replace(/\D/g, '').slice(-9);
  const parts = [country, String(a.postal_code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), street, phone];
  return crypto.createHash('sha256').update(parts.join('\u001f')).digest('hex');
}

/** GRP-XXXXXX: 6 characters, no I or O. */
function groupCode() {
  const A = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `GRP-${Array.from(crypto.randomBytes(6), (b) => A[b % A.length]).join('')}`;
}

/** Pure release rule. `g` is a consolidation_groups row. */
function nextStatus(g, now = new Date()) {
  if (!OPEN.includes(g.status)) return g.status;
  const allIn = g.expected_parcel_count > 0 && g.arrived_parcel_count >= g.expected_parcel_count;
  const windowOver = new Date(g.merge_window_until) <= now;
  if (allIn && windowOver) return 'READY_FOR_REPACK';
  if (new Date(g.max_sla_deadline) <= now) return 'EXCEPTION_HOLD';
  return windowOver ? 'WAITING_PARCELS' : 'COLLECTING';
}

async function setStatus(client, g, status) {
  if (status === g.status) return g;
  // Releasing a group locks its carrier: no further order can merge into it.
  const { rows } = await client.query(
    `UPDATE consolidation_groups SET status = $3::text, carrier_locked = carrier_locked OR $3::text = 'READY_FOR_REPACK', version = version + 1
      WHERE id = $1 AND version = $2 RETURNING *`, [g.id, g.version, status]);
  if (!rows.length) throw err('ERP_CONCURRENT_UPDATE', `group ${g.group_code} changed concurrently; retry`);
  return rows[0];
}

/** Lock a group and apply the release rule (evaluateAndReleaseGroup). */
async function advance(client, groupId, now = new Date()) {
  const { rows } = await client.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId]);
  if (!rows.length) throw err('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
  return setStatus(client, rows[0], nextStatus(rows[0], now));
}

/** Scheduled job: release groups whose window has passed, hold overdue ones. Skips groups another worker holds. */
async function sweep(client, now = new Date(), limit = 200) {
  const { rows } = await client.query(
    `SELECT * FROM consolidation_groups
      WHERE status = ANY($1) AND (merge_window_until <= $2 OR max_sla_deadline <= $2)
      ORDER BY max_sla_deadline LIMIT $3 FOR UPDATE SKIP LOCKED`, [OPEN, now, limit]);
  const moved = [];
  for (const g of rows) {
    const next = nextStatus(g, now);
    if (next !== g.status) {
      const u = await setStatus(client, g, next);
      moved.push({ group_id: g.id, group_code: g.group_code, customer_id: g.customer_id, from: g.status, to: u.status,
        expected_parcel_count: g.expected_parcel_count, arrived_parcel_count: g.arrived_parcel_count });
    }
  }
  return moved;
}

/**
 * Dual-mode assignment of a paid order (see header). Idempotent per order: a retry returns the group the order already
 * joined, without counting its parcels twice. Concurrent checkouts for one address end up in one group (unique index
 * on open, unlocked groups + retry).
 */
async function joinGroup(client, { orderId, customerId, address, expectedParcels, shippingPaidGbp = 0, itemWeightKg = null,
  mergeWindowHours = DEFAULT_WINDOW_HOURS, extendHours = DEFAULT_EXTEND_HOURS, slaDays = DEFAULT_SLA_DAYS, now = new Date() }) {
  if (!orderId || !customerId) throw err('ERP_BAD_INPUT', 'orderId and customerId are required', 400);
  const parcels = Number(expectedParcels);
  if (!Number.isInteger(parcels) || parcels < 1) throw err('ERP_BAD_INPUT', 'expectedParcels must be a positive integer', 400);
  if (!(mergeWindowHours > 0) || !(extendHours >= 0) || !(slaDays * 24 >= mergeWindowHours)) throw err('ERP_BAD_INPUT', 'merge window must be positive and end before the SLA', 400);
  scaled(shippingPaidGbp, 2, 'shippingPaidGbp');
  if (itemWeightKg != null) scaled(itemWeightKg, 3, 'itemWeightKg');
  const fingerprint = addressFingerprint(address);

  await lockKey(client, `erp-order:${orderId}`);
  const linked = await client.query(
    'SELECT g.* FROM order_logistics o JOIN consolidation_groups g ON g.id = o.consolidation_group_id WHERE o.order_id = $1', [orderId]);
  if (linked.rows.length) return { group: linked.rows[0], joined: false, merged: false };

  let group = null; let merged = false;
  for (let attempt = 0; attempt < 5 && !group; attempt++) {
    const open = await client.query(
      `SELECT * FROM consolidation_groups WHERE customer_id = $1 AND address_fingerprint = $2
          AND status = ANY($3) AND NOT carrier_locked FOR UPDATE`, [customerId, fingerprint, OPEN]);
    if (open.rows.length) {
      const g = open.rows[0];
      if (new Date(g.max_sla_deadline) > now) {
        const from = Math.max(new Date(g.merge_window_until).getTime(), now.getTime());
        const extended = new Date(Math.min(from + extendHours * 3600e3, new Date(g.max_sla_deadline).getTime()));
        group = (await client.query(
          `UPDATE consolidation_groups
              SET expected_parcel_count = expected_parcel_count + $2, merge_window_until = $3::timestamptz,
                  status = CASE WHEN $3::timestamptz > $4::timestamptz THEN 'COLLECTING' ELSE status END, version = version + 1
            WHERE id = $1 RETURNING *`, [g.id, parcels, extended, now])).rows[0];
        merged = true;
        break;
      }
      await setStatus(client, g, nextStatus(g, now)); // past its SLA: close it (held or released), then open a new group
    }
    const windowEnd = new Date(now.getTime() + mergeWindowHours * 3600e3);
    const sla = new Date(now.getTime() + slaDays * 86400e3);
    const ins = await client.query(
      `INSERT INTO consolidation_groups (group_code, customer_id, destination_country, address_fingerprint, expected_parcel_count, merge_window_until, max_sla_deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING RETURNING *`,
      [groupCode(), customerId, String(address.country_code).toUpperCase(), fingerprint, parcels, windowEnd, sla]);
    group = ins.rows[0] || null; // null: a concurrent checkout opened it first (or a code collision) → look again
  }
  if (!group) throw err('ERP_CONCURRENT_UPDATE', 'could not open a consolidation group; retry');

  await client.query(
    `INSERT INTO order_logistics (order_id, consolidation_group_id, shipping_paid_gbp, item_weight_kg) VALUES ($1, $2, $3, $4)
     ON CONFLICT (order_id) DO UPDATE SET consolidation_group_id = EXCLUDED.consolidation_group_id,
       shipping_paid_gbp = EXCLUDED.shipping_paid_gbp, item_weight_kg = EXCLUDED.item_weight_kg`,
    [orderId, group.id, String(shippingPaidGbp), itemWeightKg == null ? null : String(itemWeightKg)]);
  return { group, joined: true, merged };
}

/** Record a supplier parcel (China domestic tracking number) for an order that joined a group. Idempotent per tracking number. */
async function registerParcel(client, { orderId, cnTrackingNo, supplierPlatform, cogsCnh, fxCnhToGbp }) {
  const tracking = String(cnTrackingNo || '').trim();
  const link = await client.query('SELECT consolidation_group_id FROM order_logistics WHERE order_id = $1', [orderId]);
  if (!link.rows.length || !link.rows[0].consolidation_group_id) throw err('ERP_ORDER_NOT_GROUPED', 'join the order to a consolidation group first', 409);
  const ins = await client.query(
    `INSERT INTO inbound_supplier_parcels (order_id, consolidation_group_id, cn_tracking_no, supplier_platform, cogs_cnh, fx_cnh_to_gbp, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'IN_TRANSIT_CN') ON CONFLICT (cn_tracking_no) DO NOTHING RETURNING *`,
    [orderId, link.rows[0].consolidation_group_id, tracking, supplierPlatform, String(cogsCnh), fxCnhToGbp == null ? null : String(fxCnhToGbp)]);
  if (ins.rows.length) return { parcel: ins.rows[0], duplicate: false };
  const existing = (await client.query('SELECT * FROM inbound_supplier_parcels WHERE cn_tracking_no = $1', [tracking])).rows[0];
  if (existing.order_id !== orderId) throw err('ERP_TRACKING_CONFLICT', `tracking number ${tracking} already belongs to another order`);
  return { parcel: existing, duplicate: true };
}

/** Warehouse scan: mark the parcel ARRIVED_WAREHOUSE with its weight and size, count it once, and evaluate its group. */
async function recordArrival(client, { cnTrackingNo, weightKg, l, w, h, now = new Date() }) {
  const tracking = String(cnTrackingNo || '').trim();
  for (const [k, v] of Object.entries({ weightKg, l, w, h })) if (!(Number(v) > 0)) throw err('ERP_BAD_INPUT', `measured ${k} is required`, 400);
  const upd = await client.query(
    `UPDATE inbound_supplier_parcels SET raw_weight_kg = $2, raw_l_cm = $3, raw_w_cm = $4, raw_h_cm = $5, status = 'ARRIVED_WAREHOUSE'
      WHERE cn_tracking_no = $1 AND status IN ('AWAITING_SUPPLIER_DISPATCH', 'IN_TRANSIT_CN') RETURNING *`,
    [tracking, String(weightKg), String(l), String(w), String(h)]);
  if (!upd.rows.length) {
    const existing = (await client.query('SELECT * FROM inbound_supplier_parcels WHERE cn_tracking_no = $1', [tracking])).rows[0];
    if (!existing) throw err('ERP_PARCEL_UNKNOWN', `no parcel with tracking number ${tracking}: hold it as an unidentified arrival`, 404);
    return { parcel: existing, duplicate: true };
  }
  const parcel = upd.rows[0];
  let group = null;
  if (parcel.consolidation_group_id) {
    await client.query('UPDATE consolidation_groups SET arrived_parcel_count = arrived_parcel_count + 1, version = version + 1 WHERE id = $1', [parcel.consolidation_group_id]);
    group = await advance(client, parcel.consolidation_group_id, now);
  }
  return { parcel, group, duplicate: false };
}

/**
 * Pack a READY_FOR_REPACK group into one outbound box: price it on the active rate card, check the carton and branded
 * inserts are in stock (decremented at dispatch), lock the carrier, mark parcels CONSOLIDATED and split the GBP cost over the group's orders by weight.
 * Idempotent: packing an already packed group returns the existing package.
 */
async function packGroup(client, { groupId, carrierCode, serviceCode, packagingSku, warehouseCode = 'SFC-Y7422', dims, actualWeightKg, fxUsdToGbp, includeCard = true, includeSticker = true }) {
  const g = (await client.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
  if (!g) throw err('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
  const packed = await client.query('SELECT * FROM outbound_packages WHERE consolidation_group_id = $1', [groupId]);
  if (packed.rows.length) return { package: packed.rows[0], duplicate: true };
  if (g.status !== 'READY_FOR_REPACK') throw err('ERP_GROUP_NOT_READY', `group ${g.group_code} is ${g.status}, not READY_FOR_REPACK`);

  const card = (await client.query(
    'SELECT * FROM shipping_rate_cards WHERE carrier_code = $1 AND service_code = $2 AND destination_country = $3 AND active',
    [carrierCode, serviceCode, g.destination_country])).rows[0];
  if (!card) throw err('ERP_NO_RATE_CARD', `no active ${carrierCode}/${serviceCode} rate card for ${g.destination_country}`);
  const parcels = (await client.query(
    "SELECT * FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status IN ('ARRIVED_WAREHOUSE', 'MEASURED') ORDER BY created_at, id", [groupId])).rows;
  if (!parcels.length) throw err('ERP_NO_PARCELS', `group ${g.group_code} has no arrived parcels`);

  // Stock is checked (and locked) now, and decremented when the box is dispatched (markDispatched).
  const pack = await require('../services/shipping/repackAndVolumetricEngine').reservePackaging(client, { cartonSku: packagingSku, warehouseCode, actualWeightKg, includeCard, includeSticker });

  const q = quotePackage({ card, dims, actualWeightKg, parcelCount: parcels.length, packagingCostUsd: pack.packaging_cost_usd, fxUsdToGbp });
  const pkg = (await client.query(
    `INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, packaging_sku, packaging_warehouse_code,
       final_l_cm, final_w_cm, final_h_cm, actual_weight_kg, volumetric_divisor, volumetric_weight_kg, chargeable_weight_kg,
       shipping_cost_usd, repack_total_fee_usd, packaging_cost_usd, fx_usd_to_gbp, total_logistics_cost_gbp, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'PACKED') RETURNING *`,
    [groupId, carrierCode, serviceCode, packagingSku, warehouseCode, String(dims.l), String(dims.w), String(dims.h), q.actual_weight_kg,
      q.volumetric_divisor, q.volumetric_weight_kg, q.chargeable_weight_kg, q.shipping_cost_usd, q.repack_total_fee_usd,
      q.packaging_cost_usd, q.fx_usd_to_gbp, q.total_logistics_cost_gbp])).rows[0];
  await require('../services/shipping/repackAndVolumetricEngine').recordPackageMaterials(client, pkg.id, warehouseCode, pack.materials);
  await client.query("UPDATE inbound_supplier_parcels SET status = 'CONSOLIDATED' WHERE id = ANY($1::uuid[])", [parcels.map((p) => p.id)]);

  const allocations = await allocateGroupCost(client, groupId, q.total_logistics_cost_gbp);

  return { package: pkg, quote: q, allocations, materials: pack.materials, warnings: pack.warnings, duplicate: false };
}

/**
 * Split a group's total logistics cost (GBP) over its orders, in whole pennies that add up exactly, proportionally to
 * each order's item weight: the measured weight of its parcels when every order has one, otherwise the declared item
 * weight (order_logistics.item_weight_kg) when every order has that, otherwise evenly. Ordered by order id, so a
 * leftover penny always goes to the same order on a replay. Writes order_logistics.allocated_logistics_cost_gbp.
 */
async function allocateGroupCost(client, groupId, totalGbp) {
  const orders = (await client.query('SELECT order_id, item_weight_kg FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [groupId])).rows;
  if (!orders.length) throw err('ERP_NO_ORDERS', 'no orders in this group', 409);
  const measured = new Map(orders.map((o) => [o.order_id, 0n]));
  const parcels = (await client.query(
    "SELECT order_id, raw_weight_kg FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status NOT IN ('CANCELLED', 'RETURNED_TO_SUPPLIER')", [groupId])).rows;
  for (const p of parcels) if (measured.has(p.order_id) && p.raw_weight_kg != null) measured.set(p.order_id, measured.get(p.order_id) + scaled(p.raw_weight_kg, 3));
  let basis = 'MEASURED_PARCEL_WEIGHT';
  let weights = orders.map((o) => measured.get(o.order_id));
  if (weights.some((x) => x === 0n)) {
    if (orders.every((o) => o.item_weight_kg != null && scaled(o.item_weight_kg, 3) > 0n)) { basis = 'DECLARED_ITEM_WEIGHT'; weights = orders.map((o) => scaled(o.item_weight_kg, 3)); }
    else { basis = 'EVEN'; weights = orders.map(() => 0n); }
  }
  const allocations = allocatePence(totalGbp, orders.map((o, i) => ({ order_id: o.order_id, basis: fixed(weights[i], 3) })));
  for (const a of allocations) await client.query('UPDATE order_logistics SET allocated_logistics_cost_gbp = $2 WHERE order_id = $1', [a.order_id, a.amount_gbp]);
  return allocations.map((a) => ({ ...a, basis_type: basis }));
}

/** The carrier accepted the box: store its references and close the group. Idempotent for the same tracking number. */
async function markDispatched(client, { groupId, carrierOrderId, trackingNo }) {
  const g = (await client.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
  if (!g) throw err('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
  const pkg = (await client.query('SELECT * FROM outbound_packages WHERE consolidation_group_id = $1 FOR UPDATE', [groupId])).rows[0];
  if (!pkg) throw err('ERP_GROUP_NOT_PACKED', `group ${g.group_code} has not been packed`);
  if (g.status === 'DISPATCHED') {
    if (pkg.international_tracking_no === trackingNo) return { group: g, package: pkg, duplicate: true };
    throw err('ERP_ALREADY_DISPATCHED', `group ${g.group_code} was dispatched with another tracking number`);
  }
  if (g.status !== 'READY_FOR_REPACK' || pkg.status !== 'PACKED') throw err('ERP_GROUP_NOT_READY', `group ${g.group_code} cannot be dispatched from ${g.status}/${pkg.status}`);
  const updated = (await client.query(
    "UPDATE outbound_packages SET carrier_order_id = $2, international_tracking_no = $3, status = 'HANDED_TO_CARRIER' WHERE id = $1 RETURNING *",
    [pkg.id, carrierOrderId, trackingNo])).rows[0];
  // The box has left: decrement its packaging stock now (alerts are returned, to be sent after the commit).
  const stock = await require('../services/shipping/repackAndVolumetricEngine').consumePackagingOnDispatch(client, pkg.id);
  return { group: await setStatus(client, g, 'DISPATCHED'), package: updated, materials_consumed: stock.consumed, stock_alerts: stock.alerts, duplicate: false };
}

module.exports = { addressFingerprint, groupCode, nextStatus, advance, sweep, joinGroup, registerParcel, recordArrival, packGroup, allocateGroupCost, markDispatched, OPEN };
