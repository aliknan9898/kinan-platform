// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Affiliate clicks, orders and expected commission. Everything about money comes from the provider's signed events;
 * KINAN computes no commission of its own. A conversion is not tied to a click unless the provider documents a sub-ID.
 */
const crypto = require('crypto');
const pg = require('../pg');
const providers = require('../providers');
const { format } = require('../money');

const click = ({ app, offer, decision }) => pg.one('INSERT INTO kg_click (app, provider, offer_id, customer_country, use_country, decision_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
  [app, offer.provider, offer.id, decision.customer_country, offer.country, decision.id]);

/** An order may move forward only: a late "pending" never undoes "completed", and "refunded" is final. */
const NEXT = { pending: ['pending', 'completed', 'failed', 'refunded'], failed: ['failed', 'completed', 'refunded'], completed: ['completed', 'refunded', 'failed'], refunded: ['refunded'] };

async function applyConversion(c, provider, v) {
  const made = (await c.query(`INSERT INTO kg_conversion (provider, provider_order_id, status, currency, order_total_micros, commission_micros, commission_rate, event_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (provider, provider_order_id) DO NOTHING RETURNING id`,
  [provider, v.order_id, v.status, v.currency, v.total_micros, v.commission_micros, v.rate, v.at])).rows[0];
  const row = (await c.query('SELECT * FROM kg_conversion WHERE provider = $1 AND provider_order_id = $2 FOR UPDATE', [provider, v.order_id])).rows[0];
  if (!made) {
    if (row.currency !== v.currency) return { outcome: 'currency_changed' };
    if (v.at < new Date(row.event_at) || !NEXT[row.status].includes(v.status)) return { outcome: 'out_of_order' };
    await c.query('UPDATE kg_conversion SET status = $2, order_total_micros = $3, commission_micros = $4, commission_rate = $5, event_at = $6, updated_at = now() WHERE id = $1',
      [row.id, v.status, v.total_micros, v.commission_micros, v.rate, v.at]);
  }
  // The entries of an order always add up to what is expected now: the commission of a completed order, else nothing
  const target = v.status === 'completed' ? v.commission_micros : 0;
  const sum = Number((await c.query('SELECT coalesce(sum(amount_micros), 0) AS n FROM kg_commission_entry WHERE conversion_id = $1', [row.id])).rows[0].n);
  const delta = target - sum;
  return { outcome: 'applied', entry: delta ? { conversion: row.id, kind: target === 0 ? 'reversal' : sum === 0 ? 'accrual' : 'adjustment', delta, currency: v.currency } : null };
}

/** One signed webhook call → { status, body }. Safe to repeat: the event, the order and its entry are saved together or not at all. */
async function receive(providerId, rawBody, headers) {
  const adapter = providers.get(providerId);
  if (!adapter?.verifyEvent(rawBody, headers)) return { status: 401, body: { error: 'invalid signature' } };
  let event; try { event = JSON.parse(rawBody); } catch { return { status: 400, body: { error: 'bad json' } }; }
  const { type, conversion, invalid, order_id } = adapter.parseConversion(event);
  const digest = crypto.createHash('sha256').update(rawBody).digest('hex');
  const outcome = await pg.tx(async (c) => {
    const ev = (await c.query(`INSERT INTO kg_provider_event (provider, digest, event_type, provider_order_id, outcome) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (provider, digest) DO UPDATE SET deliveries = kg_provider_event.deliveries + 1, last_delivery_at = now() RETURNING id, deliveries`,
    [providerId, digest, type, conversion?.order_id || order_id || null, conversion ? 'applied' : invalid ? `invalid_${invalid}` : 'ignored'])).rows[0];
    if (ev.deliveries > 1) return 'duplicate';
    if (!conversion) return invalid ? `invalid_${invalid}` : 'ignored';
    const out = await applyConversion(c, providerId, conversion);
    if (out.outcome !== 'applied') await c.query('UPDATE kg_provider_event SET outcome = $2 WHERE id = $1', [ev.id, out.outcome]);
    if (out.entry) await c.query('INSERT INTO kg_commission_entry (conversion_id, event_id, kind, amount_micros, currency) VALUES ($1, $2, $3, $4, $5)', [out.entry.conversion, ev.id, out.entry.kind, out.entry.delta, out.entry.currency]);
    return out.outcome;
  });
  // Problem events are kept with their outcome for the owner; sending them again would not change them, so the answer is 200
  if (!['applied', 'duplicate', 'ignored'].includes(outcome)) console.warn(`[global] ${providerId} event needs a look: ${outcome}`);
  return { status: 200, body: { code: 200, status: 'success', outcome } };
}

/** Totals per provider and currency, never added across currencies. */
async function report({ days = 30 } = {}) {
  const span = Math.min(366, Math.max(1, Math.trunc(Number(days)) || 30));
  const [clicks, orders, entries, problems] = await Promise.all([
    pg.q('SELECT provider, use_country, count(*) AS n FROM kg_click WHERE created_at >= now() - make_interval(days => $1) GROUP BY 1, 2 ORDER BY 3 DESC, 2 LIMIT 300', [span]),
    pg.q('SELECT provider, currency, status, count(*) AS n, sum(order_total_micros) AS total FROM kg_conversion WHERE created_at >= now() - make_interval(days => $1) GROUP BY 1, 2, 3 ORDER BY 1, 2, 3', [span]),
    pg.q('SELECT v.provider, e.currency, sum(e.amount_micros) AS total FROM kg_commission_entry e JOIN kg_conversion v ON v.id = e.conversion_id WHERE e.created_at >= now() - make_interval(days => $1) GROUP BY 1, 2 ORDER BY 1, 2', [span]),
    pg.q("SELECT id, provider, event_type, provider_order_id, outcome, received_at FROM kg_provider_event WHERE outcome NOT IN ('applied', 'ignored') ORDER BY id DESC LIMIT 50")
  ]);
  return {
    days: span,
    clicks: clicks.rows.map((r) => ({ provider: r.provider, country: r.use_country, clicks: Number(r.n) })),
    orders: orders.rows.map((r) => ({ provider: r.provider, currency: r.currency, status: r.status, orders: Number(r.n), total: format(r.total) })),
    expected_commission: entries.rows.map((r) => ({ provider: r.provider, currency: r.currency, amount: format(r.total) })),
    events_to_check: problems.rows.map((r) => ({ ...r, id: String(r.id) })),
    note: 'Expected commission is what the provider reported, not money received. Orders are not matched to clicks.'
  };
}

module.exports = { click, receive, report };
