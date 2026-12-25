// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Shipping: worldwide quotes (DDP and DDU), shipments with labels, and tracking.
 *   price = carrier cost + KINAN's share: the provider's or the general markup, never less than the minimum profit nor
 *           the partner engine's margin floor.
 *   DDP adds estimated duty, tax and customs fees, so the receiver pays nothing. DDU leaves them to the receiver; the
 *   estimate is shown as information. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const db = require('../../db');
const configs = require('./configs');
const events = require('./events');
const providers = require('../providers/shipping/registry');
const floors = require('../../partner/pricing');
const ddp = require('../../ship/ddp');
const carriers = require('../../services/shipping/carriers/catalog');
const engine = require('../../partner/orders').internal;
const { fail, invalid, notFound, conflict } = require('../errors');

const J = JSON.stringify; const QUOTE_MIN = 60; const TIMEOUT_MS = 8000;
const iso = (d) => (d ? new Date(d).toISOString() : null);

// ---------- quotes ----------
/** One box for loose items: a cube of 6 litres per kilogram, at least 10 cm wide. */
function boxFor(grams) { const side = Math.max(100, Math.round(Math.cbrt((grams / 1000) * 6e6))); return { weight_grams: grams, length_mm: side, width_mm: side, height_mm: side }; }
/** Where the goods are and what they are, from exactly one of: parcels, parcel_ids, consolidation_id, items. */
async function goodsOf(ctx, b) {
  const given = ['parcels', 'parcel_ids', 'consolidation_id', 'items'].filter((k) => b[k] !== undefined);
  if (given.length !== 1) throw invalid('parcels', 'Send exactly one of parcels, parcel_ids, consolidation_id, items');
  if (b.parcel_ids || b.consolidation_id) {
    const s = await require('./warehouse').stock(ctx, b);
    return { basis: b.consolidation_id ? { consolidation_id: b.consolidation_id } : { parcel_ids: [...b.parcel_ids].sort() }, origin: s.origin, boxes: s.boxes, value: s.value_minor, description: s.description, kinds: s.kinds };
  }
  const l = await require('./warehouse').location(ctx, b.warehouse_id); const origin = { country: l.address.country, city: l.address.city, postal_code: l.address.postal_code || '' };
  if (b.items) {
    const lines = await require('./products').resolveVariants(ctx, b.items); const grams = lines.reduce((a, x) => a + x.weight_grams, 0);
    if (grams > 7e4) throw fail(422, 'SHIPMENT_TOO_HEAVY', 'At most 70 kg per order', 'Split the order.');
    return { basis: { items: lines.map(({ variant_id, quantity }) => ({ variant_id, quantity })) }, origin, boxes: [boxFor(grams)], value: lines.reduce((a, x) => a + x.line_ex_tax_minor, 0), description: lines.map((x) => x.title).join(', ').slice(0, 100), kinds: lines.length };
  }
  return { basis: {}, origin: b.origin ? { country: b.origin.country, city: b.origin.city || '', postal_code: b.origin.postal_code || '' } : origin, boxes: b.parcels.map((p) => ({ weight_grams: p.weight_grams, length_mm: p.length_mm, width_mm: p.width_mm, height_mm: p.height_mm })), value: 0, description: '', kinds: 1 };
}
function shipmentFor(g, to, goods) {
  const parcels = g.boxes.map((p) => ({ weight_kg: p.weight_grams / 1000, length_cm: Math.ceil(p.length_mm / 10), width_cm: Math.ceil(p.width_mm / 10), height_cm: Math.ceil(p.height_mm / 10) }));
  const chargeable = parcels.reduce((a, p) => a + Math.ceil(Math.max(p.weight_kg, (p.length_cm * p.width_cm * p.height_cm) / 5000) * 2) / 2, 0);
  return { from: g.origin, to: { country: to.country, city: to.city || '', postal_code: to.postal_code || '', region: to.region || '' }, parcels, goods, chargeable_kg: chargeable };
}
async function ask(adapter, shipment) {
  const ctl = new AbortController(); let timer;
  try {
    const late = new Promise((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')); }, TIMEOUT_MS); });
    const rows = await Promise.race([Promise.resolve().then(() => adapter.quote(shipment, { signal: ctl.signal })), late]);
    return rows.filter((r) => r && r.currency === 'EUR' && Number.isInteger(r.cost_minor) && r.cost_minor > 0 && Number.isInteger(r.days_min) && Number.isInteger(r.days_max));
  } finally { clearTimeout(timer); }
}
/** Approximate price in another currency at today's rate, or null when KINAN has no rate for it. Orders are charged in EUR. */
function inCurrency(minor, currency) {
  if (!currency || currency === 'EUR') return null;
  const s = db.settings.get('set_fx'); const rate = (c) => (s && c === s.base ? 1 : s?.rates?.[c]);
  return rate('EUR') > 0 && rate(currency) > 0 ? { currency, amount: Math.round((minor / 100) * (rate(currency) / rate('EUR')) * 100) / 100, approximate: true } : null;
}
const optionView = ({ provider_id: p, cost_minor: c, code, ...o }) => o;
const quoteView = (q, currency) => ({ shipping_quote_id: q.id, currency: 'EUR', expires_at: iso(q.expires_at), origin: { country: q.request.origin.country }, destination: q.request.destination, chargeable_weight_kg: q.request.chargeable_kg, basis: q.request.basis, options: q.options.map((o) => ({ ...optionView(o), ...(currency && currency !== 'EUR' ? { display_total: inCurrency(o.total_minor, currency) } : {}) })) });

async function quote(ctx, b) {
  const to = { ...b.destination, country: b.destination.country.toUpperCase() };
  if (!(await configs.shippable(to))) throw fail(422, 'UNSUPPORTED_DESTINATION', 'KINAN does not ship there', `Destination ${to.country} is not available.`);
  const g = await goodsOf(ctx, b);
  const goods = { value: (b.goods?.value_minor ?? g.value) / 100, description: b.goods?.description || g.description, items: Math.min(50, b.goods?.kinds || g.kinds) };
  // The declared value of an order is what the goods cost: customs must never be told less than that
  if (b.goods?.value_minor !== undefined && b.goods.value_minor < g.value) throw invalid('goods.value_minor', `Not below the value of the goods (${g.value})`);
  const s = shipmentFor(g, to, goods); const customs = ddp.customsExpected(s.from.country, s.to.country);
  if (customs && !(goods.value > 0)) throw invalid('goods.value_minor', 'Customs needs the value of the goods', 'required');
  const rows = (await pg.q('SELECT * FROM shipping_providers WHERE env = $1 AND enabled ORDER BY priority, id', [ctx.env])).rows.filter((p) => !p.countries.length || p.countries.includes(to.country)).map((p) => ({ ...p, code: providers.get(p.adapter) })).filter((p) => p.code && p.code.ready());
  if (!rows.length) throw fail(503, 'NO_SHIPPING_PROVIDER', 'No shipping provider is available for this destination');
  const prices = await configs.get('pricing');
  const answers = await Promise.allSettled(rows.map((p) => ask(p.code, s)));
  answers.forEach((a, i) => { if (a.status === 'rejected') console.warn(`[public-api] ${rows[i].id} gave no prices: ${a.reason?.message}`); });
  if (answers.every((a) => a.status === 'rejected')) throw fail(503, 'TEMPORARILY_UNAVAILABLE', 'Carriers did not answer', 'Try again in a few minutes.');
  const options = [];
  answers.forEach((a, i) => { if (a.status !== 'fulfilled') return; const p = rows[i]; const pct = p.markup_pct === null ? prices.shipping_markup_pct : Number(p.markup_pct);
    for (const r of a.value) {
      const ship = Math.max(floors.floorMinor(r.cost_minor), r.cost_minor + Math.max(Math.ceil(r.cost_minor * pct / 100), prices.shipping_min_profit_minor));
      const est = ddp.estimate(s, ship); const base = { provider_id: p.id, code: String(r.code), cost_minor: r.cost_minor, carrier: r.carrier, service: r.service, days_min: r.days_min, days_max: r.days_max, tracked: r.tracked !== false, shipping_minor: ship };
      const id = (t) => `${p.id}:${r.code}:${t}`.toLowerCase();
      if (ddp.ddpAllowed(r, s)) { const fee = customs ? prices.ddp_fee_minor : 0; options.push({ option_id: id('DDP'), incoterm: 'DDP', ...base, duties_minor: est.duty_minor, taxes_minor: est.tax_minor, customs_fees_minor: est.fees_minor + fee, total_minor: ship + est.total_minor + fee, receiver_pays_minor: 0, estimate: est.status }); }
      if (customs) options.push({ option_id: id('DDU'), incoterm: 'DDU', ...base, duties_minor: 0, taxes_minor: 0, customs_fees_minor: 0, total_minor: ship, receiver_pays_minor: est.total_minor, estimate: est.status });
    } });
  const offered = options.filter((o) => !b.incoterm || o.incoterm === b.incoterm).sort((x, y) => x.total_minor - y.total_minor || x.days_max - y.days_max);
  if (!offered.length) throw fail(422, 'NO_SHIPPING_OPTION', 'No carrier offers this shipment', b.incoterm ? `Try without incoterm ${b.incoterm}.` : 'The parcel may be too heavy or too large.');
  const request = { basis: g.basis, origin: g.origin, destination: { country: to.country, city: to.city || null, region: to.region || null, postal_code: to.postal_code || null }, boxes: g.boxes, goods, chargeable_kg: s.chargeable_kg };
  const q = await pg.one(`INSERT INTO api_shipping_quotes (id, partner_id, env, request, options, expires_at) VALUES ($1,$2,$3,$4,$5, now() + interval '${QUOTE_MIN} minutes') RETURNING *`, [kc.id('shq'), ctx.partner.id, ctx.env, J(request), J(offered)]);
  return quoteView(q, b.currency);
}
async function findOption(ctx, quoteId, optionId) {
  const q = await pg.one('SELECT * FROM api_shipping_quotes WHERE id = $1 AND partner_id = $2 AND env = $3', [quoteId, ctx.partner.id, ctx.env]); if (!q) throw notFound('Shipping quote');
  if (new Date(q.expires_at) <= new Date()) throw conflict('QUOTE_EXPIRED', 'The shipping quote has expired', 'Request a new one.');
  const o = q.options.find((x) => x.option_id === optionId); if (!o) throw invalid('option_id', `One of: ${q.options.map((x) => x.option_id).join(', ')}`);
  const p = await pg.one('SELECT enabled FROM shipping_providers WHERE id = $1', [o.provider_id]);
  if (!p?.enabled) throw conflict('PROVIDER_SWITCHED_OFF', 'This shipping provider was switched off', 'Request a new quote.');
  return { quote: q, option: o };
}

// ---------- shipments ----------
const shipmentView = (s) => ({ shipment_id: s.id, order_id: s.order_id, state: s.state, version: s.version, carrier: s.carrier, service: s.service, incoterm: s.incoterm, tracking_number: s.tracking_number, tracking_url: s.tracking_url, label_url: `/api/v1/shipping/shipments/${s.id}/label`, parcels: s.parcels, events: s.events, shipped_at: iso(s.shipped_at), delivered_at: iso(s.delivered_at), created_at: iso(s.created_at), updated_at: iso(s.updated_at) });
/** Change the order's fulfilment state with its history line and event, in the caller's transaction. */
async function moveOrder(c, o, to, reason, actor) {
  const u = (await c.query(`UPDATE partner_order SET fulfillment_state = $2::text, version = version + 1, updated_at = now(), delivered_at = CASE WHEN $2::text = 'delivered' THEN now() ELSE delivered_at END WHERE id = $1 RETURNING *`, [o.id, to])).rows[0];
  await engine.history(c, o.id, 'fulfillment', o.fulfillment_state, to, reason, actor); await engine.outbox(c, u.env, u.store_id, 'order.updated', u); return u;
}
const pendingCancel = async (c, id) => (await c.query(`SELECT 1 FROM partner_cancellation WHERE order_id = $1 AND state IN ('requested','accepted')`, [id])).rowCount > 0;
async function createShipment(c, ctx, { order_id: id }) {
  const o = (await c.query('SELECT * FROM partner_order WHERE id = $1 AND env = $2 AND store_id = $3 FOR UPDATE', [id, ctx.env, ctx.store.id])).rows[0];
  const link = o && (await c.query('SELECT l.*, q.request FROM api_order_links l JOIN api_shipping_quotes q ON q.id = l.shipping_quote_id WHERE l.order_id = $1', [id])).rows[0];
  if (!link) throw notFound('Order');
  if (!['settled', 'approved_terms'].includes(o.payment_state)) throw conflict('ORDER_NOT_PAID', 'The order is not paid', `Payment is ${o.payment_state}.`);
  if (!['received', 'confirmed', 'processing'].includes(o.fulfillment_state) || await pendingCancel(c, id)) throw conflict('INVALID_STATE', 'This order cannot ship', `It is ${o.fulfillment_state}, or a cancellation is open.`);
  if ((await c.query(`SELECT 1 FROM api_shipments WHERE order_id = $1 AND state <> 'voided' UNION SELECT 1 FROM partner_shipment WHERE order_id = $1`, [id])).rowCount) throw conflict('ALREADY_SHIPPED', 'The order already has a shipment');
  const opt = link.shipping_option; const p = (await c.query('SELECT * FROM shipping_providers WHERE id = $1', [opt.provider_id])).rows[0]; const adapter = providers.get(p.adapter);
  if (!p.enabled) throw fail(503, 'PROVIDER_SWITCHED_OFF', 'The shipping provider of this order is switched off');
  if (!adapter?.createShipment || (ctx.env === 'live' && adapter.live === false)) throw fail(403, 'LABELS_LOCKED', 'Real labels are not available yet', 'KINAN ships this order itself. Buying labels through the API opens once the owner approves it.');
  const made = await adapter.createShipment({ reference: id, option: opt }); const to = engine.open(o.env, o.ship_to);
  const s = (await c.query(`INSERT INTO api_shipments (id, partner_id, env, order_id, provider_id, carrier, service, incoterm, tracking_number, tracking_url, events, parcels, label) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
    [kc.id('shp'), ctx.partner.id, ctx.env, id, p.id, opt.carrier, opt.service, opt.incoterm, made.tracking_number, made.tracking_url || null, J([{ at: new Date().toISOString(), state: 'label_created' }]), J(link.request.boxes), J(engine.seal(ctx.env, { to, from: link.request.origin }))])).rows[0];
  if (o.fulfillment_state !== 'processing') { await c.query(`INSERT INTO partner_fulfillment_intent (order_id, env, state, adapter) VALUES ($1,$2,'submitted','public-api') ON CONFLICT (order_id) DO UPDATE SET state = 'submitted', updated_at = now()`, [id, ctx.env]); await moveOrder(c, o, 'processing', 'label_created', `key:${ctx.key.id}`); }
  return { status: 201, id: s.id, body: shipmentView(s) };
}
async function ownShipment(ctx, id) { const s = await pg.one('SELECT * FROM api_shipments WHERE id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env]); if (!s) throw notFound('Shipment'); return s; }
async function getShipment(ctx, id) { return shipmentView(await ownShipment(ctx, id)); }

const NEXT = { label_created: 'in_transit', in_transit: 'out_for_delivery', out_for_delivery: 'delivered', exception: 'in_transit' };
/** The carrier reports progress. In the sandbox partners and staff trigger it themselves. */
async function advance(where, id, { to } = {}, actor = 'carrier') {
  return pg.tx(async (c) => {
    const ref = (await c.query(`SELECT order_id FROM api_shipments WHERE id = $1 ${where ? 'AND partner_id = $2 AND env = $3' : ''}`, where ? [id, where.partner.id, where.env] : [id])).rows[0]; if (!ref) throw notFound('Shipment');
    const o = (await c.query('SELECT * FROM partner_order WHERE id = $1 FOR UPDATE', [ref.order_id])).rows[0]; // same lock order as createShipment
    const s = (await c.query('SELECT * FROM api_shipments WHERE id = $1 FOR UPDATE', [id])).rows[0];
    const next = to === 'exception' && ['in_transit', 'out_for_delivery'].includes(s.state) ? 'exception' : to === 'exception' ? null : NEXT[s.state];
    if (!next) throw conflict('INVALID_STATE', `The shipment is ${s.state}`);
    if (s.state === 'label_created' && await pendingCancel(c, o.id)) throw conflict('INVALID_STATE', 'A cancellation is open for this order');
    const u = (await c.query(`UPDATE api_shipments SET state = $2::text, events = events || $3::jsonb, version = version + 1, updated_at = now(), shipped_at = CASE WHEN $2::text = 'in_transit' THEN COALESCE(shipped_at, now()) ELSE shipped_at END, delivered_at = CASE WHEN $2::text = 'delivered' THEN now() END WHERE id = $1 RETURNING *`, [id, next, J([{ at: new Date().toISOString(), state: next }])])).rows[0];
    if (next === 'in_transit' && s.state === 'label_created') {
      await require('./warehouse').moveStock(c, o.id, 'shipped');
      const kept = (await c.query(`UPDATE partner_reservation SET state = 'committed' WHERE order_id = $1 AND state = 'reserved' RETURNING variant_id, qty`, [o.id])).rows;
      for (const r of kept) await c.query('UPDATE partner_stock SET reserved = reserved - $3, on_hand = on_hand - $3 WHERE env = $1 AND variant_id = $2', [o.env, r.variant_id, r.qty]);
    }
    const target = next === 'delivered' ? 'delivered' : next === 'exception' ? 'exception' : 'shipped';
    if (o.fulfillment_state !== target) await moveOrder(c, o, target, `shipment_${next}`, actor);
    if (next === 'delivered') await events.send(c, u.env, o.store_id, 'shipment.delivered', u.id, u.version, { shipment_id: u.id, order_id: u.order_id, tracking_number: u.tracking_number, delivered_at: iso(u.delivered_at), version: u.version });
    return shipmentView(u);
  });
}
/** Label PDF (test labels only for now). Decrypts the address on demand; it is not kept in clear anywhere. */
async function label(ctx, id) {
  const s = await ownShipment(ctx, id); const { to, from } = engine.open(s.env, s.label); const { PDF } = require('../../pdf');
  const d = new PDF({ title: `KINAN label ${s.tracking_number}`, author: 'KINAN' }); const L = 48; let y = 118;
  require('../../pdfBrand').letterhead(d, 'warehouse', { title: 'SHIPPING LABEL', margin: L });
  const line = (t, size = 12, bold = false) => { for (const x of d.wrap(String(t), d.w - 2 * L, size)) { d.text(x, L, y, { size, bold }); y += size * 1.5; } };
  line(s.env === 'sandbox' ? 'TEST LABEL: DO NOT SHIP' : 'KINAN', 18, true); y += 8;
  line(`${s.carrier} · ${s.service} · ${s.incoterm}`, 13, true); line(s.tracking_number, 24, true); y += 14;
  line(`FROM: KINAN warehouse, ${from.city}, ${from.country}`, 10); y += 14; line('TO', 10, true);
  for (const t of [to.recipient, to.line1, to.line2, `${to.postal_code === NO_POSTAL ? '' : to.postal_code} ${to.city}`.trim(), to.region, to.country, to.phone]) if (t) line(t, 15);
  y += 14; s.parcels.forEach((p, i) => line(`Parcel ${i + 1}/${s.parcels.length}: ${(p.weight_grams / 1000).toFixed(2)} kg, ${p.length_mm / 10} × ${p.width_mm / 10} × ${p.height_mm / 10} cm`, 10));
  return { $raw: { type: 'application/pdf', name: `label-${s.tracking_number}.pdf`, data: d.toBuffer() } };
}
const NO_POSTAL = 'N/A'; // stored for destinations without postal codes; the shared order engine requires a value

async function track(ctx, number) {
  const n = number.toUpperCase(); const own = { partner: ctx.partner.id };
  const s = await pg.one('SELECT * FROM api_shipments WHERE tracking_number = $1 AND partner_id = $2 AND env = $3', [n, own.partner, ctx.env]);
  if (s) return { tracking_number: n, kind: 'outbound', state: s.state, carrier: s.carrier, tracking_url: s.tracking_url, order_id: s.order_id, shipment_id: s.id, events: s.events, delivered_at: iso(s.delivered_at) };
  const e = await pg.one('SELECT * FROM partner_shipment WHERE tracking_number = $1 AND store_id = $2 AND env = $3', [n, ctx.store.id, ctx.env]);
  if (e) return { tracking_number: n, kind: 'outbound', state: e.state, carrier: e.carrier, tracking_url: e.tracking_url, order_id: e.order_id, shipment_id: e.id, events: e.events, delivered_at: iso(e.delivered_at) };
  const p = await pg.one('SELECT * FROM warehouse_parcels WHERE tracking_number = $1 AND partner_id = $2 AND env = $3', [n, own.partner, ctx.env]);
  if (p) return { tracking_number: n, kind: 'inbound', state: p.state, carrier: p.carrier, tracking_url: carriers.detect(n).candidates[0]?.url || carriers.trackingUrl('', n), parcel_id: p.id, events: [{ at: iso(p.created_at), state: 'expected' }, ...(p.arrived_at ? [{ at: iso(p.arrived_at), state: 'arrived' }] : [])], delivered_at: iso(p.arrived_at) };
  // Not one of the partner's own: name the likely carrier and its public tracking page, and say nothing about whose it is
  const c = carriers.detect(n).candidates[0];
  return { tracking_number: n, kind: 'external', state: 'unknown', carrier: c?.name || null, tracking_url: c?.url || carriers.trackingUrl('', n), events: [], delivered_at: null };
}

// ---------- admin ----------
async function saveProvider(id, b) {
  const f = {};
  if (b.name !== undefined) { f.name = String(b.name).trim(); if (f.name.length < 2 || f.name.length > 60) throw invalid('name', '2 to 60 characters'); }
  if (b.enabled !== undefined) f.enabled = b.enabled === true;
  if (b.priority !== undefined) { if (!Number.isInteger(b.priority) || b.priority < 0 || b.priority > 10000) throw invalid('priority', '0 to 10000'); f.priority = b.priority; }
  if (b.markup_pct !== undefined) { f.markup_pct = b.markup_pct === null || b.markup_pct === '' ? null : Number(b.markup_pct); if (f.markup_pct !== null && !(f.markup_pct >= 0 && f.markup_pct <= 500)) throw invalid('markup_pct', '0 to 500'); }
  if (b.countries !== undefined) { if (!Array.isArray(b.countries) || b.countries.some((c) => !configs.ISO.has(c))) throw invalid('countries', 'List of ISO country codes'); f.countries = J([...new Set(b.countries)].sort()); }
  if (id) { const k = Object.keys(f); if (!k.length) throw invalid('body', 'Nothing to change'); const r = await pg.one(`UPDATE shipping_providers SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...Object.values(f)]); if (!r) throw notFound('Shipping provider'); return r; }
  const a = providers.get(b.adapter); if (!a) throw invalid('adapter', 'Unknown adapter'); if (!/^[a-z0-9-]{2,30}$/.test(b.id || '')) throw invalid('id', 'Small letters, digits and "-"');
  const all = { id: b.id, adapter: a.id, env: a.live ? 'live' : 'sandbox', name: a.name, ...f }; const k = Object.keys(all);
  return pg.one(`INSERT INTO shipping_providers (${k.join(',')}) VALUES (${k.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(all)).catch((e) => { if (e.code === '23505') throw conflict('ALREADY_EXISTS', 'This id is already in use'); throw e; });
}
async function adminView() { return { adapters: providers.list(), providers: (await pg.q('SELECT * FROM shipping_providers ORDER BY env DESC, priority, id')).rows.map((p) => ({ ...p, markup_pct: p.markup_pct === null ? null : Number(p.markup_pct), ready: !!providers.get(p.adapter)?.ready() })), shipments: (await pg.q(`SELECT s.id, s.env, s.order_id, s.carrier, s.tracking_number, s.state, s.created_at, a.name AS partner_name FROM api_shipments s JOIN api_partners a ON a.id = s.partner_id ORDER BY s.created_at DESC LIMIT 50`)).rows }; }
module.exports = { quote, findOption, createShipment, getShipment, advance, label, track, saveProvider, adminView, NO_POSTAL };
