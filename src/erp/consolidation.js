// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Consolidation groups: every order a customer places for one address within the merge window shares one
   outbound box. Lifecycle:
     joinGroup (per paid order) → registerParcel (per supplier parcel) → recordArrival (warehouse scan)
     → advance / sweep (status rules below) → packGroup (cost, stock, allocation) → markDispatched.
   Status rules (nextStatus):
     COLLECTING      → window closed (or carrier locked): READY_FOR_REPACK if every parcel arrived, else WAITING_PARCELS
     WAITING_PARCELS → READY_FOR_REPACK when every expected parcel arrived
     COLLECTING / WAITING_PARCELS past max_sla_deadline with parcels missing → EXCEPTION_HOLD (a person decides)
   Every function takes a pg client that is already inside a transaction (pg.tx) and is safe to retry. */
'use strict';
const crypto = require('crypto');
const { allocatePence, quotePackage, scaled, fixed } = require('./calc');

const OPEN = ['COLLECTING', 'WAITING_PARCELS'];
const err = (code, message, status = 409) => Object.assign(new Error(message), { code, status });
const lockKey = (client, key) => client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);

/** SHA-256 of the normalised delivery address (recipient included: two recipients are never merged). */
function addressFingerprint(a) {
  const norm = (v) => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[\s,.;#-]+/g, ' ').trim();
  const country = String(a.country_code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw err('ERP_BAD_ADDRESS', 'address.country_code is required', 400);
  const parts = [country, String(a.postal_code || '').toUpperCase().replace(/\s+/g, ''), norm(a.city), norm(a.state), norm(a.line1), norm(a.line2), norm(a.name)];
  return crypto.createHash('sha256').update(parts.join('\u001f')).digest('hex');
}

function groupCode() {
  const A = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O
  return `GRP-${Array.from(crypto.randomBytes(8), (b) => A[b % A.length]).join('')}`;
}

/** Pure status rule. `g` is a consolidation_groups row. */
function nextStatus(g, now = new Date()) {
  if (!OPEN.includes(g.status)) return g.status;
  const allIn = g.expected_parcel_count > 0 && g.arrived_parcel_count >= g.expected_parcel_count;
  if (g.status === 'COLLECTING') {
    if (new Date(g.merge_window_until) > now && !g.carrier_locked) return 'COLLECTING';
    if (allIn) return 'READY_FOR_REPACK';
  } else if (allIn) return 'READY_FOR_REPACK';
  return new Date(g.max_sla_deadline) <= now ? 'EXCEPTION_HOLD' : 'WAITING_PARCELS';
}

async function setStatus(client, g, status) {
  if (status === g.status) return g;
  const { rows } = await client.query(
    'UPDATE consolidation_groups SET status = $3, version = version + 1 WHERE id = $1 AND version = $2 RETURNING *', [g.id, g.version, status]);
  if (!rows.length) throw err('ERP_CONCURRENT_UPDATE', `group ${g.group_code} changed concurrently; retry`);
  return rows[0];
}

/** Lock a group and apply the status rule. */
async function advance(client, groupId, now = new Date()) {
  const { rows } = await client.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId]);
  if (!rows.length) throw err('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
  return setStatus(client, rows[0], nextStatus(rows[0], now));
}

/** Scheduled job: move groups whose window or SLA has passed. Skips groups another worker holds. */
async function sweep(client, now = new Date(), limit = 200) {
  const { rows } = await client.query(
    `SELECT * FROM consolidation_groups
      WHERE status = ANY($1) AND (merge_window_until <= $2 OR max_sla_deadline <= $2 OR carrier_locked)
      ORDER BY max_sla_deadline LIMIT $3 FOR UPDATE SKIP LOCKED`, [OPEN, now, limit]);
  const moved = [];
  for (const g of rows) {
    const next = nextStatus(g, now);
    if (next !== g.status) moved.push({ group_code: g.group_code, from: g.status, to: (await setStatus(client, g, next)).status });
  }
  return moved;
}

/**
 * Put a paid order into the customer's COLLECTING group for this address, or open a new group.
 * Idempotent per order: a retry returns the group the order already joined, without counting its parcels twice.
 */
async function joinGroup(client, { orderId, customerId, address, expectedParcels, shippingPaidGbp = 0, mergeWindowHours = 72, slaDays = 10, now = new Date() }) {
  if (!orderId || !customerId) throw err('ERP_BAD_INPUT', 'orderId and customerId are required', 400);
  const parcels = Number(expectedParcels);
  if (!Number.isInteger(parcels) || parcels < 1) throw err('ERP_BAD_INPUT', 'expectedParcels must be a positive integer', 400);
  if (!(mergeWindowHours > 0) || !(slaDays * 24 >= mergeWindowHours)) throw err('ERP_BAD_INPUT', 'merge window must be positive and end before the SLA', 400);
  scaled(shippingPaidGbp, 2, 'shippingPaidGbp');
  const fingerprint = addressFingerprint(address);

  await lockKey(client, `erp-order:${orderId}`);
  const linked = await client.query(
    'SELECT g.* FROM order_logistics o JOIN consolidation_groups g ON g.id = o.consolidation_group_id WHERE o.order_id = $1', [orderId]);
  if (linked.rows.length) return { group: linked.rows[0], joined: false };

  let group = null;
  for (let attempt = 0; attempt < 5 && !group; attempt++) {
    const open = await client.query(
      "SELECT * FROM consolidation_groups WHERE customer_id = $1 AND address_fingerprint = $2 AND status = 'COLLECTING' FOR UPDATE",
      [customerId, fingerprint]);
    if (open.rows.length) {
      const g = open.rows[0];
      if (nextStatus(g, now) === 'COLLECTING') {
        group = (await client.query(
          'UPDATE consolidation_groups SET expected_parcel_count = expected_parcel_count + $2, version = version + 1 WHERE id = $1 RETURNING *',
          [g.id, parcels])).rows[0];
        break;
      }
      await setStatus(client, g, nextStatus(g, now)); // window over: close it, then open a new group below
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
    `INSERT INTO order_logistics (order_id, consolidation_group_id, shipping_paid_gbp) VALUES ($1, $2, $3)
     ON CONFLICT (order_id) DO UPDATE SET consolidation_group_id = EXCLUDED.consolidation_group_id, shipping_paid_gbp = EXCLUDED.shipping_paid_gbp`,
    [orderId, group.id, String(shippingPaidGbp)]);
  return { group, joined: true };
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

/** Warehouse scan: weigh and measure a parcel, count it as arrived once, and move its group on. */
async function recordArrival(client, { cnTrackingNo, weightKg, l, w, h, now = new Date() }) {
  const tracking = String(cnTrackingNo || '').trim();
  const upd = await client.query(
    `UPDATE inbound_supplier_parcels SET raw_weight_kg = $2, raw_l_cm = $3, raw_w_cm = $4, raw_h_cm = $5, status = 'MEASURED'
      WHERE cn_tracking_no = $1 AND status IN ('AWAITING_SUPPLIER_DISPATCH', 'IN_TRANSIT_CN', 'ARRIVED_WAREHOUSE') RETURNING *`,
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
 * Pack a READY_FOR_REPACK group into one outbound box: price it on the active rate card, take one packaging unit
 * from stock, lock the carrier, mark parcels CONSOLIDATED and split the GBP cost over the group's orders by weight.
 * Idempotent: packing an already packed group returns the existing package.
 */
async function packGroup(client, { groupId, carrierCode, serviceCode, packagingSku, warehouseCode = 'SFC-Y7422', dims, actualWeightKg, fxUsdToGbp }) {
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
    "SELECT * FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status = 'MEASURED' ORDER BY created_at, id", [groupId])).rows;
  if (!parcels.length) throw err('ERP_NO_PARCELS', `group ${g.group_code} has no measured parcels`);

  const stock = (await client.query(
    `UPDATE packaging_materials_inventory SET stock_qty = stock_qty - 1
      WHERE sku = $1 AND warehouse_code = $2 AND stock_qty >= 1 AND max_weight_kg >= $3 RETURNING *`,
    [packagingSku, warehouseCode, String(actualWeightKg)])).rows[0];
  if (!stock) {
    const pk = (await client.query('SELECT stock_qty, max_weight_kg FROM packaging_materials_inventory WHERE sku = $1 AND warehouse_code = $2', [packagingSku, warehouseCode])).rows[0];
    if (!pk) throw err('ERP_PACKAGING_UNKNOWN', `packaging ${packagingSku} is not stocked at ${warehouseCode}`);
    throw pk.stock_qty < 1 ? err('ERP_PACKAGING_OUT_OF_STOCK', `${packagingSku} is out of stock at ${warehouseCode}`)
      : err('ERP_PACKAGING_TOO_SMALL', `${packagingSku} holds at most ${pk.max_weight_kg} kg`);
  }

  const q = quotePackage({ card, dims, actualWeightKg, parcelCount: parcels.length, packagingCostUsd: stock.unit_cost_usd, fxUsdToGbp });
  const pkg = (await client.query(
    `INSERT INTO outbound_packages (consolidation_group_id, carrier_code, service_code, packaging_sku, packaging_warehouse_code,
       final_l_cm, final_w_cm, final_h_cm, actual_weight_kg, volumetric_divisor, volumetric_weight_kg, chargeable_weight_kg,
       shipping_cost_usd, repack_total_fee_usd, packaging_cost_usd, fx_usd_to_gbp, total_logistics_cost_gbp, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'PACKED') RETURNING *`,
    [groupId, carrierCode, serviceCode, packagingSku, warehouseCode, String(dims.l), String(dims.w), String(dims.h), q.actual_weight_kg,
      q.volumetric_divisor, q.volumetric_weight_kg, q.chargeable_weight_kg, q.shipping_cost_usd, q.repack_total_fee_usd,
      q.packaging_cost_usd, q.fx_usd_to_gbp, q.total_logistics_cost_gbp])).rows[0];
  await client.query("UPDATE inbound_supplier_parcels SET status = 'CONSOLIDATED' WHERE id = ANY($1::uuid[])", [parcels.map((p) => p.id)]);
  await client.query('UPDATE consolidation_groups SET carrier_locked = true, version = version + 1 WHERE id = $1', [groupId]);

  // Split the cost over the group's orders by the weight their parcels brought in (ordered by order id, so a
  // leftover penny always goes to the same order on a replay).
  const orders = (await client.query('SELECT order_id FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [groupId])).rows;
  const grams = new Map(orders.map((o) => [o.order_id, 0n]));
  for (const p of parcels) if (grams.has(p.order_id)) grams.set(p.order_id, grams.get(p.order_id) + scaled(p.raw_weight_kg, 3));
  const allocations = allocatePence(q.total_logistics_cost_gbp, orders.map((o) => ({ order_id: o.order_id, basis: fixed(grams.get(o.order_id), 3) })));
  for (const a of allocations) await client.query('UPDATE order_logistics SET allocated_logistics_cost_gbp = $2 WHERE order_id = $1', [a.order_id, a.amount_gbp]);

  return { package: pkg, quote: q, allocations, low_stock: stock.stock_qty <= stock.low_stock_threshold, stock_left: stock.stock_qty, duplicate: false };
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
  return { group: await setStatus(client, g, 'DISPATCHED'), package: updated, duplicate: false };
}

module.exports = { addressFingerprint, nextStatus, advance, sweep, joinGroup, registerParcel, recordArrival, packGroup, markDispatched };
