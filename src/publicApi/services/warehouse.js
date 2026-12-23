// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Warehouse: addresses, pre-alerts, stock with QC photos and measurements, service requests and consolidation. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const events = require('./events');
const configs = require('./configs');
const page = require('./page');
const providers = require('../providers/warehouse/registry');
const { fail, invalid, notFound, conflict } = require('../errors');

const J = JSON.stringify;
const iso = (d) => (d ? new Date(d).toISOString() : null);
const dims = (p) => (p.length_mm ? { length: p.length_mm, width: p.width_mm, height: p.height_mm } : null);

// ---------- locations ----------
const locationView = (l, ctx) => ({ warehouse_id: l.id, code: l.code, name: l.name, country: l.address.country, services: l.services, address: providers.get(l.provider).address(l, ctx.partner.suite_code), suite_code: ctx.partner.suite_code });
async function addresses(ctx, { country } = {}) {
  const rows = (await pg.q('SELECT * FROM warehouse_locations WHERE env = $1 AND active ORDER BY priority, code', [ctx.env])).rows;
  return { data: rows.filter((l) => !country || l.address.country === country).map((l) => locationView(l, ctx)) };
}
async function location(ctx, id) {
  const l = id ? await pg.one('SELECT * FROM warehouse_locations WHERE id = $1 AND env = $2 AND active', [id, ctx.env]) : await pg.one('SELECT * FROM warehouse_locations WHERE env = $1 AND active ORDER BY priority, code LIMIT 1', [ctx.env]);
  if (!l) throw id ? notFound('Warehouse') : fail(503, 'NO_WAREHOUSE', 'No warehouse is open right now'); return l;
}
const TEXT = { code: 24, name: 80, notes: 600 };
function locationFields(b, partial) {
  const f = {};
  for (const [k, max] of Object.entries(TEXT)) if (b[k] !== undefined) { const v = String(b[k] ?? '').trim(); if (v.length > max || (k !== 'notes' && v.length < 2)) throw invalid(k, `2 to ${max} characters`); f[k] = v; }
  if (f.code && !/^[A-Z0-9-]+$/.test(f.code)) throw invalid('code', 'Capital letters, digits and "-"');
  if (b.provider !== undefined) { if (!providers.list().some((p) => p.id === b.provider)) throw invalid('provider', 'Unknown provider'); f.provider = b.provider; }
  if (b.active !== undefined) f.active = b.active === true;
  if (b.priority !== undefined) { if (!Number.isInteger(b.priority) || b.priority < 0 || b.priority > 10000) throw invalid('priority', '0 to 10000'); f.priority = b.priority; }
  if (b.services !== undefined) { const ok = ['qc', 'photos', 'repack', 'measure', 'consolidate']; if (!Array.isArray(b.services) || b.services.some((s) => !ok.includes(s))) throw invalid('services', ok.join(', ')); f.services = J([...new Set(b.services)]); }
  if (b.address !== undefined) {
    const a = {}; for (const [k, max, req] of [['recipient', 80, 1], ['line1', 140, 1], ['line2', 140], ['city', 80, 1], ['region', 80], ['postal_code', 16], ['country', 2, 1], ['phone', 30]]) { const v = String(b.address?.[k] ?? '').trim(); if ((req && !v) || v.length > max) throw invalid(`address.${k}`, req && !v ? 'Required' : `At most ${max} characters`); a[k] = v || null; }
    a.country = a.country.toUpperCase(); if (!configs.ISO.has(a.country)) throw invalid('address.country', 'ISO country code'); f.address = J(a);
  }
  if (!partial) for (const k of ['code', 'name', 'provider', 'address']) if (f[k] === undefined) throw invalid(k, 'Required', 'required');
  return f;
}
const unique = (field) => (e) => { if (e.code === '23505') throw conflict('ALREADY_EXISTS', `This ${field} is already in use`); throw e; };
async function saveLocation(id, b) {
  const f = locationFields(b, !!id); const env = b.environment === 'production' ? 'live' : 'sandbox';
  if (!id) {
    if (env === 'live' && !providers.get(f.provider).live) throw invalid('provider', 'The test provider only works in the sandbox');
    const all = { id: kc.id('whl'), env, ...f }; const k = Object.keys(all);
    return pg.one(`INSERT INTO warehouse_locations (${k.join(',')}) VALUES (${k.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, Object.values(all)).catch(unique('code'));
  }
  const cur = await pg.one('SELECT env FROM warehouse_locations WHERE id = $1', [id]); if (!cur) throw notFound('Warehouse');
  if (cur.env === 'live' && f.provider && !providers.get(f.provider).live) throw invalid('provider', 'The test provider only works in the sandbox');
  const k = Object.keys(f); if (!k.length) throw invalid('body', 'Nothing to change');
  return pg.one(`UPDATE warehouse_locations SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [id, ...Object.values(f)]).catch(unique('code'));
}

// ---------- parcels ----------
function parcelView(p, extra = {}) {
  return {
    parcel_id: p.id, warehouse_id: p.location_id, tracking_number: p.tracking_number, carrier: p.carrier, reference: p.reference, state: p.state, version: p.version, items: p.items, declared_value_minor: p.declared_value_minor, currency: 'EUR',
    weight_grams: p.weight_grams, dimensions_mm: dims(p), problem: p.problem, order_id: p.order_id, consolidation_id: p.consolidation_id, arrived_at: iso(p.arrived_at), created_at: iso(p.created_at), updated_at: iso(p.updated_at), ...extra
  };
}
async function withDetails(rows) {
  const ids = rows.map((p) => p.id); if (!ids.length) return [];
  const media = (await pg.q('SELECT * FROM warehouse_parcel_media WHERE parcel_id = ANY($1) ORDER BY created_at, id', [ids])).rows;
  const reqs = (await pg.q('SELECT * FROM warehouse_service_requests WHERE parcel_id = ANY($1) ORDER BY created_at, id', [ids])).rows;
  return rows.map((p) => parcelView(p, {
    photos: media.filter((m) => m.parcel_id === p.id).map((m) => ({ kind: m.kind, url: m.url, note: m.note, created_at: iso(m.created_at) })),
    services: reqs.filter((r) => r.parcel_id === p.id).map(requestView)
  }));
}
const requestView = (r) => ({ request_id: r.id, parcel_id: r.parcel_id, type: r.type, state: r.state, instructions: r.instructions, result: r.result, fee_minor: r.fee_minor, created_at: iso(r.created_at), finished_at: iso(r.finished_at) });

async function preAlert(ctx, b) {
  const l = await location(ctx, b.warehouse_id);
  const value = b.items.reduce((a, i) => a + (i.unit_value_minor || 0) * i.quantity, 0);
  if (value > 1e9) throw invalid('items', 'The declared value is too high');
  const p = await pg.one(`INSERT INTO warehouse_parcels (id, partner_id, env, location_id, tracking_number, carrier, reference, items, declared_value_minor, declared_grams) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [kc.id('whp'), ctx.partner.id, ctx.env, l.id, b.tracking_number.toUpperCase(), b.carrier || null, b.reference || null, J(b.items), value, b.weight_grams || null])
    .catch((e) => { if (e.code === '23505') throw conflict('PARCEL_EXISTS', 'You already announced this tracking number'); throw e; });
  return { ...(await withDetails([p]))[0], ship_to: locationView(l, ctx).address };
}
async function inventory(ctx, { state, warehouse_id: wh, tracking_number: tn, limit = 50, cursor }) {
  const where = []; const values = []; const add = (sql, v) => { values.push(v); where.push(`${sql} = $${values.length + 2}`); };
  if (state) add('state', state); if (wh) add('location_id', wh); if (tn) add('tracking_number', tn.toUpperCase());
  const r = await page(ctx, 'warehouse_parcels', { type: `parcels:${state || ''}:${wh || ''}`, where, values, limit, cursor });
  return { data: await withDetails(r.rows), next_cursor: r.next_cursor };
}
const media = (c, parcelId, list = []) => Promise.all(list.map((m) => c.query('INSERT INTO warehouse_parcel_media (id, parcel_id, kind, url, note) VALUES ($1,$2,$3,$4,$5)', [kc.id('whm'), parcelId, m.kind || 'qc', m.url, m.note || null])));
function measured(b) {
  const out = {}; for (const [k, max] of [['weight_grams', 2e6], ['length_mm', 10000], ['width_mm', 10000], ['height_mm', 10000]]) { if (!Number.isInteger(b[k]) || b[k] < 1 || b[k] > max) throw invalid(k, `Whole number from 1 to ${max}`); out[k] = b[k]; } return out;
}
function photos(list) {
  if (list === undefined) return []; if (!Array.isArray(list) || list.length > 20) throw invalid('photos', 'At most 20');
  return list.map((u) => { const m = typeof u === 'string' ? { url: u } : u; if (!/^https:\/\/\S{5,500}$/.test(String(m?.url || '')) || (m.kind && !['qc', 'label', 'damage', 'repack'].includes(m.kind))) throw invalid('photos', 'https:// links'); return m; });
}
/** The parcel reached the warehouse: weight, size, photos; or a problem that staff describe. ctx null: called by KINAN staff. */
async function arrive(id, b, ctx = null) {
  return pg.tx(async (c) => {
    const p = (await c.query(`SELECT w.*, a.store_id, l.code, l.provider FROM warehouse_parcels w JOIN api_partners a ON a.id = w.partner_id JOIN warehouse_locations l ON l.id = w.location_id WHERE w.id = $1 ${ctx ? 'AND w.partner_id = $2 AND w.env = $3' : ''} FOR UPDATE OF w`, ctx ? [id, ctx.partner.id, ctx.env] : [id])).rows[0];
    if (!p) throw notFound('Parcel');
    if (!['expected', 'problem'].includes(p.state)) throw conflict('INVALID_STATE', `The parcel is already ${p.state}`);
    const problem = b.problem ? String(b.problem).trim().slice(0, 300) : null;
    const m = problem && b.weight_grams === undefined ? { weight_grams: p.weight_grams, length_mm: p.length_mm, width_mm: p.width_mm, height_mm: p.height_mm } : measured(b.weight_grams === undefined && ctx ? { ...providers.get(p.provider).arrival?.(p), ...b } : b);
    const u = (await c.query(`UPDATE warehouse_parcels SET state = $2, problem = $3, weight_grams = $4, length_mm = $5, width_mm = $6, height_mm = $7, arrived_at = COALESCE(arrived_at, now()), version = version + 1, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, problem ? 'problem' : 'stored', problem, m.weight_grams, m.length_mm, m.width_mm, m.height_mm])).rows[0];
    await media(c, id, photos(b.photos));
    await events.send(c, u.env, p.store_id, 'warehouse.parcel_arrived', id, u.version, { parcel_id: id, tracking_number: u.tracking_number, warehouse_code: p.code, state: u.state, weight_grams: u.weight_grams, dimensions_mm: dims(u), version: u.version });
    return u;
  }).then(async (u) => (await withDetails([u]))[0]);
}
async function cancelParcel(ctx, id) {
  const p = await pg.one(`UPDATE warehouse_parcels SET state = 'cancelled', version = version + 1, updated_at = now() WHERE id = $1 AND partner_id = $2 AND env = $3 AND state = 'expected' RETURNING *`, [id, ctx.partner.id, ctx.env]);
  if (!p) { if (await pg.one('SELECT 1 FROM warehouse_parcels WHERE id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env])) throw conflict('INVALID_STATE', 'Only a parcel that has not arrived can be cancelled'); throw notFound('Parcel'); }
  return (await withDetails([p]))[0];
}

// ---------- services ----------
async function applyResult(c, r, parcel, out) {
  const u = (await c.query(`UPDATE warehouse_service_requests SET state = $2, result = $3, fee_minor = CASE WHEN $2 = 'rejected' THEN 0 ELSE fee_minor END, finished_at = now() WHERE id = $1 AND state = 'requested' RETURNING *`, [r.id, out.state, J(out.result || {})])).rows[0];
  if (!u) throw conflict('INVALID_STATE', 'This request is already finished');
  await media(c, parcel.id, out.media);
  if (out.measured) { const m = measured(out.measured); await c.query('UPDATE warehouse_parcels SET weight_grams = $2, length_mm = $3, width_mm = $4, height_mm = $5, version = version + 1, updated_at = now() WHERE id = $1', [parcel.id, m.weight_grams, m.length_mm, m.width_mm, m.height_mm]); }
  return u;
}
async function requestServices(ctx, { parcel_id: id, types, instructions }) {
  const fees = (await configs.get('pricing')).fees;
  return pg.tx(async (c) => {
    const p = (await c.query('SELECT w.*, l.provider, l.services AS offered FROM warehouse_parcels w JOIN warehouse_locations l ON l.id = w.location_id WHERE w.id = $1 AND w.partner_id = $2 AND w.env = $3 FOR UPDATE OF w', [id, ctx.partner.id, ctx.env])).rows[0];
    if (!p) throw notFound('Parcel');
    if (p.state !== 'stored') throw conflict('INVALID_STATE', `The parcel is ${p.state}`, 'Services are available while a parcel is in stock.');
    const refused = types.filter((t) => !p.offered.includes(t)); if (refused.length) throw fail(422, 'SERVICE_NOT_OFFERED', 'This warehouse does not offer that service', refused.join(', '));
    const adapter = providers.get(p.provider); const out = [];
    for (const type of new Set(types)) {
      const r = (await c.query(`INSERT INTO warehouse_service_requests (id, partner_id, env, parcel_id, type, instructions, fee_minor) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (parcel_id, type) WHERE state = 'requested' DO NOTHING RETURNING *`,
        [kc.id('wsr'), ctx.partner.id, ctx.env, id, type, instructions || null, fees[type] || 0])).rows[0];
      if (!r) throw conflict('ALREADY_REQUESTED', `"${type}" is already requested for this parcel`);
      out.push(requestView(adapter.service ? await applyResult(c, r, p, adapter.service(p, type)) : r));
    }
    return { data: out };
  });
}
/** Staff finish a request in the admin panel. */
async function finishRequest(id, b) {
  if (!['done', 'rejected'].includes(b.state)) throw invalid('state', 'done or rejected');
  return pg.tx(async (c) => {
    const r = (await c.query('SELECT * FROM warehouse_service_requests WHERE id = $1', [id])).rows[0]; if (!r) throw notFound('Request');
    const p = (await c.query('SELECT * FROM warehouse_parcels WHERE id = $1 FOR UPDATE', [r.parcel_id])).rows[0];
    return requestView(await applyResult(c, r, p, { state: b.state, result: { passed: b.passed !== false, note: String(b.note || '').slice(0, 500) }, media: photos(b.photos), measured: b.weight_grams ? b : undefined }));
  });
}

// ---------- consolidation ----------
const consolidationView = (k, parcelIds) => ({ consolidation_id: k.id, warehouse_id: k.location_id, state: k.state, parcel_ids: parcelIds, options: k.options, weight_grams: k.weight_grams, dimensions_mm: dims(k), fee_minor: k.fee_minor, currency: 'EUR', order_id: k.order_id, version: k.version, created_at: iso(k.created_at), updated_at: iso(k.updated_at) });
async function consolidate(c, ctx, { parcel_ids: ids, options = {} }) {
  if (new Set(ids).size !== ids.length) throw invalid('parcel_ids', 'Each parcel once');
  const rows = (await c.query('SELECT * FROM warehouse_parcels WHERE id = ANY($1) AND partner_id = $2 AND env = $3 ORDER BY id FOR UPDATE', [ids, ctx.partner.id, ctx.env])).rows;
  const missing = ids.filter((x) => !rows.some((r) => r.id === x)); if (missing.length) throw fail(404, 'RESOURCE_NOT_FOUND', 'Parcel not found', missing.join(', '));
  const wrong = rows.filter((r) => r.state !== 'stored'); if (wrong.length) throw conflict('INVALID_STATE', 'Only parcels in stock can be consolidated', wrong.map((r) => `${r.id} is ${r.state}`).join(', '));
  if (new Set(rows.map((r) => r.location_id)).size > 1) throw fail(422, 'DIFFERENT_WAREHOUSES', 'The parcels are in different warehouses');
  const l = (await c.query('SELECT * FROM warehouse_locations WHERE id = $1', [rows[0].location_id])).rows[0];
  if (!l.services.includes('consolidate')) throw fail(422, 'SERVICE_NOT_OFFERED', 'This warehouse does not consolidate');
  const done = providers.get(l.provider).consolidate?.(rows) || null;
  const k = (await c.query(`INSERT INTO warehouse_consolidations (id, partner_id, env, location_id, state, options, fee_minor, weight_grams, length_mm, width_mm, height_mm) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [kc.id('whc'), ctx.partner.id, ctx.env, l.id, done ? 'ready' : 'requested', J(options), (await configs.get('pricing')).fees.consolidation, done?.weight_grams, done?.length_mm, done?.width_mm, done?.height_mm])).rows[0];
  await c.query(`UPDATE warehouse_parcels SET state = 'consolidated', consolidation_id = $2, version = version + 1, updated_at = now() WHERE id = ANY($1)`, [ids, k.id]);
  return { status: 201, id: k.id, body: consolidationView(k, rows.map((r) => r.id)) };
}
async function getConsolidation(ctx, id) {
  const k = await pg.one('SELECT * FROM warehouse_consolidations WHERE id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env]); if (!k) throw notFound('Consolidation');
  return consolidationView(k, (await pg.q('SELECT id FROM warehouse_parcels WHERE consolidation_id = $1 ORDER BY id', [id])).rows.map((r) => r.id));
}
/** Staff: the box is packed (weight and size), or the request is cancelled and the parcels go back to stock. */
async function finishConsolidation(id, b) {
  return pg.tx(async (c) => {
    const k = (await c.query('SELECT * FROM warehouse_consolidations WHERE id = $1 FOR UPDATE', [id])).rows[0]; if (!k) throw notFound('Consolidation');
    if (b.state === 'cancelled') {
      if (!['requested', 'ready'].includes(k.state)) throw conflict('INVALID_STATE', `It is already ${k.state}`);
      await c.query(`UPDATE warehouse_parcels SET state = 'stored', consolidation_id = NULL, version = version + 1, updated_at = now() WHERE consolidation_id = $1`, [id]);
      return consolidationView((await c.query(`UPDATE warehouse_consolidations SET state = 'cancelled', version = version + 1, updated_at = now() WHERE id = $1 RETURNING *`, [id])).rows[0], []);
    }
    if (k.state !== 'requested') throw conflict('INVALID_STATE', `It is already ${k.state}`);
    const m = measured(b);
    const u = (await c.query(`UPDATE warehouse_consolidations SET state = 'ready', weight_grams = $2, length_mm = $3, width_mm = $4, height_mm = $5, version = version + 1, updated_at = now() WHERE id = $1 RETURNING *`, [id, m.weight_grams, m.length_mm, m.width_mm, m.height_mm])).rows[0];
    return consolidationView(u, (await c.query('SELECT id FROM warehouse_parcels WHERE consolidation_id = $1 ORDER BY id', [id])).rows.map((r) => r.id));
  });
}

/** Goods in stock that an order or a shipping quote refers to: boxes, contents, value and open fees. */
async function stock(ctx, { parcel_ids: ids, consolidation_id: cid }, client = null) {
  const run = client ? (t, v) => client.query(t, v) : pg.q; const lock = client ? ' FOR UPDATE' : '';
  let boxes; let parcels; let fee = 0;
  if (cid) {
    const k = (await run(`SELECT * FROM warehouse_consolidations WHERE id = $1 AND partner_id = $2 AND env = $3${lock}`, [cid, ctx.partner.id, ctx.env])).rows[0]; if (!k) throw notFound('Consolidation');
    if (k.state !== 'ready') throw conflict('INVALID_STATE', `The consolidation is ${k.state}`, 'It can ship once it is ready, and only once.');
    parcels = (await run(`SELECT * FROM warehouse_parcels WHERE consolidation_id = $1 ORDER BY id${lock}`, [cid])).rows; boxes = [k]; fee = k.fee_minor;
  } else {
    if (new Set(ids).size !== ids.length) throw invalid('parcel_ids', 'Each parcel once');
    parcels = (await run(`SELECT * FROM warehouse_parcels WHERE id = ANY($1) AND partner_id = $2 AND env = $3 ORDER BY id${lock}`, [ids, ctx.partner.id, ctx.env])).rows;
    const missing = ids.filter((x) => !parcels.some((p) => p.id === x)); if (missing.length) throw fail(404, 'RESOURCE_NOT_FOUND', 'Parcel not found', missing.join(', '));
    const wrong = parcels.filter((p) => p.state !== 'stored'); if (wrong.length) throw conflict('INVALID_STATE', 'A parcel is not in stock', wrong.map((p) => `${p.id} is ${p.state}`).join(', '));
    if (new Set(parcels.map((p) => p.location_id)).size > 1) throw fail(422, 'DIFFERENT_WAREHOUSES', 'The parcels are in different warehouses', 'Make one order per warehouse.');
    boxes = parcels;
  }
  const pids = parcels.map((p) => p.id);
  const open = (await run(`SELECT type FROM warehouse_service_requests WHERE parcel_id = ANY($1) AND state = 'requested'`, [pids])).rows;
  if (open.length) throw conflict('SERVICES_PENDING', 'Warehouse services are still being done', open.map((r) => r.type).join(', '));
  fee += Number((await run(`SELECT COALESCE(sum(fee_minor), 0) AS s FROM warehouse_service_requests WHERE parcel_id = ANY($1) AND state = 'done'`, [pids])).rows[0].s);
  const l = (await run('SELECT * FROM warehouse_locations WHERE id = $1', [parcels[0].location_id])).rows[0];
  return {
    parcels, fee_minor: fee, origin: { country: l.address.country, city: l.address.city, postal_code: l.address.postal_code || '' }, value_minor: parcels.reduce((a, p) => a + p.declared_value_minor, 0), description: parcels.flatMap((p) => p.items.map((i) => i.description)).join(', ').slice(0, 100), kinds: parcels.reduce((a, p) => a + p.items.length, 0),
    boxes: boxes.map((x) => ({ weight_grams: x.weight_grams, length_mm: x.length_mm, width_mm: x.width_mm, height_mm: x.height_mm }))
  };
}
/** Move the stock behind an order: allocated → shipped, or back to stock when the order is cancelled. */
async function moveStock(c, orderId, to) {
  const back = to === 'stored';
  await c.query(`UPDATE warehouse_consolidations SET state = $2, order_id = $3, version = version + 1, updated_at = now() WHERE order_id = $1`, [orderId, back ? 'ready' : to, back ? null : orderId]);
  await c.query(`UPDATE warehouse_parcels SET state = CASE WHEN $2 = 'stored' AND consolidation_id IS NOT NULL THEN 'consolidated' ELSE $2 END, order_id = $3, version = version + 1, updated_at = now() WHERE order_id = $1`, [orderId, to, back ? null : orderId]);
}
async function allocate(c, orderId, { parcels }, cid) {
  await c.query(`UPDATE warehouse_parcels SET state = 'allocated', order_id = $2, version = version + 1, updated_at = now() WHERE id = ANY($1)`, [parcels.map((p) => p.id), orderId]);
  if (cid) await c.query(`UPDATE warehouse_consolidations SET state = 'allocated', order_id = $2, version = version + 1, updated_at = now() WHERE id = $1`, [cid, orderId]);
}
/** Admin panel: work waiting for staff and the latest parcels. */
async function adminView(env) {
  const parcels = (await pg.q(`SELECT w.*, a.name AS partner_name, a.suite_code, l.code AS warehouse_code FROM warehouse_parcels w JOIN api_partners a ON a.id = w.partner_id JOIN warehouse_locations l ON l.id = w.location_id WHERE w.env = $1 ORDER BY (w.state = 'expected') DESC, w.created_at DESC LIMIT 100`, [env])).rows;
  const requests = (await pg.q(`SELECT r.*, a.name AS partner_name, w.tracking_number FROM warehouse_service_requests r JOIN api_partners a ON a.id = r.partner_id JOIN warehouse_parcels w ON w.id = r.parcel_id WHERE r.env = $1 AND r.state = 'requested' ORDER BY r.created_at LIMIT 100`, [env])).rows;
  const consolidations = (await pg.q(`SELECT k.*, a.name AS partner_name, (SELECT count(*)::int FROM warehouse_parcels w WHERE w.consolidation_id = k.id) AS parcels FROM warehouse_consolidations k JOIN api_partners a ON a.id = k.partner_id WHERE k.env = $1 AND k.state = 'requested' ORDER BY k.created_at LIMIT 100`, [env])).rows;
  return { providers: providers.list(), locations: (await pg.q('SELECT * FROM warehouse_locations ORDER BY env DESC, priority, code')).rows, parcels: parcels.map((p) => ({ ...parcelView(p), partner_name: p.partner_name, suite_code: p.suite_code, warehouse_code: p.warehouse_code })), requests: requests.map((r) => ({ ...requestView(r), partner_name: r.partner_name, tracking_number: r.tracking_number })), consolidations: consolidations.map((k) => ({ ...consolidationView(k, []), parcels: k.parcels, partner_name: k.partner_name })) };
}
module.exports = { addresses, location, saveLocation, preAlert, inventory, arrive, cancelParcel, requestServices, finishRequest, consolidate, getConsolidation, finishConsolidation, stock, allocate, moveStock, adminView };
