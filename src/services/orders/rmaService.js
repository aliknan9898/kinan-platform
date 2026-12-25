// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Automated reverse logistics (RMA). Goods are NEVER shipped back to China.

   Path 1  DAMAGED_DEFECTIVE  photo/video evidence within 14 days of delivery → UNDER_REVIEW. Admin approves:
                              a full card refund (ledger: SALES_RETURNS_ALLOWANCES) or a free replacement order; either
                              way a supplier dispute (TaoWorld / Taobao / 1688) is opened; the customer keeps the item.
   Path 2  CHANGE_OF_MIND     UK / EU destinations, within 14 days of delivery.
                              item value ≤ £45 (ERP_RMA_LOW_VALUE_GBP) → OFFERED: 50% refund and keep the item, or 110%
                              store credit and keep the item, or return it for a full refund (the statutory right stays).
                              item value > £45 → AWAITING_RETURN with a label to the UK / EU local return hub; on
                              inspection the items go into local hub stock and the item value is refunded.
   Path 3  UNDELIVERED_RTS    carrier events: FAILED_DELIVERY / AVAILABLE_FOR_PICKUP → customer reschedule / pickup alert;
                              RETURNED_TO_SENDER → routed to the local hub; DELIVERED → open RTS closed, shop order
                              marked delivered (starts the 14-day window).

   Money: every refund is claimed in the database first (status APPROVED + amount), then sent to Stripe with the
   idempotency key rma_<code>, then booked. A retry after a crash re-sends the same key (Stripe returns the same refund).
   Card refunds are OFF unless ERP_RMA_CARD_REFUNDS=1 (owner approval): until then they are refused, store credit works.
   Amounts: refunds are paid in the order (sale) currency, exactly from the order lines; GBP for the ledger is the same
   share of the order's booked SALES_REVENUE, so ledger and Stripe always describe the same refund. */
'use strict';
const crypto = require('crypto');
const erp = require('../../erp/pg');
const { scaled, fixed } = require('../../erp/calc');

const fail = (code, message, status = 409, details) => Object.assign(new Error(message), { code, status, ...(details ? { details } : {}) });
const DAYS = 86400e3;
const RETURN_DAYS = () => Number(process.env.ERP_RMA_RETURN_DAYS || 14);
const LOW_VALUE_GBP = () => process.env.ERP_RMA_LOW_VALUE_GBP || '45.00';
const PICKUP_HOLD_DAYS = () => Number(process.env.ERP_PICKUP_HOLD_DAYS || 7);
const EU = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']);
const TYPES = ['DAMAGED_DEFECTIVE', 'CHANGE_OF_MIND', 'UNDELIVERED_RTS'];
const OPTIONS = ['PARTIAL_REFUND_KEEP_ITEM', 'STORE_CREDIT', 'RETURN_FOR_FULL_REFUND'];
const EVIDENCE = /^https:\/\/[^\s"'<>]{4,490}\.(jpe?g|png|webp|heic|mp4|mov|webm)(\?[^\s"'<>]*)?$/i;
let log = console;
function setLogger(l) { log = l || console; }

/** Hub for returns / uncollected parcels: GB → UK hub, EU → EU hub. */
function hubFor(country) {
  const cc = String(country || '').toUpperCase();
  if (cc === 'GB') return process.env.ERP_RETURN_HUB_UK || 'UK-HUB';
  if (EU.has(cc)) return process.env.ERP_RETURN_HUB_EU || 'EU-HUB';
  return null;
}
const cents = (v) => scaled(String(v ?? 0), 2, 'amount');
const pctOf = (pennies, pct) => (pennies * BigInt(pct) * 2n + 100n) / 200n; // half up
const share = (total, part, whole) => (whole > 0n ? (total * part * 2n + whole) / (2n * whole) : 0n);
const code = () => `RMA-${crypto.randomBytes(5).toString('hex').toUpperCase().slice(0, 8)}`;

function deliveredAt(o) {
  if (o.delivered_at) return new Date(o.delivered_at);
  const t = (o.timeline || []).filter((x) => x.event === 'delivered' || x.event === 'status:delivered').map((x) => x.at).pop();
  return t ? new Date(t) : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Default integrations (shop database, Stripe, notifications). Tests and staging inject their own.
// ---------------------------------------------------------------------------------------------------------------
const defaults = {
  getOrder: (id) => require('../../db').orders.get(id),
  /** Card refunds through the RMA engine (ERP_RMA_CARD_REFUNDS=1, owner approval). Off: no card options are offered. */
  cardRefundsEnabled: () => process.env.ERP_RMA_CARD_REFUNDS === '1',
  /** Lines of this order already in a shop return (services/money/money.js) that was not rejected. */
  shopReturnLines(orderId) {
    return require('../../db').returns.all((r) => r.order_id === orderId && r.status !== 'rejected').flatMap((r) => (r.lines || []).map(String));
  },
  /** Card refund in the order currency. Off unless ERP_RMA_CARD_REFUNDS=1. Returns { id }. */
  async refundCard(order, amountOrder, key) {
    if (process.env.ERP_RMA_CARD_REFUNDS !== '1') throw fail('RMA_CARD_REFUNDS_DISABLED', 'Card refunds are processed by our team; this refund was not sent automatically.', 409);
    if (!order.payment || order.payment.provider !== 'stripe') throw fail('RMA_NOT_CARD_PAID', 'this order was not paid by card', 409);
    const r = await require('../../payments/stripe').refund(order, Number(amountOrder), key);
    return { id: r && r.id };
  },
  /** Store credit to the shop wallet (sale currency). Idempotent per RMA. */
  creditWallet(order, amountOrder, rma) {
    const db = require('../../db');
    if (db.wallet.find((w) => w.rma_id === rma.id)) return;
    require('../storefront/shop').walletEntry(order.buyer_id, Number(amountOrder), `Store credit — ${rma.rma_code} (order ${order.id.slice(-8).toUpperCase()})`, { order_id: order.id, kind: 'store_credit', rma_id: rma.id });
  },
  /**
   * Free replacement: a zero-value paid shop order with the same items and address, then handed to the shop's normal
   * procurement (sub-orders, supplier purchase, NSS) like any paid order. No seller sale is booked (the cost is
   * claimed from the supplier through supplier_disputes). Idempotent per RMA.
   */
  async createReplacementOrder(order, lineRefs, rma) {
    const db = require('../../db');
    let o = db.orders.find((x) => x.rma_code === rma.rma_code);
    if (!o) {
      const lines = (order.lines || []).filter((l) => lineRefs.includes(String(l.line_no))).map((l, i) => ({ ...l, line_no: String(i + 1), price: 0 }));
      const at = Date.now();
      o = db.orders.insert({ buyer_id: order.buyer_id, lines, currency: order.currency, subtotal: 0, shipping_fee: 0, packaging: order.packaging || 'standard', packaging_fee: 0, total: 0,
        status: 'paid', paid_at: at, shipping_address: order.shipping_address, sub_orders: [], qc_requested: false, hold: false,
        payment: { provider: 'replacement', status: 'succeeded', amount: 0 }, replacement_of: order.id, rma_code: rma.rma_code,
        timeline: [{ at, event: 'created', by: 'rma', note: `Replacement for ${order.id} (${rma.rma_code})` }, { at, event: 'paid', by: 'rma' }] });
    }
    if (!(o.sub_orders || []).length) {
      try { await require('./orders').procure(o.id); } catch (e) { log.warn(`[rma] replacement ${o.id} procurement: ${e.message}`); }
      setImmediate(() => { try { require('../shipping/nss').onPaid(o.id).catch(() => {}); } catch { /* optional */ } });
    }
    return { id: o.id };
  },
  /** Carrier says delivered: only orders still on their way change (never cancelled / refunded ones). */
  markDelivered(order, at) {
    const db = require('../../db');
    if (!['shipped', 'procuring', 'paid', 'in_transit'].includes(order.status)) return;
    db.orders.update(order.id, (x) => ({ ...x, status: 'delivered', timeline: [...(x.timeline || []), { at: at.getTime(), event: 'delivered', by: 'carrier' }] }));
    try { require('../../notify').orderDelivered(db.orders.get(order.id)); } catch (e) { log.warn(`[rma] delivered notice: ${e.message}`); }
  },
  /** Customer alert (push + e-mail, English and Arabic). */
  notifyCustomer(order, a) {
    const ref = order.id.slice(-8).toUpperCase();
    const until = a.deadline ? new Date(a.deadline).toISOString().slice(0, 10) : '';
    const text = {
      FAILED_DELIVERY: [`We missed you — order ${ref}`, `The courier could not deliver parcel ${a.tracking_no}. Please rearrange delivery${until ? ` before ${until}` : ''}.`,
        `لم نتمكن من التسليم — الطلب ${ref}`, `لم يتمكن الناقل من تسليم الطرد ${a.tracking_no}. يرجى إعادة جدولة التسليم${until ? ` قبل ${until}` : ''}.`],
      AVAILABLE_FOR_PICKUP: [`Ready to collect — order ${ref}`, `Parcel ${a.tracking_no} is waiting${a.location ? ` at ${a.location}` : ''}${until ? ` until ${until}` : ''}.`,
        `جاهز للاستلام — الطلب ${ref}`, `الطرد ${a.tracking_no} بانتظارك${a.location ? ` في ${a.location}` : ''}${until ? ` حتى ${until}` : ''}.`],
      RMA_UPDATE: [`Return ${a.rma_code}`, a.message || 'Your return was updated.', `طلب الإرجاع ${a.rma_code}`, a.message_ar || 'تم تحديث طلب الإرجاع.']
    }[a.kind];
    if (!text) return;
    require('../../push').toUser(order.buyer_id, { title: text[0], body: text[1], url: `/#/orders/${order.id}`, tag: `rma-${order.id}`, ar: { title: text[2], body: text[3] } });
    const user = require('../../db').users.get(order.buyer_id);
    if (user && user.email) {
      require('../../mailer').send({ to: user.email, key: `rma:${order.id}:${a.kind}:${a.tracking_no || a.rma_code}:${a.status || ''}`, kind: 'order', subject: text[0], title: text[0], lines: [text[1]],
        ar: { subject: text[2], title: text[2], lines: [text[3]] } }).catch(() => {});
    }
  },
  notifyAdmin(message) { try { const push = require('../../push'); if (push.tgOn && push.tgOn()) push.telegram(`↩️ ${message}`); } catch { /* best effort */ } },
  /** Return label to the local hub. VERIFY: replace with the chosen UK/EU returns carrier (no API wired yet). */
  createReturnLabel(rma, hub) { return { ref: `RTN-${rma.rma_code.slice(4)}`, hub, carrier: 'LOCAL', url: null }; }
};
const depsOf = (options) => ({ ...defaults, ...((options && options.deps) || {}) });
const withTx = (options, fn) => (options && options.client ? fn(options.client) : erp.tx(fn));

// ---------------------------------------------------------------------------------------------------------------
// Values
// ---------------------------------------------------------------------------------------------------------------

/** GBP booked as SALES_REVENUE for the order (net of earlier reversals). */
async function goodsGbp(client, orderId) {
  const r = (await client.query(
    `SELECT COALESCE(SUM(CASE WHEN entry_type = 'CREDIT' THEN amount_gbp ELSE -amount_gbp END), 0)::text AS s
       FROM ledger_entries WHERE order_id = $1 AND account_code = 'SALES_REVENUE'`, [orderId])).rows[0].s;
  return r.startsWith('-') ? 0n : cents(r);
}

/** Value of the chosen lines: order currency (exact) and GBP (same share of the booked revenue). */
async function valueOf(client, order, lineRefs) {
  const lines = order.lines || [];
  const refs = lineRefs && lineRefs.length ? lineRefs.map(String) : lines.map((l) => String(l.line_no));
  const chosen = lines.filter((l) => refs.includes(String(l.line_no)));
  if (!chosen.length || chosen.length !== new Set(refs).size) throw fail('RMA_BAD_LINES', 'choose the item(s) of this order', 400);
  const lineValue = (l) => cents(l.price) * BigInt(Number(l.qty || 1));
  const part = chosen.reduce((a, l) => a + lineValue(l), 0n);
  const whole = lines.reduce((a, l) => a + lineValue(l), 0n);
  const gbpTotal = await goodsGbp(client, order.id);
  if (gbpTotal <= 0n) throw fail('RMA_NOT_PAID', `order ${order.id} has no booked payment`, 409);
  return { refs: chosen.map((l) => String(l.line_no)), orderValue: part, gbpValue: share(gbpTotal, part, whole), currency: String(order.currency || '').toUpperCase() };
}

// ---------------------------------------------------------------------------------------------------------------
// Opening an RMA (customer)
// ---------------------------------------------------------------------------------------------------------------

/**
 * input: { orderId, customerId, type, lines?, evidenceUrls?, note? }   options: { now, deps, client }
 * Returns the RMA row (with offers or the return label when the path decides them at once).
 */
async function openRma(input, options = {}) {
  const deps = depsOf(options);
  const now = options.now || new Date();
  const type = String(input.type || '').toUpperCase();
  if (!['DAMAGED_DEFECTIVE', 'CHANGE_OF_MIND'].includes(type)) throw fail('RMA_BAD_TYPE', 'type must be DAMAGED_DEFECTIVE or CHANGE_OF_MIND', 400);
  const order = deps.getOrder(input.orderId);
  if (!order || (input.customerId && order.buyer_id !== input.customerId)) throw fail('RMA_ORDER_NOT_FOUND', 'order not found', 404);
  const at = deliveredAt(order);
  if (!at) throw fail('RMA_NOT_DELIVERED', 'a return can be requested once the order is delivered', 409);
  if (now.getTime() - at.getTime() > RETURN_DAYS() * DAYS) throw fail('RMA_WINDOW_CLOSED', `returns must be requested within ${RETURN_DAYS()} days of delivery`, 409);
  const country = String(order.shipping_address?.country_code || order.shipping_address?.country || '').toUpperCase();
  const evidence = (Array.isArray(input.evidenceUrls) ? input.evidenceUrls : []).map((u) => String(u).trim());
  if (type === 'DAMAGED_DEFECTIVE') {
    if (!evidence.length) throw fail('RMA_EVIDENCE_REQUIRED', 'add at least one photo or video of the damage or defect', 422);
    if (evidence.length > 10 || evidence.some((u) => !EVIDENCE.test(u))) throw fail('RMA_BAD_EVIDENCE', 'evidence must be up to 10 https links to photos (jpg, png, webp, heic) or videos (mp4, mov, webm)', 422);
  }
  if (type === 'CHANGE_OF_MIND' && !hubFor(country)) throw fail('RMA_NOT_ELIGIBLE', 'change-of-mind returns are offered for UK and EU deliveries', 422);
  const note = input.note ? String(input.note).slice(0, 1000) : null;

  return withTx(options, async (c) => {
    const v = await valueOf(c, order, input.lines);
    // Each item is compensated once: refuse lines already in a live or settled RMA (any type) or in a shop return.
    const taken = (await c.query(
      `SELECT rma_code, line_refs FROM rma_requests
        WHERE order_id = $1 AND status <> 'REJECTED' AND NOT (rma_type = 'UNDELIVERED_RTS' AND status = 'CLOSED') AND line_refs && $2::text[]`, [order.id, v.refs])).rows;
    const inShop = new Set((deps.shopReturnLines(order.id) || []).map(String));
    if (taken.length || v.refs.some((x) => inShop.has(x))) {
      throw fail('RMA_ALREADY_CLAIMED', 'these items already have a return or refund', 409, { rmas: taken.map((x) => x.rma_code) });
    }
    const row = { rma_code: code(), status: 'UNDER_REVIEW', resolution_path: null, offers: null, return_hub: null, return_label_ref: null };
    if (type === 'CHANGE_OF_MIND') {
      if (v.gbpValue <= cents(LOW_VALUE_GBP())) {
        row.status = 'OFFERED';
        row.offers = [
          ...(deps.cardRefundsEnabled() ? [{ option: 'PARTIAL_REFUND_KEEP_ITEM', percent: 50, amount_gbp: fixed(pctOf(v.gbpValue, 50), 2), amount_order: fixed(pctOf(v.orderValue, 50), 2), currency: v.currency }] : []),
          { option: 'STORE_CREDIT', percent: 110, amount_gbp: fixed(pctOf(v.gbpValue, 110), 2), amount_order: fixed(pctOf(v.orderValue, 110), 2), currency: v.currency },
          { option: 'RETURN_FOR_FULL_REFUND', percent: 100, amount_gbp: fixed(v.gbpValue, 2), amount_order: fixed(v.orderValue, 2), currency: v.currency }
        ];
      } else {
        row.status = 'AWAITING_RETURN'; row.resolution_path = 'RETURN_TO_LOCAL_HUB'; row.return_hub = hubFor(country);
      }
    }
    let rma;
    try {
      rma = (await c.query(
        `INSERT INTO rma_requests (order_id, rma_type, item_value_gbp, evidence_urls, resolution_path, status, rma_code, customer_id, line_refs,
           item_value_order, order_currency, destination_country, delivered_at, offers, return_hub, note)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING *`,
        [order.id, type, fixed(v.gbpValue, 2), evidence, row.resolution_path, row.status, row.rma_code, order.buyer_id, v.refs,
          fixed(v.orderValue, 2), v.currency, country || null, at, row.offers ? JSON.stringify(row.offers) : null, row.return_hub, note])).rows[0];
    } catch (e) {
      if (e.code === '23505') throw fail('RMA_ALREADY_OPEN', 'there is already an open return of this kind for this order', 409);
      throw e;
    }
    if (rma.status === 'AWAITING_RETURN') rma = await issueLabel(c, rma, deps);
    return rma;
  });
}

async function issueLabel(c, rma, deps) {
  const label = await deps.createReturnLabel(rma, rma.return_hub);
  return (await c.query('UPDATE rma_requests SET return_label_ref = $2 WHERE id = $1 RETURNING *', [rma.id, label.ref])).rows[0];
}

// ---------------------------------------------------------------------------------------------------------------
// Money steps (claim → external call → book)
// ---------------------------------------------------------------------------------------------------------------

async function claim(id, from, set) {
  return erp.tx(async (c) => {
    const r = (await c.query('SELECT * FROM rma_requests WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!r) throw fail('RMA_NOT_FOUND', 'return not found', 404);
    if (!from(r)) throw fail('RMA_STATE', `return ${r.rma_code} is ${r.status}${r.resolution_path ? ` (${r.resolution_path})` : ''}`, 409);
    const cols = Object.keys(set);
    return (await c.query(`UPDATE rma_requests SET ${cols.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [id, ...cols.map((k) => set[k])])).rows[0];
  });
}

/** Idempotency key of one refund: the same RMA, path and amount always give the same key (a retry never pays twice). */
const refundKey = (rma, path, orderAmount) => `rma_${rma.rma_code}_${path}_${fixed(cents(orderAmount), 2)}`;
/** A refusal we know Stripe (or our own guard) gave: nothing was paid. Anything else (timeout, network) is unknown. */
const definiteFailure = (e) => Boolean(e && ((typeof e.code === 'string' && /^RMA_/.test(e.code)) || e.status === 402 || e.definite === true));

/** Withdraw a supplier claim opened for an RMA that ends up not compensated. */
async function withdrawDispute(c, rmaId) {
  await c.query("UPDATE supplier_disputes SET status = 'WITHDRAWN' WHERE rma_id = $1 AND status = 'OPEN'", [rmaId]);
  await c.query("UPDATE rma_requests SET supplier_dispute_status = 'NOT_APPLICABLE' WHERE id = $1 AND supplier_dispute_status = 'PENDING'", [rmaId]);
}

/**
 * Card refund of (gbp, orderAmount). The RMA must already be claimed as APPROVED with this path.
 * Definite refusal → back to `previous` (a supplier claim opened for it is withdrawn). Unknown outcome (timeout,
 * network) → stays APPROVED so only a retry with the same key can follow: never another option, never a second payment.
 */
async function payRefund(rma, deps, { path, gbp, orderAmount, kind, previous }) {
  const order = deps.getOrder(rma.order_id);
  let refund;
  try {
    refund = await deps.refundCard(order, orderAmount, refundKey(rma, path, orderAmount));
  } catch (e) {
    if (!definiteFailure(e)) {
      await erp.tx((c) => c.query('UPDATE rma_requests SET note = $2 WHERE id = $1', [rma.id, `Refund outcome unknown, retry the same refund: ${String(e.message).slice(0, 200)}`]));
      throw Object.assign(new Error('The refund could not be confirmed. Retry the same refund; it will not be paid twice.'), { code: 'RMA_REFUND_UNCONFIRMED', status: 502 });
    }
    await erp.tx(async (c) => {
      const keep = previous.status === 'APPROVED'; // an inspected return keeps its agreed amount for the next attempt
      const r = await c.query(`UPDATE rma_requests SET status = $2, resolution_path = $3, note = $4${keep ? '' : ', refund_amount_gbp = NULL, refund_amount_order = NULL'} WHERE id = $1 AND status = 'APPROVED' RETURNING id`,
        [rma.id, previous.status, previous.resolution_path, `Refund failed: ${String(e.message).slice(0, 200)}`]);
      if (r.rows.length && previous.status !== 'APPROVED') await withdrawDispute(c, rma.id);
    });
    throw e;
  }
  return erp.tx(async (c) => {
    await require('../money/ledgerService').postCustomerRefund(c, { rma_id: rma.id, rma_code: rma.rma_code, order_id: rma.order_id, amount_gbp: gbp, kind });
    return (await c.query("UPDATE rma_requests SET status = 'REFUNDED', resolution_path = $2, stripe_refund_id = $3 WHERE id = $1 RETURNING *", [rma.id, path, refund && refund.id ? String(refund.id) : null])).rows[0];
  });
}

async function giveStoreCredit(rma, deps, offer) {
  deps.creditWallet(deps.getOrder(rma.order_id), offer.amount_order, rma);
  return erp.tx(async (c) => {
    await require('../money/ledgerService').postStoreCreditIssued(c, { rma_id: rma.id, rma_code: rma.rma_code, order_id: rma.order_id, value_gbp: rma.item_value_gbp, credit_gbp: offer.amount_gbp });
    return (await c.query("UPDATE rma_requests SET status = 'RESOLVED', resolution_path = 'STORE_CREDIT', store_credit_amount = $2 WHERE id = $1 RETURNING *", [rma.id, offer.amount_order])).rows[0];
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Customer choice (Path 2, low value)
// ---------------------------------------------------------------------------------------------------------------

async function chooseOffer(rmaId, option, options = {}) {
  const deps = depsOf(options);
  if (!OPTIONS.includes(option)) throw fail('RMA_BAD_OPTION', `option must be one of ${OPTIONS.join(', ')}`, 400);
  const current = (await erp.tx((c) => c.query('SELECT * FROM rma_requests WHERE id = $1', [rmaId]))).rows[0];
  if (!current || (options.customerId && current.customer_id !== options.customerId)) throw fail('RMA_NOT_FOUND', 'return not found', 404);
  const offer = (current.offers || []).find((o) => o.option === option);
  if (!offer) throw fail('RMA_STATE', `return ${current.rma_code} has no ${option} offer`, 409);
  // A retry of an interrupted choice (APPROVED with the same path) continues where it stopped.
  const resumable = (path) => (r) => r.status === 'OFFERED' || (r.status === 'APPROVED' && r.resolution_path === path);
  if (option === 'PARTIAL_REFUND_KEEP_ITEM') {
    const r = await claim(rmaId, resumable('PARTIAL_REFUND'), { status: 'APPROVED', resolution_path: 'PARTIAL_REFUND', refund_amount_gbp: offer.amount_gbp, refund_amount_order: offer.amount_order });
    return payRefund(r, deps, { path: 'PARTIAL_REFUND', gbp: offer.amount_gbp, orderAmount: offer.amount_order, kind: 'Partial refund (customer keeps the item)', previous: { status: 'OFFERED', resolution_path: null } });
  }
  if (option === 'STORE_CREDIT') {
    const r = await claim(rmaId, resumable('STORE_CREDIT'), { status: 'APPROVED', resolution_path: 'STORE_CREDIT' });
    return giveStoreCredit(r, deps, offer);
  }
  const r = await claim(rmaId, (x) => x.status === 'OFFERED', { status: 'AWAITING_RETURN', resolution_path: 'RETURN_TO_LOCAL_HUB', return_hub: hubFor(current.destination_country) });
  return erp.tx((c) => issueLabel(c, r, deps));
}

// ---------------------------------------------------------------------------------------------------------------
// Admin decisions
// ---------------------------------------------------------------------------------------------------------------

/** Open the supplier claim for an approved defect (in the claim transaction). Idempotent. */
async function openSupplierDispute(c, rma) {
  const parcels = (await c.query('SELECT supplier_platform, cn_tracking_no, cogs_cnh::text AS cogs FROM inbound_supplier_parcels WHERE order_id = $1 ORDER BY created_at, cn_tracking_no', [rma.order_id])).rows;
  const cogs = parcels.reduce((a, p) => a + scaled(p.cogs, 4), 0n);
  // CNH claim: the defective items' share of what the supplier was paid for the order.
  const part = scaled(rma.item_value_order || 0, 2);
  const order = rma.__order;
  const orderTotal = order ? (order.lines || []).reduce((a, l) => a + cents(l.price) * BigInt(Number(l.qty || 1)), 0n) : 0n;
  const claimCnh = orderTotal > 0n ? share(cogs, part, orderTotal) : cogs;
  await c.query(
    `INSERT INTO supplier_disputes (rma_id, order_id, supplier_platform, cn_tracking_no, claim_amount_cnh, evidence_urls)
     VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (rma_id) DO UPDATE SET status = 'OPEN' WHERE supplier_disputes.status = 'WITHDRAWN'`,
    [rma.id, rma.order_id, parcels[0] ? parcels[0].supplier_platform : 'UNKNOWN', parcels[0] ? parcels[0].cn_tracking_no : null, fixed(claimCnh, 4), rma.evidence_urls || []]);
  await c.query("UPDATE rma_requests SET supplier_dispute_status = 'PENDING' WHERE id = $1 AND supplier_dispute_status = 'NOT_APPLICABLE'", [rma.id]);
}

/**
 * action: 'refund' | 'replacement' | 'reject' | 'close'      { adminId, note }
 *   DAMAGED_DEFECTIVE (UNDER_REVIEW): refund (full item value) or replacement — both open a supplier dispute; reject.
 *   UNDELIVERED_RTS (APPROVED = parcel back at the hub): refund, or close (re-delivered by hand).
 */
async function decideRma(rmaId, action, options = {}) {
  const deps = depsOf(options);
  const adminId = options.adminId;
  if (!adminId) throw fail('RMA_BAD_INPUT', 'adminId is required', 400);
  const note = options.note ? String(options.note).slice(0, 1000) : null;
  const current = (await erp.tx((c) => c.query('SELECT * FROM rma_requests WHERE id = $1', [rmaId]))).rows[0];
  if (!current) throw fail('RMA_NOT_FOUND', 'return not found', 404);
  const decided = { decided_by: String(adminId), decided_at: new Date() };
  const order = deps.getOrder(current.order_id);

  if (action === 'reject') {
    if (!note) throw fail('RMA_NOTE_REQUIRED', 'tell the customer why', 400);
    const r = await claim(rmaId, (x) => ['UNDER_REVIEW', 'OFFERED', 'OPEN'].includes(x.status), { status: 'REJECTED', resolution_path: 'REJECTED', note, ...decided });
    await erp.tx((c) => withdrawDispute(c, r.id));
    if (order) deps.notifyCustomer(order, { kind: 'RMA_UPDATE', rma_code: r.rma_code, status: 'REJECTED', message: `Your return was not accepted: ${note}`, message_ar: `لم يُقبل طلب الإرجاع: ${note}` });
    return r;
  }
  if (action === 'close') {
    return claim(rmaId, (x) => x.rma_type === 'UNDELIVERED_RTS' && ['OPEN', 'APPROVED', 'AWAITING_RETURN'].includes(x.status), { status: 'CLOSED', note, ...decided });
  }
  if (action === 'refund') {
    const okState = (x) => x && ((x.rma_type === 'DAMAGED_DEFECTIVE' && x.status === 'UNDER_REVIEW') || (x.rma_type === 'UNDELIVERED_RTS' && ['APPROVED', 'AWAITING_RETURN'].includes(x.status)))
      || (x.status === 'APPROVED' && x.resolution_path === 'FULL_REFUND'); // resume
    const r = await erp.tx(async (c) => {
      const x = (await c.query('SELECT * FROM rma_requests WHERE id = $1 FOR UPDATE', [rmaId])).rows[0];
      if (!x) throw fail('RMA_NOT_FOUND', 'return not found', 404);
      if (!okState(x)) throw fail('RMA_STATE', `return ${x.rma_code} is ${x.status}: cannot refund`, 409);
      // A refund already agreed (inspected return, interrupted attempt) keeps its amount; a new decision refunds the item value.
      const agreed = x.status === 'APPROVED' && x.resolution_path === 'FULL_REFUND' && x.refund_amount_gbp != null;
      const y = (await c.query(
        `UPDATE rma_requests SET status = 'APPROVED', resolution_path = 'FULL_REFUND',
                refund_amount_gbp = CASE WHEN $4 THEN refund_amount_gbp ELSE item_value_gbp END, refund_amount_order = CASE WHEN $4 THEN refund_amount_order ELSE item_value_order END,
                decided_by = $2, decided_at = now(), note = COALESCE($3, note) WHERE id = $1 RETURNING *`, [rmaId, decided.decided_by, note, agreed])).rows[0];
      if (y.rma_type === 'DAMAGED_DEFECTIVE') await openSupplierDispute(c, { ...y, __order: order });
      // Where a refused refund goes back to, so the admin can act again.
      const previous = x.status !== 'APPROVED' || x.resolution_path !== 'FULL_REFUND' ? { status: x.status, resolution_path: x.resolution_path }
        : { DAMAGED_DEFECTIVE: { status: 'UNDER_REVIEW', resolution_path: null }, CHANGE_OF_MIND: { status: 'APPROVED', resolution_path: 'FULL_REFUND' },
          UNDELIVERED_RTS: { status: 'APPROVED', resolution_path: 'RETURN_TO_LOCAL_HUB' } }[x.rma_type];
      return { y, previous };
    });
    const out = await payRefund(r.y, deps, { path: 'FULL_REFUND', gbp: r.y.refund_amount_gbp, orderAmount: r.y.refund_amount_order, kind: r.y.rma_type === 'CHANGE_OF_MIND' ? 'Refund after return to local hub' : 'Full refund', previous: r.previous });
    if (order) deps.notifyCustomer(order, { kind: 'RMA_UPDATE', rma_code: out.rma_code, status: 'REFUNDED', message: `We refunded ${out.refund_amount_order} ${out.order_currency} to your card.`, message_ar: `أعدنا ${out.refund_amount_order} ${out.order_currency} إلى بطاقتك.` });
    return out;
  }
  if (action === 'replacement') {
    const r = await erp.tx(async (c) => {
      const x = (await c.query('SELECT * FROM rma_requests WHERE id = $1 FOR UPDATE', [rmaId])).rows[0];
      if (!x) throw fail('RMA_NOT_FOUND', 'return not found', 404);
      if (!order) throw fail('RMA_ORDER_NOT_FOUND', 'the order of this return was not found', 404);
      if (!(x.rma_type === 'DAMAGED_DEFECTIVE' && (x.status === 'UNDER_REVIEW' || (x.status === 'APPROVED' && x.resolution_path === 'REPLACEMENT')))) throw fail('RMA_STATE', `return ${x.rma_code} is ${x.status}: cannot replace`, 409);
      const y = (await c.query("UPDATE rma_requests SET status = 'APPROVED', resolution_path = 'REPLACEMENT', decided_by = $2, decided_at = now(), note = COALESCE($3, note) WHERE id = $1 RETURNING *", [rmaId, decided.decided_by, note])).rows[0];
      await openSupplierDispute(c, { ...y, __order: order });
      return y;
    });
    const rep = await deps.createReplacementOrder(order, r.line_refs, r);
    const out = (await erp.tx((c) => c.query("UPDATE rma_requests SET status = 'RESOLVED', replacement_order_id = $2 WHERE id = $1 RETURNING *", [rmaId, rep.id]))).rows[0];
    deps.notifyCustomer(order, { kind: 'RMA_UPDATE', rma_code: out.rma_code, status: 'REPLACEMENT', message: 'A free replacement is on its way. Keep the damaged item.', message_ar: 'بديل مجاني في الطريق إليك. احتفظ بالقطعة التالفة.' });
    return out;
  }
  throw fail('RMA_BAD_ACTION', 'action must be refund, replacement, reject or close', 400);
}

/**
 * The local hub received a return (Path 2 > £45, or a return-for-refund choice) or an uncollected parcel (Path 3).
 * Each line goes into local_hub_inventory. A change-of-mind return becomes APPROVED / FULL_REFUND with the agreed
 * amount (item value, or a lower amount with a note when the item came back damaged); the card refund is sent at once
 * only when `refund: true` (an admin inspecting) — warehouse staff never move money: the admin's refund decision pays it.
 * RTS parcels wait for the admin's refund / close decision.
 * { condition: RESELLABLE | REFURBISH | WRITE_OFF, adminId, refundGbp?, note?, refund? }
 */
async function recordHubInspection(rmaId, options = {}) {
  const deps = depsOf(options);
  const condition = String(options.condition || '').toUpperCase();
  if (!['RESELLABLE', 'REFURBISH', 'WRITE_OFF'].includes(condition)) throw fail('RMA_BAD_INPUT', 'condition must be RESELLABLE, REFURBISH or WRITE_OFF', 400);
  if (!options.adminId) throw fail('RMA_BAD_INPUT', 'adminId is required', 400);
  const note = options.note ? String(options.note).slice(0, 1000) : null;
  const r = await erp.tx(async (c) => {
    const x = (await c.query('SELECT * FROM rma_requests WHERE id = $1 FOR UPDATE', [rmaId])).rows[0];
    if (!x) throw fail('RMA_NOT_FOUND', 'return not found', 404);
    if (x.status !== 'AWAITING_RETURN') throw fail('RMA_STATE', `return ${x.rma_code} is ${x.status}, not AWAITING_RETURN`, 409);
    const order = deps.getOrder(x.order_id) || { lines: [] };
    const status = { RESELLABLE: 'IN_STOCK', REFURBISH: 'REFURBISHING', WRITE_OFF: 'WRITTEN_OFF' }[condition];
    for (const l of (order.lines || []).filter((y) => (x.line_refs || []).includes(String(y.line_no)))) {
      await c.query(
        `INSERT INTO local_hub_inventory (rma_id, order_id, hub_code, listing_id, line_ref, title, qty, condition, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (rma_id, line_ref) DO NOTHING`,
        [x.id, x.order_id, x.return_hub || 'UK-HUB', l.listing_id || null, String(l.line_no), String(l.title || '').slice(0, 200), Number(l.qty || 1), condition, status]);
    }
    let refundGbp = x.item_value_gbp; let refundOrder = x.item_value_order;
    if (options.refundGbp !== undefined && options.refundGbp !== null) {
      const want = cents(options.refundGbp); const full = cents(x.item_value_gbp);
      if (want <= 0n || want > full) throw fail('RMA_BAD_INPUT', `refund must be between 0.01 and ${x.item_value_gbp} GBP`, 400);
      if (want < full && !note) throw fail('RMA_NOTE_REQUIRED', 'explain the deduction to the customer', 400);
      refundGbp = fixed(want, 2); refundOrder = fixed(share(cents(x.item_value_order), want, full), 2);
    }
    if (x.rma_type === 'CHANGE_OF_MIND') {
      const y = (await c.query(
        `UPDATE rma_requests SET inspection_condition = $2, status = 'APPROVED', resolution_path = 'FULL_REFUND', refund_amount_gbp = $3, refund_amount_order = $4,
                decided_by = $5, decided_at = now(), note = COALESCE($6, note) WHERE id = $1 RETURNING *`, [x.id, condition, refundGbp, refundOrder, String(options.adminId), note])).rows[0];
      return { y, refund: { gbp: refundGbp, order: refundOrder } };
    }
    const y = (await c.query("UPDATE rma_requests SET inspection_condition = $2, status = 'APPROVED', note = COALESCE($3, note) WHERE id = $1 RETURNING *", [x.id, condition, note])).rows[0];
    return { y, refund: null };
  });
  if (!r.refund || options.refund !== true) return r.y;
  return payRefund(r.y, deps, { path: 'FULL_REFUND', gbp: r.refund.gbp, orderAmount: r.refund.order, kind: 'Refund after return to local hub', previous: { status: 'APPROVED', resolution_path: 'FULL_REFUND' } });
}

// ---------------------------------------------------------------------------------------------------------------
// Path 3: carrier tracking events
// ---------------------------------------------------------------------------------------------------------------

const TRACKING = ['IN_TRANSIT', 'FAILED_DELIVERY', 'AVAILABLE_FOR_PICKUP', 'RETURNED_TO_SENDER', 'DELIVERED'];

/**
 * One last-mile event for an outbound package (international tracking number). Inside the caller's transaction
 * when options.client is given. Returns { duplicate, alerts, delivered, routed } for the caller to act on after commit.
 * event: { event_id, tracking_no, status, occurred_at, location? }
 */
async function handleCarrierTrackingEvent(event, options = {}) {
  const deps = depsOf(options);
  const status = String(event.status || '').toUpperCase();
  if (!TRACKING.includes(status)) throw fail('RMA_BAD_EVENT', `status must be one of ${TRACKING.join(', ')}`, 400);
  const at = new Date(event.occurred_at || Date.now());
  if (Number.isNaN(at.getTime())) throw fail('RMA_BAD_EVENT', 'occurred_at is not a date', 400);
  return withTx(options, async (c) => {
    const ins = await c.query('INSERT INTO carrier_tracking_events (event_id, tracking_no, status, occurred_at, location) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (event_id) DO NOTHING RETURNING event_id',
      [event.event_id, String(event.tracking_no), status, at, event.location ? String(event.location).slice(0, 200) : null]);
    if (!ins.rows.length) return { duplicate: true, alerts: [], delivered: [], routed: [] };
    // Events can arrive out of order: one older than the latest known event for this parcel is stored, not applied.
    const newer = (await c.query('SELECT 1 FROM carrier_tracking_events WHERE tracking_no = $1 AND occurred_at > $2 AND event_id <> $3 LIMIT 1', [String(event.tracking_no), at, event.event_id])).rows.length;
    if (newer) return { duplicate: false, stale: true, alerts: [], delivered: [], routed: [] };
    const pkg = (await c.query('SELECT consolidation_group_id FROM outbound_packages WHERE international_tracking_no = $1', [String(event.tracking_no)])).rows[0];
    if (!pkg) return { duplicate: false, unknown: true, alerts: [], delivered: [], routed: [] };
    const orderIds = (await c.query('SELECT order_id FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [pkg.consolidation_group_id])).rows.map((r) => r.order_id);
    const out = { duplicate: false, alerts: [], delivered: [], routed: [] };
    for (const orderId of orderIds) {
      const open = (await c.query("SELECT * FROM rma_requests WHERE order_id = $1 AND rma_type = 'UNDELIVERED_RTS' AND status NOT IN ('REJECTED', 'REFUNDED', 'CLOSED', 'RESOLVED') FOR UPDATE", [orderId])).rows[0];
      // A parcel already returned to sender / at the hub is handled there (inspection, refund or close).
      if (open && ['AWAITING_RETURN', 'APPROVED'].includes(open.status)) continue;
      if (status === 'DELIVERED') {
        if (open) await c.query("UPDATE rma_requests SET status = 'CLOSED', carrier_status = 'DELIVERED', note = COALESCE(note, 'Delivered after rescheduling') WHERE id = $1", [open.id]);
        out.delivered.push(orderId);
        continue;
      }
      if (status === 'IN_TRANSIT') continue;
      const order = deps.getOrder(orderId);
      const country = String(order?.shipping_address?.country_code || order?.shipping_address?.country || '').toUpperCase() || null;
      let rma = open;
      if (!rma) {
        const value = await goodsGbp(c, orderId);
        rma = (await c.query(
          `INSERT INTO rma_requests (order_id, rma_type, item_value_gbp, status, rma_code, customer_id, line_refs, item_value_order, order_currency, destination_country, tracking_no)
           VALUES ($1, 'UNDELIVERED_RTS', $2, 'OPEN', $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
          [orderId, fixed(value, 2), code(), order?.buyer_id || null, (order?.lines || []).map((l) => String(l.line_no)),
            order ? fixed((order.lines || []).reduce((a, l) => a + cents(l.price) * BigInt(Number(l.qty || 1)), 0n), 2) : null,
            order ? String(order.currency || '').toUpperCase() || null : null, country, String(event.tracking_no)])).rows[0];
      }
      if (status === 'RETURNED_TO_SENDER') {
        const hub = hubFor(country) || process.env.ERP_RETURN_HUB_UK || 'UK-HUB';
        await c.query("UPDATE rma_requests SET status = 'AWAITING_RETURN', resolution_path = 'RETURN_TO_LOCAL_HUB', return_hub = $2, carrier_status = $3 WHERE id = $1", [rma.id, hub, status]);
        out.routed.push({ order_id: orderId, rma_code: rma.rma_code, hub });
        continue;
      }
      const deadline = new Date(at.getTime() + PICKUP_HOLD_DAYS() * DAYS);
      const changed = rma.carrier_status !== status;
      await c.query("UPDATE rma_requests SET resolution_path = 'RESCHEDULE_DELIVERY', carrier_status = $2, pickup_deadline = $3, customer_alerted_at = CASE WHEN $4 THEN now() ELSE customer_alerted_at END WHERE id = $1",
        [rma.id, status, deadline, changed]);
      if (changed && order) out.alerts.push({ order, alert: { kind: status, tracking_no: String(event.tracking_no), deadline, location: event.location || null, status } });
    }
    return out;
  });
}

/** After commit: customer alerts, delivered orders, admin notice of RTS routing. Never throws. */
async function afterTrackingEvent(result, options = {}) {
  const deps = depsOf(options);
  const at = new Date(options.occurredAt || Date.now());
  for (const a of result.alerts || []) { try { await deps.notifyCustomer(a.order, a.alert); } catch (e) { log.warn(`[rma] alert not sent: ${e.message}`); } }
  for (const id of result.delivered || []) { try { const o = deps.getOrder(id); if (o) await deps.markDelivered(o, at); } catch (e) { log.warn(`[rma] delivered not saved: ${e.message}`); } }
  for (const r of result.routed || []) { try { deps.notifyAdmin(`Uncollected parcel for order ${r.order_id} routed to ${r.hub} (${r.rma_code})`); } catch { /* best effort */ } }
}

// ---------------------------------------------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------------------------------------------

async function listRmas({ status = null, customerId = null, limit = 100 } = {}, options = {}) {
  return withTx(options, async (c) => (await c.query(
    `SELECT r.*, d.status AS dispute_status, d.supplier_platform, d.claim_amount_cnh
       FROM rma_requests r LEFT JOIN supplier_disputes d ON d.rma_id = r.id
      WHERE ($1::text IS NULL OR r.status = $1) AND ($2::text IS NULL OR r.customer_id = $2)
      ORDER BY CASE WHEN r.status IN ('UNDER_REVIEW', 'OFFERED', 'OPEN', 'AWAITING_RETURN', 'APPROVED') THEN 0 ELSE 1 END, r.created_at DESC
      LIMIT $3`, [status, customerId, Math.min(500, Math.max(1, Number(limit) || 100))])).rows);
}

/** What a customer may see of their returns (no internal notes on disputes or costs). */
const customerView = (r) => ({ id: r.id, rma_code: r.rma_code, order_id: r.order_id, type: r.rma_type, status: r.status, resolution: r.resolution_path, offers: r.offers,
  return_hub: r.return_hub, return_label_ref: r.return_label_ref, refund_amount: r.refund_amount_order, store_credit: r.store_credit_amount, currency: r.order_currency,
  replacement_order_id: r.replacement_order_id, created_at: r.created_at });

module.exports = {
  openRma, chooseOffer, decideRma, recordHubInspection, handleCarrierTrackingEvent, afterTrackingEvent, listRmas, customerView,
  hubFor, deliveredAt, setLogger, TYPES, OPTIONS, TRACKING, defaults
};
