// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Carrier gateway: SFC (SendFromChina, customer Y7422) primary, 4PX fallback. Adapters in ./adapters.js.

     submitAdvanceShippingNotice(parcel)    pre-register a Taobao / 1688 / TaoWorld domestic tracking number with the
                                            warehouse under Y7422, labelled with the group's receiver tag.
     dispatchConsolidatedDdpOrder(groupId)  one DDP order per released group: every inbound tracking number to
                                            consolidate, VAS (strip supplier packaging and invoices, KINAN carton +
                                            thank-you card), customs (UK EORI / EU IOSS, HS codes, declared values),
                                            recipient.
     processWarehouseDispatchAndPostLedger  the warehouse shipped the box: pack record, cost allocation + shipping
                                            margin, logistics expense, packaging stock, DISPATCHED — one transaction.

   Exactly-once: each outbound call is claimed in carrier_requests BEFORE the HTTP call and closed after it, under a
   row lock on the group (DDP) or parcel (ASN). A carrier's own duplicate check on our reference (group code / domestic
   tracking number) is the second line of defence if the process dies between the call and the commit.

   Carrier choice: the first accepted ASN of a group pins its carrier (the parcels physically go to that warehouse);
   later ASNs and the DDP order use the pinned carrier, without fallback. Only an unpinned group falls back from SFC to
   4PX, and only on a retryable failure (outage, timeout, not configured), never on a rejection.

   Mode: CARRIER_MOCK_MODE (default on) → no network, MOCK rows. MOCK and LIVE rows never satisfy each other.
   Nothing here is called by the running shop yet (owner approval required to wire checkout / admin / workers). */
'use strict';
const crypto = require('crypto');
const erp = require('../../../erp/pg');
const G = require('../../../erp/consolidation');
const { scaled, fixed } = require('../../../erp/calc');
const { adapterFor, mode, CarrierError } = require('./adapters');

const fail = (code, message, status = 409, details) => Object.assign(new Error(message), { code, status, ...(details ? { details } : {}) });
const sha256 = (v) => crypto.createHash('sha256').update(typeof v === 'string' ? v : JSON.stringify(v)).digest('hex');
const CARRIERS = ['SFC', '4PX'];
const PACKAGING_WAREHOUSE = () => process.env.ERP_PACKAGING_WAREHOUSE || 'SFC-Y7422';
// EU member states (same list as services/money/taxes.js EU_VAT; kept here so this module does not load the shop database).
const EU = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']);

// ---------------------------------------------------------------------------------------------------------------
// Pure builders
// ---------------------------------------------------------------------------------------------------------------

/** Customs identifiers for the destination: UK_EORI_NUMBER for GB, EU_IOSS_NUMBER for the EU, none elsewhere. */
function customsIdsFor(country, env = process.env) {
  const cc = String(country || '').toUpperCase();
  if (cc === 'GB') {
    const eori = String(env.UK_EORI_NUMBER || '').trim().toUpperCase();
    if (!eori) throw fail('CARRIER_CUSTOMS_ID_MISSING', 'UK_EORI_NUMBER is required to ship DDP to GB', 422);
    if (!/^GB\d{12}(\d{3})?$/.test(eori)) throw fail('CARRIER_CUSTOMS_ID_INVALID', 'UK_EORI_NUMBER must look like GB + 12 (or 15) digits', 422);
    return { uk_eori_number: eori };
  }
  if (EU.has(cc)) {
    const ioss = String(env.EU_IOSS_NUMBER || '').trim().toUpperCase();
    if (!ioss) throw fail('CARRIER_CUSTOMS_ID_MISSING', `EU_IOSS_NUMBER is required to ship DDP to ${cc}`, 422);
    if (!/^IM\d{10}$/.test(ioss)) throw fail('CARRIER_CUSTOMS_ID_INVALID', 'EU_IOSS_NUMBER must look like IM + 10 digits', 422);
    return { eu_ioss_number: ioss };
  }
  return {};
}

/** HS code as digits (6–10). Line → listing → category default (services/shipping/nss.js CUSTOMS) → generic household goods. */
function hsCodeOf(line, listing, categoryTable = null) {
  const raw = line.hs_code || (listing && listing.hs_code) || (categoryTable && listing && categoryTable[listing.category] && categoryTable[listing.category][0])
    || (categoryTable && categoryTable.other && categoryTable.other[0]) || '392690';
  const digits = String(raw).replace(/\D/g, '');
  if (!/^\d{6,10}$/.test(digits)) throw fail('CARRIER_BAD_HS_CODE', `HS code "${raw}" for ${line.listing_id || line.title || 'a line'} is not 6–10 digits`, 422);
  return digits;
}

/** Recipient from the shop order's shipping address. */
function recipientOf(order, email = null) {
  const a = order.shipping_address || {};
  const r = {
    name: String(a.name || '').trim().slice(0, 100), phone: String(a.phone || '').trim().slice(0, 30), email: email || null,
    line1: String(a.line1 || '').trim().slice(0, 200), line2: String(a.line2 || '').trim().slice(0, 200) || null,
    city: String(a.city || '').trim().slice(0, 80), state: String(a.state || '').trim().slice(0, 40) || null,
    postal_code: String(a.postal_code || '').trim().slice(0, 20), country_code: String(a.country_code || a.country || '').trim().toUpperCase()
  };
  const missing = ['name', 'line1', 'city', 'postal_code', 'country_code', 'phone'].filter((k) => !r[k]);
  if (missing.length) throw fail('CARRIER_RECIPIENT_INCOMPLETE', `order ${order.id}: recipient ${missing.join(', ')} missing`, 422);
  return r;
}

/**
 * The carrier-neutral DDP order for one group. Pure.
 * orders: shop order documents (all with the same address fingerprint, guaranteed by the group).
 * resolveLine(line) → { hs_code } per order line.
 */
function buildDdpOrder({ group, parcels, orders, serviceCode, packagingSku, inserts = [], customerCode, customsIds, resolveLine, email = null }) {
  if (!parcels.length) throw fail('ERP_NO_PARCELS', `group ${group.group_code} has no arrived parcels`);
  const recipient = recipientOf(orders[0], email);
  if (recipient.country_code !== group.destination_country) throw fail('CARRIER_DESTINATION_MISMATCH', `group ${group.group_code} ships to ${group.destination_country}, order address is ${recipient.country_code}`);
  const currencies = new Set(orders.map((o) => String(o.currency || '').toUpperCase()));
  if (currencies.size !== 1 || [...currencies][0].length !== 3) throw fail('CARRIER_MIXED_CURRENCY', `group ${group.group_code}: orders must share one currency (got ${[...currencies].join(', ') || 'none'})`, 422);
  const currency = [...currencies][0];
  const lines = []; let total = 0n;
  for (const o of orders) {
    for (const l of o.lines || []) {
      const qty = Number(l.qty || 1);
      if (!Number.isInteger(qty) || qty < 1) throw fail('CARRIER_BAD_LINE', `order ${o.id}: quantity must be a whole number`, 422);
      const unit = scaled(String(l.price ?? l.unit_price ?? 0), 2, 'price');
      if (unit <= 0n) throw fail('CARRIER_BAD_LINE', `order ${o.id}: a line has no declared value`, 422);
      total += unit * BigInt(qty);
      const description = String(l.customs_description || l.title || 'Goods').replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Goods';
      lines.push({ order_id: o.id, description, hs_code: resolveLine(l).hs_code, qty, unit_value: fixed(unit, 2), currency, origin_country: 'CN' });
    }
  }
  if (!lines.length) throw fail('CARRIER_BAD_LINE', `group ${group.group_code}: orders have no lines to declare`, 422);
  return {
    reference: group.group_code,
    customer_code: customerCode,
    service_code: serviceCode,
    incoterm: 'DDP',
    receiver_tag: `${process.env.ERP_WAREHOUSE_RECEIVER_PREFIX || 'KINAN-Y7422'} #${group.group_code}`,
    inbound_tracking_numbers: parcels.map((p) => p.cn_tracking_no),
    vas: { removeSupplierPackaging: true, removeSupplierInvoices: true, packagingSku, inserts },
    recipient,
    customs: { destination_country: group.destination_country, ...customsIds, currency, total_value: fixed(total, 2), lines }
  };
}

/** What is stored in carrier_requests: everything except the recipient (privacy). */
function summaryOf(order, extra = {}) {
  const { recipient, ...rest } = order;
  return { ...rest, recipient_country: recipient ? recipient.country_code : undefined, ...extra };
}

// ---------------------------------------------------------------------------------------------------------------
// Request bookkeeping (carrier_requests)
// ---------------------------------------------------------------------------------------------------------------

/** Claim a request key before calling the carrier. Returns { accepted } for a request already done. */
async function claim(client, { key, kind, carrier, mode: m, groupId = null, cnTrackingNo = null, requestSha, summary }) {
  const row = (await client.query('SELECT * FROM carrier_requests WHERE idempotency_key = $1 FOR UPDATE', [key])).rows[0];
  if (row && row.status === 'ACCEPTED') return { accepted: row };
  if (row && row.status === 'SUBMITTING' && (await client.query("SELECT $1::timestamptz > now() - interval '2 minutes' AS fresh", [row.updated_at])).rows[0].fresh) {
    throw fail('CARRIER_IN_PROGRESS', `${kind} ${key} is being submitted right now; retry in a few minutes`, 409);
  }
  if (!row) {
    const ins = await client.query(
      `INSERT INTO carrier_requests (idempotency_key, kind, carrier_code, mode, consolidation_group_id, cn_tracking_no, request_sha256, request_summary, status, attempts)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'SUBMITTING', 1) ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
      [key, kind, carrier, m, groupId, cnTrackingNo, requestSha, summary]);
    if (!ins.rows.length) throw fail('CARRIER_IN_PROGRESS', `${kind} ${key} is being submitted right now; retry in a few minutes`, 409);
    return { claimed: true };
  }
  await client.query(
    `UPDATE carrier_requests SET status = 'SUBMITTING', attempts = attempts + 1, carrier_code = $2, request_sha256 = $3, request_summary = $4, error = NULL
      WHERE idempotency_key = $1`, [key, carrier, requestSha, summary]);
  return { claimed: true };
}

async function finish(key, { carrier, reference = null, error = null, summary = null }) {
  return erp.tx(async (c) => (await c.query(
    `UPDATE carrier_requests SET status = $2, carrier_code = $3, carrier_reference = $4, response = $5, error = $6,
            request_summary = COALESCE($7, request_summary)
      WHERE idempotency_key = $1 RETURNING *`,
    [key, reference ? 'ACCEPTED' : 'FAILED', carrier, reference, reference ? { reference } : null, error, summary])).rows[0]);
}

/** Try each carrier in order; fall back only on retryable failures. */
async function callCarriers(plans, fn) {
  const attempts = [];
  for (const plan of plans) {
    try {
      const out = await fn(adapterFor(plan.carrier), plan);
      return { plan, out, attempts };
    } catch (e) {
      attempts.push({ carrier: plan.carrier, code: e.code || 'ERROR', error: e.message });
      if (!(e instanceof CarrierError && e.retryable)) break;
    }
  }
  return { attempts };
}

async function pinnedCarrier(client, groupId, m) {
  const rows = (await client.query(
    `SELECT DISTINCT carrier_code FROM carrier_requests r JOIN inbound_supplier_parcels p ON p.cn_tracking_no = r.cn_tracking_no
      WHERE r.kind = 'ASN' AND r.status = 'ACCEPTED' AND r.mode = $2 AND p.consolidation_group_id = $1`, [groupId, m])).rows;
  if (rows.length > 1) throw fail('CARRIER_SPLIT_GROUP', 'parcels of this group were announced to different carriers: consolidate by hand');
  return rows[0] ? rows[0].carrier_code : null;
}

function candidates(pinned, requested) {
  if (requested && !CARRIERS.includes(requested)) throw fail('CARRIER_UNKNOWN', `unknown carrier ${requested}`, 400);
  if (pinned && requested && pinned !== requested) throw fail('CARRIER_PINNED', `this group's parcels were announced to ${pinned}`);
  return pinned ? [pinned] : requested ? [requested] : CARRIERS;
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Advance shipping notice (inbound)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Pre-register a supplier parcel with the warehouse. Registers it in inbound_supplier_parcels too (idempotent).
 * parcel: { orderId, cnTrackingNo, supplierPlatform: 'TAOBAO'|'1688'|'TAOWORLD', cogsCnh, fxCnhToGbp?, items?: [{ description, qty }], carrier? }
 */
async function submitAdvanceShippingNotice(parcel, options = {}) {
  const m = mode();
  const cn = String(parcel.cnTrackingNo || '').trim();
  const key = `asn:${m}:${cn}`;
  const prep = await erp.tx(async (c) => {
    const { parcel: p } = await G.registerParcel(c, { orderId: parcel.orderId, cnTrackingNo: cn, supplierPlatform: parcel.supplierPlatform, cogsCnh: parcel.cogsCnh ?? 0, fxCnhToGbp: parcel.fxCnhToGbp });
    // Lock the group: two parcels of one group must not pick different carriers.
    const g = (await c.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [p.consolidation_group_id])).rows[0];
    const done = (await c.query("SELECT * FROM carrier_requests WHERE idempotency_key = $1 AND status = 'ACCEPTED'", [key])).rows[0];
    if (done) return { done, g, p };
    const plans = candidates(await pinnedCarrier(c, g.id, m), parcel.carrier).map((carrier) => ({ carrier }));
    const asn = {
      reference: g.group_code, cn_tracking_no: cn, supplier_platform: p.supplier_platform,
      receiver_tag: `${process.env.ERP_WAREHOUSE_RECEIVER_PREFIX || 'KINAN-Y7422'} #${g.group_code}`,
      customer_code: process.env.SFC_CUSTOMER_CODE || 'Y7422', warehouse_code: null,
      items: (parcel.items || []).map((i) => ({ description: String(i.description || i.title || 'Goods').slice(0, 100), qty: Number(i.qty || 1) }))
    };
    await claim(c, { key, kind: 'ASN', carrier: plans[0].carrier, mode: m, groupId: g.id, cnTrackingNo: cn, requestSha: sha256(asn), summary: asn });
    return { g, p, plans, asn };
  });
  const base = { mode: m, group_code: prep.g.group_code, receiver_tag: `${process.env.ERP_WAREHOUSE_RECEIVER_PREFIX || 'KINAN-Y7422'} #${prep.g.group_code}`, cn_tracking_no: cn };
  if (prep.done) return { ...base, carrier: prep.done.carrier_code, carrier_reference: prep.done.carrier_reference, duplicate: true };

  const r = await callCarriers(prep.plans, (adapter, plan) => adapter.submitAsn({ ...prep.asn, warehouse_code: process.env[`${plan.carrier === 'SFC' ? 'SFC' : 'FOURPX'}_WAREHOUSE_CODE`] || null }));
  if (!r.out) {
    const last = r.attempts[r.attempts.length - 1];
    await finish(key, { carrier: last.carrier, error: r.attempts.map((a) => `${a.carrier}: ${a.error}`).join(' | ').slice(0, 1000) });
    throw fail(last.code === 'CARRIER_REJECTED' ? 'CARRIER_REJECTED' : 'CARRIER_UNAVAILABLE', `ASN for ${cn} not accepted: ${last.error}`, last.code === 'CARRIER_REJECTED' ? 422 : 502, { attempts: r.attempts });
  }
  await finish(key, { carrier: r.plan.carrier, reference: r.out.reference });
  if (options.log !== false && r.attempts.length) console.warn(`[carriers] ASN ${cn} fell back to ${r.plan.carrier} after: ${r.attempts.map((a) => a.carrier).join(', ')}`);
  return { ...base, carrier: r.plan.carrier, carrier_reference: r.out.reference, fell_back: r.attempts.length > 0, attempts: r.attempts, duplicate: false };
}

// ---------------------------------------------------------------------------------------------------------------
// 2. Consolidated DDP order (outbound)
// ---------------------------------------------------------------------------------------------------------------

const defaultDeps = {
  getOrder: (id) => require('../../../db').orders.get(id),
  getListing: (id) => (id ? require('../../../db').listings.get(id) : null),
  getEmail: (order) => { try { return require('../../../db').users.get(order.buyer_id)?.email || null; } catch { return null; } },
  categoryTable: () => { try { return require('../nss').CUSTOMS; } catch { return null; } }
};

async function rateCardFor(client, carrier, country, serviceCode) {
  return (await client.query(
    `SELECT * FROM shipping_rate_cards WHERE carrier_code = $1 AND destination_country = $2 AND active AND ($3::text IS NULL OR service_code = $3::text)
      ORDER BY per_kg_rate_usd, base_fee_usd, service_code LIMIT 1`, [carrier, country, serviceCode || null])).rows[0] || null;
}

/** Packaging for the box: the caller's choice, or the cheapest KINAN carton that fits the measured parcels (Phase 3). */
async function choosePackaging(client, parcels, rateCard, packagingSku) {
  if (packagingSku) return { packagingSku, inserts: ['PKG-KINAN-CARD', 'PKG-KINAN-STICKER'] };
  const R = require('../repackAndVolumetricEngine');
  const unmeasured = parcels.filter((p) => !(p.raw_weight_kg && p.raw_l_cm && p.raw_w_cm && p.raw_h_cm));
  if (unmeasured.length) throw fail('ERP_PARCEL_NOT_MEASURED', `parcel ${unmeasured[0].cn_tracking_no} has no measurements: give packagingSku`, 422);
  const plan = R.optimizeRepackaging(parcels.map((p) => ({ lengthCm: p.raw_l_cm, widthCm: p.raw_w_cm, heightCm: p.raw_h_cm, weightKg: p.raw_weight_kg })),
    { catalog: await R.loadPackagingCatalog(client, PACKAGING_WAREHOUSE()), rateCard, parcelCount: parcels.length });
  return { packagingSku: plan.carton_sku, inserts: plan.materials.filter((x) => x.role === 'INSERT').map((x) => x.sku) };
}

/**
 * Send one released group to the warehouse as a consolidated DDP order. Idempotent per group and mode.
 * options: { carrier?, serviceCode?, packagingSku?, deps? }
 */
async function dispatchConsolidatedDdpOrder(groupId, options = {}) {
  const deps = { ...defaultDeps, ...(options.deps || {}) };
  const m = mode();
  const key = `ddp:${m}:${groupId}`;
  const prep = await erp.tx(async (c) => {
    const g = (await c.query('SELECT * FROM consolidation_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
    if (!g) throw fail('ERP_GROUP_NOT_FOUND', 'consolidation group not found', 404);
    const done = (await c.query("SELECT * FROM carrier_requests WHERE idempotency_key = $1 AND status = 'ACCEPTED'", [key])).rows[0];
    if (done) return { done, g };
    if (!g.carrier_locked || g.status !== 'READY_FOR_REPACK') throw fail('ERP_GROUP_NOT_READY', `group ${g.group_code} is ${g.status}${g.carrier_locked ? '' : ' (not released)'}: only READY_FOR_REPACK groups can be dispatched`);
    const parcels = (await c.query(
      "SELECT * FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status IN ('ARRIVED_WAREHOUSE', 'MEASURED') ORDER BY cn_tracking_no", [g.id])).rows;
    const orderIds = (await c.query('SELECT order_id FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [g.id])).rows.map((r) => r.order_id);
    const orders = orderIds.map((id) => deps.getOrder(id));
    const missing = orderIds.filter((id, i) => !orders[i]);
    if (missing.length) throw fail('ERP_ORDER_MISSING', `shop order ${missing[0]} not found`, 409);

    const plans = [];
    const skipped = [];
    for (const carrier of candidates(await pinnedCarrier(c, g.id, m), options.carrier)) {
      const card = await rateCardFor(c, carrier, g.destination_country, options.serviceCode);
      if (card) plans.push({ carrier, card }); else skipped.push(carrier);
    }
    if (!plans.length) throw fail('CARRIER_NO_RATE_CARD', `no active rate card for ${skipped.join('/')} to ${g.destination_country}${options.serviceCode ? ` (${options.serviceCode})` : ''}`);
    const pack = await choosePackaging(c, parcels, plans[0].card, options.packagingSku);
    const table = deps.categoryTable();
    const order = buildDdpOrder({
      group: g, parcels, orders, serviceCode: plans[0].card.service_code, packagingSku: pack.packagingSku, inserts: pack.inserts,
      customerCode: process.env.SFC_CUSTOMER_CODE || 'Y7422', customsIds: customsIdsFor(g.destination_country),
      resolveLine: (l) => ({ hs_code: hsCodeOf(l, deps.getListing(l.listing_id), table) }), email: deps.getEmail(orders[0])
    });
    await claim(c, { key, kind: 'DDP_ORDER', carrier: plans[0].carrier, mode: m, groupId: g.id, requestSha: sha256(order), summary: summaryOf(order, { carrier: plans[0].carrier, order_ids: orderIds }) });
    return { g, plans, order, orderIds };
  });
  if (prep.done) {
    const s = prep.done.request_summary || {};
    return { mode: m, group_code: prep.g.group_code, carrier: prep.done.carrier_code, service_code: s.service_code, carrier_reference: prep.done.carrier_reference,
      packaging_sku: s.vas && s.vas.packagingSku, duplicate: true };
  }

  const r = await callCarriers(prep.plans, (adapter, plan) => adapter.createDdpOrder({ ...prep.order, service_code: plan.card.service_code }));
  if (!r.out) {
    const last = r.attempts[r.attempts.length - 1];
    await finish(key, { carrier: last.carrier, error: r.attempts.map((a) => `${a.carrier}: ${a.error}`).join(' | ').slice(0, 1000) });
    throw fail(last.code === 'CARRIER_REJECTED' ? 'CARRIER_REJECTED' : 'CARRIER_UNAVAILABLE', `DDP order for ${prep.g.group_code} not accepted: ${last.error}`, last.code === 'CARRIER_REJECTED' ? 422 : 502, { attempts: r.attempts });
  }
  const accepted = { ...prep.order, service_code: r.plan.card.service_code };
  await finish(key, { carrier: r.plan.carrier, reference: r.out.reference, summary: summaryOf(accepted, { carrier: r.plan.carrier, order_ids: prep.orderIds }) });
  if (r.attempts.length) console.warn(`[carriers] ${prep.g.group_code} fell back to ${r.plan.carrier} after: ${r.attempts.map((a) => a.carrier).join(', ')}`);
  return {
    mode: m, group_code: prep.g.group_code, carrier: r.plan.carrier, service_code: r.plan.card.service_code, carrier_reference: r.out.reference,
    packaging_sku: accepted.vas.packagingSku, inserts: accepted.vas.inserts, inbound_tracking_numbers: accepted.inbound_tracking_numbers,
    order_ids: prep.orderIds, fell_back: r.attempts.length > 0, attempts: r.attempts, duplicate: false
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Warehouse shipped the box → ledger (inside the caller's transaction)
// ---------------------------------------------------------------------------------------------------------------

function fxUsdToGbp(options) {
  const v = options.fxUsdToGbp ?? process.env.ERP_FX_USD_GBP;
  if (!(Number(v) > 0)) throw fail('ERP_FX_MISSING', 'USD→GBP rate missing: set ERP_FX_USD_GBP (or pass fxUsdToGbp)', 503);
  return String(v);
}

/**
 * dispatch: { carrier, groupCode, trackingNo, carrierOrderId?, finalDims: { l, w, h }, actualWeightKg, packagingSku? }
 * One transaction (client): pack record (rate card cost) → per-order allocation + shipping margin → logistics expense →
 * DISPATCHED with packaging stock decremented. Every step is idempotent, so a replay returns duplicate: true.
 * Returns stock alerts and order ids for the caller to act on AFTER commit.
 */
async function processWarehouseDispatchAndPostLedger(client, dispatch, options = {}) {
  const m = mode();
  const g = (await client.query('SELECT * FROM consolidation_groups WHERE group_code = $1 FOR UPDATE', [dispatch.groupCode])).rows[0];
  if (!g) throw fail('ERP_GROUP_NOT_FOUND', `group ${dispatch.groupCode} not found`, 404);
  const req = (await client.query("SELECT * FROM carrier_requests WHERE idempotency_key = $1 AND status = 'ACCEPTED'", [`ddp:${m}:${g.id}`])).rows[0];
  if (!req) throw fail('CARRIER_NO_ORDER', `no accepted ${m} DDP order for ${g.group_code}: dispatch event refused`);
  if (dispatch.carrier && req.carrier_code !== dispatch.carrier) throw fail('CARRIER_MISMATCH', `${g.group_code} was ordered with ${req.carrier_code}, event came from ${dispatch.carrier}`);
  const s = req.request_summary || {};
  const inserts = (s.vas && s.vas.inserts) || [];
  const packed = await G.packGroup(client, {
    groupId: g.id, carrierCode: req.carrier_code, serviceCode: s.service_code, packagingSku: dispatch.packagingSku || (s.vas && s.vas.packagingSku),
    warehouseCode: PACKAGING_WAREHOUSE(), dims: dispatch.finalDims, actualWeightKg: String(dispatch.actualWeightKg),
    fxUsdToGbp: g.status === 'DISPATCHED' ? '1' : fxUsdToGbp(options),
    includeCard: inserts.includes('PKG-KINAN-CARD'), includeSticker: inserts.includes('PKG-KINAN-STICKER')
  });
  const A = require('../autoConsolidationService');
  const L = require('../../money/ledgerService');
  const allocation = await A.allocateConsolidatedCostToOrders(g.id, packed.package.total_logistics_cost_gbp, { client });
  const logistics = await L.postLogisticsAndRepackCost(client, packed.package);
  const d = await G.markDispatched(client, { groupId: g.id, carrierOrderId: dispatch.carrierOrderId || req.carrier_reference, trackingNo: dispatch.trackingNo });
  const orderIds = (await client.query('SELECT order_id FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [g.id])).rows.map((r) => r.order_id);
  return {
    group_code: g.group_code, carrier: req.carrier_code, tracking_no: dispatch.trackingNo, package_id: d.package.id,
    total_logistics_cost_gbp: d.package.total_logistics_cost_gbp, allocations: allocation.allocations, margin: allocation.margin,
    logistics_transaction_group_id: logistics.transaction_group_id, order_ids: orderIds, stock_alerts: d.stock_alerts || [], duplicate: d.duplicate
  };
}

module.exports = {
  submitAdvanceShippingNotice, dispatchConsolidatedDdpOrder, processWarehouseDispatchAndPostLedger,
  buildDdpOrder, customsIdsFor, hsCodeOf, recipientOf, summaryOf, mode, CARRIERS, EU
};
