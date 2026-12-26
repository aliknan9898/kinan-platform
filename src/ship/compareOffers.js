// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Choosing between Kinan Ship offers. Uses only what the offers and Kinan's own bookings say: no invented scores.
 *
 *  - best value: price and speed of the offers that can be booked, against each other (60% price, 40% days). Offers that
 *    leave duties to the receiver are compared WITH the estimated duties, so leaving them out does not look cheaper.
 *  - recommend(): for staff. Adds the wish (price, speed, value), a deadline, required terms and the route priorities set in
 *    Admin. Customers are never shown a recommendation that a Kinan priority has influenced.
 *  - reliability(): share of parcels delivered on time, from real bookings only, and only from MIN_SAMPLE deliveries on.
 */
const db = require('../db');

const MIN_SAMPLE = 10; const PRIORITY = [0.15, 0.1, 0.05];
const WEIGHTS = { price: [0.85, 0.15], speed: [0.15, 0.85], value: [0.6, 0.4] };

const EASE = 3; // days: 1 against 4 days matters, but not four times as much
const comparable = (o) => o.price_minor + (o.receiver_duties_minor || 0);
/** 0–1 per offer: how close it is to the cheapest and the fastest of the group. */
function scores(options, wish = 'value') {
  const price = Math.min(...options.map(comparable)); const days = Math.min(...options.map((o) => o.days_max));
  const [wp, wd] = WEIGHTS[wish];
  return new Map(options.map((o) => [o.id, wp * (price / comparable(o)) + wd * ((days + EASE) / (o.days_max + EASE))]));
}
const top = (options, score) => [...options].sort((a, b) => score.get(b.id) - score.get(a.id) || a.price_minor - b.price_minor || a.id.localeCompare(b.id))[0] || null;
/** EXW leaves work to the customer, so it is only compared with other EXW offers. */
function comparableGroup(options) { const ok = options.filter((o) => o.bookable); const full = ok.filter((o) => o.incoterm !== 'EXW'); return full.length ? full : ok; }
function bestValue(options) { const g = comparableGroup(options); return g.length ? top(g, scores(g)) : null; }

/** Provider order for a route: the most specific rule wins. */
function priorityFor(rules, from, to) {
  const fit = (rules || []).filter((r) => (r.from === '*' || r.from === from) && (r.to === '*' || r.to === to));
  return fit.sort((a, b) => ((b.from !== '*') + (b.to !== '*')) - ((a.from !== '*') + (a.to !== '*')))[0]?.providers || [];
}

function recommend(options, { wish = 'value', deadline_days: deadline = null, incoterm = null, priority = [], reliability: rel = {} } = {}) {
  let list = options.filter((o) => o.bookable);
  if (!list.length) return { option_id: null, reasons: ['nothing_bookable'] };
  if (incoterm) list = list.filter((o) => o.incoterm === incoterm);
  if (!list.length) return { option_id: null, reasons: ['no_offer_with_terms'] };
  if (deadline) list = list.filter((o) => o.days_max <= deadline);
  if (!list.length) return { option_id: null, reasons: ['none_meets_deadline'] };
  const group = comparableGroup(list); const base = scores(group, wish); const plain = top(group, base);
  const adjusted = new Map(group.map((o) => {
    const p = priority.indexOf(o.id.split(':')[0]); const r = rel[o.carrier]?.on_time;
    return [o.id, base.get(o.id) + (p >= 0 ? PRIORITY[Math.min(p, 2)] : 0) - (r === undefined || r === null ? 0 : (1 - r) * 0.2)];
  }));
  const best = top(group, adjusted);
  return { option_id: best.id, reasons: [`wish_${wish}`, ...(deadline ? ['meets_deadline'] : []), ...(incoterm ? ['terms_as_asked'] : []), ...(best !== plain ? ['route_priority_or_reliability'] : [])] };
}

/** Business days between two moments (UTC, Monday to Friday), the way carriers count delivery times. */
function businessDays(from, to) {
  let n = 0; const d = new Date(from); d.setUTCHours(12, 0, 0, 0); const end = new Date(to); end.setUTCHours(12, 0, 0, 0);
  while (d < end && n < 400) { d.setUTCDate(d.getUTCDate() + 1); if (![0, 6].includes(d.getUTCDay())) n += 1; }
  return n;
}
const at = (b, status) => (b.events || []).find((e) => e.status === status)?.at || null;
const deliveredAt = (b) => b.track?.delivered_at || at(b, 'delivered');

/** Per carrier: bookings, on-time share, costs. Example bookings and refunds are left out of the money and the shares. */
function report(bookings = db.ship_bookings.all()) {
  const out = {};
  for (const b of bookings.filter((x) => !x.demo && x.payment?.paid_at)) {
    const r = out[b.option.carrier] ||= { carrier: b.option.carrier, paid: 0, delivered: 0, late: 0, refunded: 0, attention: 0, revenue_minor: 0, carrier_cost_minor: 0 };
    r.paid += 1;
    if (b.status === 'refunded' || b.status === 'refunding') { r.refunded += 1; continue; }
    if (b.status === 'attention') r.attention += 1;
    if (b.tracking) { r.revenue_minor += b.price_minor; r.carrier_cost_minor += b.carrier_cost_minor ?? b.option.cost_minor; }
    const [start, end] = [at(b, 'booked'), deliveredAt(b)];
    if (b.status === 'delivered' && start && end) { r.delivered += 1; if (businessDays(start, end) > b.option.days_max) r.late += 1; }
  }
  return Object.values(out).map((r) => ({ ...r, on_time: r.delivered >= MIN_SAMPLE ? Math.round((1 - r.late / r.delivered) * 100) / 100 : null })).sort((a, b) => b.paid - a.paid);
}
const reliability = () => Object.fromEntries(report().filter((r) => r.on_time !== null).map((r) => [r.carrier, { on_time: r.on_time, deliveries: r.delivered }]));

module.exports = { bestValue, recommend, priorityFor, report, reliability, businessDays, MIN_SAMPLE };
