// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Orders of the public API, on the partner order engine: the same tables, history, events, cancellations and stock
 * reservations as /api/partner/v1. An order is made from a shipping quote, which fixes destination, contents and price.
 *   direct     products (imported pv_… or KINAN catalogue kv_…) that KINAN buys and ships
 *   warehouse  parcels or a consolidation already in the partner's stock
 * Payment: `wallet` is charged in the same transaction that creates the order; `invoice` waits until KINAN confirms it. */
'use strict';
const pg = require('../pg');
const engine = require('../../partner/orders');
const fulfilment = require('../../partner/fulfilment');
const pricing = require('../../partner/pricing');
const configs = require('./configs');
const wallet = require('./wallet');
const shipping = require('./shipping');
const warehouse = require('./warehouse');
const { sha256 } = require('../crypto');
const { fail, notFound } = require('../errors');
const { canon, history, outbox } = engine.internal;

const J = JSON.stringify; const CANCEL_REASONS = fulfilment.CANCEL_REASONS;

async function view(ctx, id) {
  const l = await pg.one('SELECT * FROM api_order_links WHERE order_id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env]); if (!l) throw notFound('Order');
  const o = await engine.getOrder(ctx, id);
  const parcels = (await pg.q('SELECT id FROM warehouse_parcels WHERE order_id = $1 ORDER BY id', [id])).rows.map((r) => r.id);
  const s = await pg.one(`SELECT id, state, tracking_number FROM api_shipments WHERE order_id = $1 AND state <> 'voided'`, [id]);
  const k = await pg.one(`SELECT id, state, reason_code FROM partner_cancellation WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1`, [id]);
  const opt = l.shipping_option;
  return {
    order_id: o.order_id, external_order_ref: o.external_order_ref, source: l.source, version: o.version, status: o.status, payment_method: l.payment_method, currency: 'EUR',
    items: l.source === 'direct' ? o.items : [], parcel_ids: parcels, totals: o.totals,
    shipping: { shipping_quote_id: l.shipping_quote_id, option_id: opt.option_id, carrier: opt.carrier, service: opt.service, incoterm: opt.incoterm, days_min: opt.days_min, days_max: opt.days_max },
    shipment: s ? { shipment_id: s.id, state: s.state, tracking_number: s.tracking_number } : null, cancellation: k ? { state: k.state, reason_code: k.reason_code } : null,
    ship_to: { ...o.ship_to, postal_code: o.ship_to.postal_code === shipping.NO_POSTAL ? null : o.ship_to.postal_code }, created_at: o.created_at, updated_at: o.updated_at
  };
}

/** The contents fixed by the shipping quote; fields repeated in the order must agree with it. */
function basisOf(q, b) {
  const basis = q.request.basis; const given = ['items', 'parcel_ids', 'consolidation_id'].filter((k) => b[k] !== undefined);
  if (!Object.keys(basis).length) throw fail(422, 'QUOTE_NOT_ORDERABLE', 'This quote was for loose parcels', 'Quote with items, parcel_ids or consolidation_id to place an order.');
  const norm = (k, v) => (k === 'items' ? canon([...v.reduce((m, i) => m.set(i.variant_id, (m.get(i.variant_id) || 0) + i.quantity), new Map())].sort()) : canon(Array.isArray(v) ? [...v].sort() : v));
  for (const k of given) if (basis[k] === undefined || norm(k, basis[k]) !== norm(k, b[k])) throw fail(409, 'QUOTE_MISMATCH', 'The order does not match the shipping quote', `"${k}" differs. Request a quote for what you want to order.`);
  return basis;
}

async function create(ctx, b, idemKey) {
  const hash = sha256(canon(b));
  if (typeof idemKey === 'string') {
    // A retry must get its answer even when the quote has expired or the goods are already allocated to that very order
    const seen = await pg.one(`SELECT request_hash, resource_id FROM partner_idempotency WHERE env = $1 AND store_id = $2 AND operation = 'orders.create' AND key = $3`, [ctx.env, ctx.store.id, idemKey]);
    if (seen && seen.request_hash !== hash) throw fail(409, 'IDEMPOTENCY_CONFLICT', 'Idempotency key reused with a different body', 'Use a new Idempotency-Key for a different order.');
    if (seen?.resource_id) return { $status: 201, body: await view(ctx, seen.resource_id), replayed: true };
  }
  const { quote, option } = await shipping.findOption(ctx, b.shipping_quote_id, b.option_id);
  const basis = basisOf(quote, b); const dest = quote.request.destination; const a = b.shipping_address;
  const same = (x, y) => String(x || '').toUpperCase().replace(/[\s-]/g, '') === String(y || '').toUpperCase().replace(/[\s-]/g, '');
  if (!same(a.country, dest.country) || !same(a.postal_code, dest.postal_code)) throw fail(409, 'QUOTE_MISMATCH', 'The address does not match the shipping quote', 'Country and postal code must be the ones that were quoted.');
  if (!(await configs.shippable(a))) throw fail(422, 'UNSUPPORTED_DESTINATION', 'KINAN does not ship there');

  const direct = !!basis.items; let lines; let fees = 0; let stock = null;
  if (direct) lines = (await require('./products').resolveVariants(ctx, basis.items)).map((l) => ({ ...l, ships_from: quote.request.origin.country }));
  else {
    stock = await warehouse.stock(ctx, basis); fees = stock.fee_minor;
    lines = stock.parcels.map((p) => ({ ships_from: stock.origin.country, variant_id: p.id, product_id: p.id, quantity: 1, unit_ex_tax_minor: 0, line_ex_tax_minor: 0, cost_minor: 0, controlled: false }));
  }
  const goods = lines.reduce((s, l) => s + l.line_ex_tax_minor, 0);
  // Duty and tax were worked out for the goods' value at the time of the quote
  if (direct && goods > Math.round(quote.request.goods.value * 100)) throw fail(409, 'PRICE_CHANGED', 'A price has gone up since the quote', 'Request a new shipping quote.');
  const totals = { items_ex_tax_minor: goods, shipping_ex_tax_minor: option.shipping_minor, duties_minor: option.duties_minor, handling_minor: fees + option.customs_fees_minor, tax_minor: option.taxes_minor };
  totals.payable_minor = Object.values(totals).reduce((s, v) => s + v, 0);
  const k = pricing.contribution(goods + option.shipping_minor + fees, lines.reduce((s, l) => s + l.cost_minor, 0) + option.cost_minor);
  const charges = [{ type: 'items', payer: 'merchant', included_in_payable: true }, { type: 'shipping', payer: 'merchant', included_in_payable: true }, { type: 'duties', payer: option.incoterm === 'DDU' ? 'receiver' : 'merchant', included_in_payable: option.incoterm === 'DDP', estimate: option.estimate }];
  const quoteId = `pq_${sha256(`${ctx.env}:${ctx.store.id}:${idemKey}:${hash}:${option.option_id}`).slice(0, 24)}`; const postal = String(a.postal_code || '').toUpperCase().replace(/[\s-]/g, '') || shipping.NO_POSTAL;
  await pg.q(`INSERT INTO partner_quote (id, env, store_id, price_list_version, currency, dest_country, dest_postal, lines, totals, charges, contribution_minor, margin_bp, expires_at) VALUES ($1,$2,$3,1,'EUR',$4,$5,$6,$7,$8,$9,$10, now() + interval '5 minutes')
    ON CONFLICT (id) DO UPDATE SET lines = EXCLUDED.lines, totals = EXCLUDED.totals, charges = EXCLUDED.charges, contribution_minor = EXCLUDED.contribution_minor, margin_bp = EXCLUDED.margin_bp, expires_at = EXCLUDED.expires_at WHERE NOT EXISTS (SELECT 1 FROM partner_order o WHERE o.quote_id = EXCLUDED.id)`,
  [quoteId, ctx.env, ctx.store.id, dest.country, postal, J(lines), J(totals), J(charges), k.contribution_minor, Math.floor(k.margin * 10000)]);

  /** Runs inside the transaction that creates the order: link it, take the stock, take the money. All or nothing. */
  const inTransaction = async (c, order) => {
    await c.query('INSERT INTO api_order_links (order_id, partner_id, key_id, env, source, payment_method, shipping_quote_id, shipping_option) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [order.id, ctx.partner.id, ctx.key.id, ctx.env, direct ? 'direct' : 'warehouse', b.payment_method, quote.id, J(option)]);
    if (stock) {
      const now = await warehouse.stock(ctx, basis, c); // read again under lock: another order may have taken it
      if (now.fee_minor !== fees) throw fail(409, 'PRICE_CHANGED', 'Warehouse fees changed', 'Try again.');
      await warehouse.allocate(c, order.id, now, basis.consolidation_id);
    }
    if (b.payment_method !== 'wallet') return order;
    await wallet.book(c, { partner_id: ctx.partner.id, env: ctx.env, type: 'order', amount_minor: -order.commercial.totals.payable_minor, reference: order.id, description: `Order ${order.external_order_ref}` });
    const paid = (await c.query(`UPDATE partner_order SET payment_state = 'settled', version = version + 1, updated_at = now() WHERE id = $1 RETURNING *`, [order.id])).rows[0];
    await history(c, order.id, 'payment', 'pending', 'settled', 'wallet', `key:${ctx.key.id}`); await outbox(c, ctx.env, ctx.store.id, 'order.updated', paid);
    return paid;
  };
  const { email, ...addr } = a;
  const out = await engine.createOrder(ctx, { quote_id: quoteId, external_order_ref: b.external_order_ref, shipping_address: { ...addr, ...(email ? { email } : {}), country: dest.country, postal_code: a.postal_code || shipping.NO_POSTAL } }, idemKey, { requestHash: hash, inTransaction });
  if (b.payment_method === 'wallet' && !out.replayed) await engine.fulfilmentWorker(ctx.env); // paid: confirm now rather than at the worker's next round
  return { $status: 201, body: await view(ctx, out.body.order_id), replayed: out.replayed };
}

async function list(ctx, { state, limit = 50, cursor, external_order_ref: ref }) {
  const where = ['order_id IN (SELECT id FROM partner_order WHERE store_id = $3' + (state ? ' AND fulfillment_state = $4' : '') + (ref ? ` AND external_order_ref = $${state ? 5 : 4}` : '') + ')'];
  const r = await require('./page')(ctx, '(SELECT order_id AS id, * FROM api_order_links) l', { type: `orders:${state || ''}:${ref ? sha256(ref).slice(0, 8) : ''}`, where, values: [ctx.store.id, ...(state ? [state] : []), ...(ref ? [ref] : [])], limit, cursor });
  const data = []; for (const x of r.rows) data.push(await view(ctx, x.order_id));
  return { data, next_cursor: r.next_cursor };
}

async function cancel(ctx, id, b, idemKey) {
  await view(ctx, id);
  const s = await pg.one(`SELECT state FROM api_shipments WHERE order_id = $1 AND state <> 'voided'`, [id]);
  if (s && s.state !== 'label_created') throw fail(409, 'ORDER_NOT_CANCELLABLE', 'The order has already shipped');
  const out = await fulfilment.requestCancellation(ctx, id, b, idemKey);
  await reconcileOrder(id);
  return { $status: 201, body: await view(ctx, id), replayed: out.replayed };
}

/** A cancelled order gives the money and the stock back, and its unused label is voided. Exactly once, whoever calls. */
async function reconcileOrder(id) {
  return pg.tx(async (c) => {
    const o = (await c.query('SELECT * FROM partner_order WHERE id = $1 FOR UPDATE', [id])).rows[0]; const l = (await c.query('SELECT * FROM api_order_links WHERE order_id = $1', [id])).rows[0];
    if (!l || o.fulfillment_state !== 'cancelled') return false;
    await warehouse.moveStock(c, id, 'stored');
    await c.query(`UPDATE api_shipments SET state = 'voided', events = events || $2::jsonb, version = version + 1, updated_at = now() WHERE order_id = $1 AND state = 'label_created'`, [id, J([{ at: new Date().toISOString(), state: 'voided' }])]);
    const paid = (await c.query(`SELECT amount_minor FROM api_wallet_entries WHERE partner_id = $1 AND env = $2 AND type = 'order' AND reference = $3`, [l.partner_id, l.env, id])).rows[0];
    if (paid) await wallet.book(c, { partner_id: l.partner_id, env: l.env, type: 'refund', amount_minor: -Number(paid.amount_minor), reference: id, description: `Cancelled order ${o.external_order_ref}` });
    return true;
  });
}
/** Worker: cancellations that KINAN accepted later, or an answer that was interrupted. */
async function reconcile() {
  const due = (await pg.q(`SELECT o.id FROM partner_order o JOIN api_order_links l ON l.order_id = o.id WHERE o.fulfillment_state = 'cancelled' AND (
      EXISTS (SELECT 1 FROM warehouse_parcels w WHERE w.order_id = o.id) OR EXISTS (SELECT 1 FROM api_shipments s WHERE s.order_id = o.id AND s.state = 'label_created')
      OR (EXISTS (SELECT 1 FROM api_wallet_entries e WHERE e.partner_id = l.partner_id AND e.env = l.env AND e.type = 'order' AND e.reference = o.id) AND NOT EXISTS (SELECT 1 FROM api_wallet_entries e WHERE e.partner_id = l.partner_id AND e.env = l.env AND e.type = 'refund' AND e.reference = o.id))) LIMIT 100`)).rows;
  for (const r of due) await reconcileOrder(r.id);
  return due.length;
}
/** Production orders stay closed: real buying, tax documents and fulfilment need the owner's decision first. */
function open(ctx) { if (ctx.env === 'live') throw fail(403, 'PRODUCTION_LOCKED', 'Production orders are not open yet', 'Test the whole flow with a sandbox key.'); }
module.exports = { create, list, view, cancel, reconcile, reconcileOrder, open, CANCEL_REASONS };
