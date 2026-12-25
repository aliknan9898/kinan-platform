// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The single ERP entry point for a paid shop order, meant to be called from the Stripe webhook once a payment is
   confirmed (NOT wired yet: owner approval required, see docs/logistics/ERP_DEPLOYMENT.md):
     1. read Stripe's real fee (balance transaction) — before the transaction, so a slow Stripe never holds a lock;
     2. one transaction: book the payment (ledgerService.postCustomerOrderPaid), join / open the consolidation group
        (autoConsolidationService), and record the auto-pay decision for the supplier purchase (1400 CNH / £150 caps).
   Idempotent: a replayed webhook returns the same group and books nothing twice. */
'use strict';
const erp = require('../../erp/pg');
const { scaled, fixed } = require('../../erp/calc');

/** goods + shipping in the order currency, from a shop order document. */
function amountsOf(order) {
  const total = scaled(String(order.total ?? 0), 2, 'total');
  const ship = scaled(String((order.shipping_fee ?? 0) + (order.packaging_fee ?? 0)), 2, 'shipping');
  if (total <= 0n || ship < 0n || ship >= total) throw Object.assign(new Error(`order ${order.id}: total and shipping do not add up`), { code: 'ERP_BAD_ORDER', status: 409 });
  return { goods: fixed(total - ship, 2), shipping: fixed(ship, 2) };
}

/** Supplier cost estimate for the auto-pay check: Σ cost_cny × qty (null when the lines carry no cost). */
function supplierCnhOf(order) {
  const lines = order.lines || [];
  if (!lines.length || lines.some((l) => !(Number(l.cost_cny) > 0))) return null;
  return fixed(lines.reduce((a, l) => a + scaled(String(l.cost_cny), 4) * BigInt(Number(l.qty || 1)), 0n), 4);
}

/**
 * order: shop order document (id, buyer_id, currency, total, shipping_fee, lines, shipping_address, payment.intent_id)
 * options: { stripeApi, now, fxRateToGbp (non-GBP orders without a Stripe exchange rate) }
 */
async function onOrderPaid(order, options = {}) {
  const L = require('../money/ledgerService');
  const A = require('../shipping/autoConsolidationService');
  const pi = order.payment && (order.payment.intent_id || order.payment.payment_intent_id);
  if (!pi) throw Object.assign(new Error(`order ${order.id} has no payment intent`), { code: 'ERP_BAD_ORDER', status: 409 });
  const { goods, shipping } = amountsOf(order);
  const orderData = { order_id: order.id, payment_intent_id: pi, currency: String(order.currency).toUpperCase(), goods_amount: goods, shipping_amount: shipping, fx_rate_to_gbp: options.fxRateToGbp };
  orderData.settlement = await L.resolveStripeSettlement(orderData, options.stripeApi ? { stripeApi: options.stripeApi } : {});
  return erp.tx(async (c) => {
    const posting = await L.postCustomerOrderPaid(c, orderData);
    const group = await A.assignOrderToConsolidationGroup(order, { client: c, now: options.now });
    const cnh = supplierCnhOf(order);
    const orderGbp = (await c.query("SELECT COALESCE(SUM(amount_gbp), 0)::text AS s FROM ledger_entries WHERE order_id = $1 AND entry_type = 'CREDIT' AND account_code IN ('SALES_REVENUE', 'SHIPPING_COLLECTED')", [order.id])).rows[0].s;
    const autopay = cnh ? await L.reserveAutoPay(c, { orderId: order.id, amountCnh: cnh, orderGbp, now: options.now }) : null;
    return { posting, group, autopay, settlement_source: orderData.settlement.source };
  });
}

module.exports = { onOrderPaid, amountsOf, supplierCnhOf };
