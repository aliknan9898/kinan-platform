// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Warehouse webhook receiver (POST /webhooks/warehouse).

   Signature: HMAC-SHA256 with WAREHOUSE_WEBHOOK_SECRET over `${X-Kinan-Timestamp}.${raw body}`, hex in
   X-Kinan-Signature (optionally prefixed "sha256="). Timestamps more than 5 minutes from now are refused (replay).
   Compared in constant time. No secret configured → 503: nothing is processed unsigned.

   Body (canonical KINAN event; a carrier-specific relay maps SFC / 4PX callbacks to it — VERIFY their native format):
     { "event_id": "...", "event_type": "PARCEL_ARRIVED" | "PACKAGE_DISPATCHED", "carrier": "SFC" | "4PX",
       "occurred_at": "ISO-8601", "data": { ... } }
     PARCEL_ARRIVED     data: { cn_tracking_no, weight_kg, l_cm, w_cm, h_cm }
     PACKAGE_DISPATCHED data: { group_code, tracking_no, carrier_order_id?, weight_kg, l_cm, w_cm, h_cm, packaging_sku? }
     TRACKING_UPDATE    data: { tracking_no, status: IN_TRANSIT | FAILED_DELIVERY | AVAILABLE_FOR_PICKUP | RETURNED_TO_SENDER
                                | DELIVERED, location? }   (last mile → rmaService.handleCarrierTrackingEvent, Path 3)

   Idempotency: the event row (warehouse_webhook_events, primary key event_id) is inserted in the SAME transaction as
   the event's effects. A re-delivery finds the row and returns 200 { duplicate: true } without touching the ledger; a
   concurrent duplicate waits on the key and then sees it. If processing fails, everything rolls back (no event row)
   and we answer non-2xx so the warehouse retries. Ledger postings are additionally idempotent by their own keys.

   After commit only: packaging stock alerts and customer updates on kinan.shop (order timeline, shipped e-mail/push). */
'use strict';
const crypto = require('crypto');
const erp = require('../../erp/pg');
const gateway = require('./carrierGateway');
const { mode } = require('./adapters');

const TOLERANCE_S = 300;
const TYPES = new Set(['PARCEL_ARRIVED', 'PACKAGE_DISPATCHED', 'TRACKING_UPDATE']);
let log = console;
function setLogger(l) { log = l || console; }

/** Signature for a body; used by the warehouse relay, staging scripts and tests. */
function signWarehouseWebhook(rawBody, secret, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = crypto.createHmac('sha256', String(secret)).update(`${timestamp}.${rawBody}`).digest('hex');
  return { 'x-kinan-timestamp': String(timestamp), 'x-kinan-signature': `sha256=${signature}` };
}

/** Constant-time check of X-Kinan-Signature. Returns { ok, reason }. */
function verifyWarehouseSignature(rawBody, headers = {}, { secret = process.env.WAREHOUSE_WEBHOOK_SECRET, now = Date.now() } = {}) {
  if (!secret) return { ok: false, reason: 'not_configured' };
  const ts = String(headers['x-kinan-timestamp'] || '');
  const sig = String(headers['x-kinan-signature'] || '').replace(/^sha256=/i, '').trim().toLowerCase();
  if (!/^\d{9,11}$/.test(ts) || !/^[0-9a-f]{64}$/.test(sig)) return { ok: false, reason: 'missing_signature' };
  if (Math.abs(Math.floor(now / 1000) - Number(ts)) > TOLERANCE_S) return { ok: false, reason: 'stale_timestamp' };
  const expected = crypto.createHmac('sha256', String(secret)).update(`${ts}.${rawBody}`).digest();
  const given = Buffer.from(sig, 'hex');
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? { ok: true } : { ok: false, reason: 'bad_signature' };
}

const num = (v) => (v === undefined || v === null || v === '' ? NaN : Number(v));
function validate(e) {
  const problems = [];
  if (!e || typeof e !== 'object' || Array.isArray(e)) return ['body must be a JSON object'];
  if (!/^[A-Za-z0-9._:-]{6,128}$/.test(String(e.event_id || ''))) problems.push('event_id');
  if (!TYPES.has(e.event_type)) problems.push('event_type');
  if (!gateway.CARRIERS.includes(e.carrier)) problems.push('carrier');
  const d = e.data || {};
  const dims = ['weight_kg', 'l_cm', 'w_cm', 'h_cm'].filter((k) => !(num(d[k]) > 0));
  if (e.event_type === 'PARCEL_ARRIVED') {
    if (!String(d.cn_tracking_no || '').trim()) problems.push('data.cn_tracking_no');
    problems.push(...dims.map((k) => `data.${k}`));
  }
  if (e.event_type === 'PACKAGE_DISPATCHED') {
    if (!/^GRP-[0-9A-Z]{4,12}$/.test(String(d.group_code || ''))) problems.push('data.group_code');
    if (!/^[A-Za-z0-9-]{6,40}$/.test(String(d.tracking_no || ''))) problems.push('data.tracking_no');
    problems.push(...dims.map((k) => `data.${k}`));
  }
  if (e.event_type === 'TRACKING_UPDATE') {
    if (!/^[A-Za-z0-9-]{6,40}$/.test(String(d.tracking_no || ''))) problems.push('data.tracking_no');
    if (!require('../rmaService').TRACKING.includes(String(d.status || '').toUpperCase())) problems.push('data.status');
    if (e.occurred_at !== undefined && Number.isNaN(new Date(e.occurred_at).getTime())) problems.push('occurred_at');
  }
  return problems;
}

/** Customer-facing updates in the shop's order documents (kinan_docs). Idempotent; never throws. */
const shopUpdates = {
  parcelArrived(orderId, { cnTrackingNo, groupCode }) {
    const db = require('../../db');
    const at = new Date().toISOString();
    db.orders.update(orderId, (x) => ((x.timeline || []).some((t) => t.event === 'arrived_warehouse' && t.tracking === cnTrackingNo) ? x
      : { ...x, timeline: [...(x.timeline || []), { at, event: 'arrived_warehouse', tracking: cnTrackingNo, group: groupCode, by: 'warehouse' }] }));
  },
  shipped(orderIds, { carrier, trackingNo, groupCode }) {
    const db = require('../../db');
    const couriers = require('../couriers');
    const at = new Date().toISOString();
    let shipment = db.shipments.all((s) => s.tracking === trackingNo)[0];
    for (const id of orderIds) {
      const o = db.orders.get(id);
      if (!o) { log.warn(`[warehouse] order ${id} not in the shop database`); continue; }
      if (['cancelled', 'refunded'].includes(o.status)) { // the money went back: never reopen it, a person has to stop the parcel
        log.warn(`[warehouse] order ${id} was dispatched after it was ${o.status}`);
        try { require('../adminNotifications').notify({ type: 'order', priority: 'critical', title: `Order ${id.slice(-8).toUpperCase()} left the warehouse after a refund`, message: `Tracking ${trackingNo}. Ask the carrier to stop it.`, action_url: '/admin#section/orders', key: `sent_refunded:${id}` }); } catch (e) { log.warn(`[warehouse] alert: ${e.message}`); }
        continue;
      }
      if ((o.timeline || []).some((t) => t.event === 'shipped' && t.tracking === trackingNo)) continue; // already told
      if (!shipment) {
        shipment = db.shipments.insert({ order_id: orderIds[0], order_ids: orderIds, parcel_ids: [], carrier, tracking: trackingNo, url: couriers.trackingUrl(carrier, trackingNo),
          last_mile: null, weight_g: null, cost: null, label: null, destination: { country: o.shipping_address?.country_code || o.shipping_address?.country, city: o.shipping_address?.city },
          shipped_at: at, shipped_by: 'warehouse', status: 'in_transit', via: `erp:${groupCode}` });
      }
      db.orders.update(id, (x) => ({ ...x, status: 'shipped', shipment_id: shipment.id, timeline: [...(x.timeline || []), { at, event: 'shipped', tracking: trackingNo, group: groupCode, by: 'warehouse' }] }));
      require('../../notify').orderShipped(db.orders.get(id), [{ carrier, number: trackingNo }]);
    }
  }
};

async function sideEffects(fn, what) {
  try { await fn(); } catch (e) { log.warn(`[warehouse] ${what} failed after commit: ${e.message}`); }
}

/**
 * Handle one webhook request. Returns { status, body } for the HTTP layer.
 * deps: { secret, now, shop, notify (stock alerts), fxUsdToGbp }
 */
async function handleWarehouseWebhook(rawBody, headers = {}, deps = {}) {
  if (!erp.enabled()) return { status: 503, body: { ok: false, error: 'erp_disabled' } };
  const sig = verifyWarehouseSignature(rawBody, headers, { secret: deps.secret ?? process.env.WAREHOUSE_WEBHOOK_SECRET, now: deps.now ? deps.now.getTime() : Date.now() });
  if (!sig.ok) {
    if (sig.reason === 'not_configured') return { status: 503, body: { ok: false, error: 'not_configured' } };
    log.warn(`[warehouse] webhook refused: ${sig.reason}`);
    return { status: 401, body: { ok: false, error: 'invalid_signature' } };
  }
  let e;
  try { e = JSON.parse(rawBody); } catch { return { status: 400, body: { ok: false, error: 'bad_json' } }; }
  const problems = validate(e);
  if (problems.length) return { status: 400, body: { ok: false, error: 'bad_event', fields: problems } };
  const d = e.data;
  const shop = deps.shop || shopUpdates;
  const now = deps.now || new Date();

  let out;
  try {
    out = await erp.tx(async (c) => {
      const ins = await c.query(
        `INSERT INTO warehouse_webhook_events (event_id, carrier_code, event_type, mode, payload_sha256, payload)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`,
        [e.event_id, e.carrier, e.event_type, mode(), crypto.createHash('sha256').update(rawBody).digest('hex'), e]);
      if (!ins.rows.length) return { duplicate: true };
      let result;
      if (e.event_type === 'PARCEL_ARRIVED') {
        const A = require('../autoConsolidationService');
        const r = await A.handleInboundParcelArrival(String(d.cn_tracking_no).trim(), { weightKg: num(d.weight_kg), l: num(d.l_cm), w: num(d.w_cm), h: num(d.h_cm) }, { client: c, now });
        const p = (await c.query('SELECT order_id FROM inbound_supplier_parcels WHERE cn_tracking_no = $1', [String(d.cn_tracking_no).trim()])).rows[0];
        result = { type: e.event_type, order_id: p && p.order_id, group_code: r.group && r.group.group_code, group_status: r.group && r.group.status, released: Boolean(r.group && r.group.carrier_locked), parcel_duplicate: Boolean(r.duplicate) };
      } else if (e.event_type === 'TRACKING_UPDATE') {
        const r = await require('../rmaService').handleCarrierTrackingEvent({ event_id: e.event_id, tracking_no: String(d.tracking_no), status: String(d.status).toUpperCase(),
          occurred_at: e.occurred_at || now.toISOString(), location: d.location || null }, { client: c, deps: deps.rmaDeps });
        result = { type: e.event_type, status: String(d.status).toUpperCase(), tracking_no: String(d.tracking_no), unknown_package: Boolean(r.unknown), rts: r };
      } else {
        const r = await gateway.processWarehouseDispatchAndPostLedger(c, {
          carrier: e.carrier, groupCode: d.group_code, trackingNo: String(d.tracking_no), carrierOrderId: d.carrier_order_id ? String(d.carrier_order_id) : null,
          finalDims: { l: num(d.l_cm), w: num(d.w_cm), h: num(d.h_cm) }, actualWeightKg: String(d.weight_kg), packagingSku: d.packaging_sku || null
        }, { fxUsdToGbp: deps.fxUsdToGbp });
        result = { type: e.event_type, ...r };
      }
      const stored = { ...result, stock_alerts: undefined, rts: result.rts ? { alerts: result.rts.alerts.length, delivered: result.rts.delivered, routed: result.rts.routed } : undefined };
      await c.query('UPDATE warehouse_webhook_events SET result = $2 WHERE event_id = $1', [e.event_id, stored]);
      return { duplicate: false, result };
    });
  } catch (err) {
    const status = Number(err.status) >= 400 && Number(err.status) < 600 ? Number(err.status) : 500;
    log.warn(`[warehouse] ${e.event_type} ${e.event_id} not processed: ${err.code || ''} ${err.message}`);
    return { status: status === 404 ? 409 : status, body: { ok: false, error: err.code || 'processing_failed' } };
  }
  if (out.duplicate) return { status: 200, body: { ok: true, duplicate: true } };

  const r = out.result;
  if (r.type === 'PARCEL_ARRIVED' && r.order_id && !r.parcel_duplicate) {
    await sideEffects(() => shop.parcelArrived(r.order_id, { cnTrackingNo: String(d.cn_tracking_no).trim(), groupCode: r.group_code }), 'customer timeline');
  }
  if (r.type === 'PACKAGE_DISPATCHED' && !r.duplicate) {
    await sideEffects(() => require('../repackAndVolumetricEngine').sendStockAlerts(r.stock_alerts, deps.notify), 'stock alerts');
    await sideEffects(() => shop.shipped(r.order_ids, { carrier: r.carrier, trackingNo: r.tracking_no, groupCode: r.group_code }), 'customer tracking');
  }
  if (r.type === 'TRACKING_UPDATE') {
    await sideEffects(() => require('../rmaService').afterTrackingEvent(r.rts, { deps: deps.rmaDeps, occurredAt: e.occurred_at || now.toISOString() }), 'tracking follow-up');
  }
  return { status: 200, body: { ok: true, duplicate: false, event_type: r.type, group_code: r.group_code || null } };
}

module.exports = { handleWarehouseWebhook, verifyWarehouseSignature, signWarehouseWebhook, shopUpdates, setLogger, validate };
