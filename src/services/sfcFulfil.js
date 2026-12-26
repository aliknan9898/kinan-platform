// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * SFC as an additional China warehouse for chosen products. Everything else keeps going through NextSmartShip.
 *
 *  1. An admin chooses products typed in by hand (Kinan's own stock), completes their data, prints the labels and
 *     registers them at SFC. A product is `live` only after that, and only then are its orders taken here.
 *  2. A paid order whose warehouse items are all live is reserved for SFC: nothing is bought and no NSS order is made.
 *     It WAITS for a person: sending it makes SFC pack, ship and charge the account.
 *  3. Tracking is polled; the order becomes shipped once SFC gives a tracking number and a shipping date.
 * An order never has two warehouses: nss.js refuses an order that is reserved here, until it is released.
 */
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');
const api = require('./carriers/sfcWarehouse');
const P = require('./carriers/sfcProducts');

const ID = 'set_sfc_products';
const now = () => Date.now();
const money = (n) => Math.round(Number(n) * 100) / 100;
const products = () => db.settings.get(ID)?.products || {};
function saveProducts(next) { if (db.settings.get(ID)) db.settings.update(ID, { products: next }); else db.settings.insert({ id: ID, products: next }); }
const warehouseLines = (o) => (o.lines || []).filter((l) => !l.direct);
const ref = (o) => o.id.slice(-8).toUpperCase();
const save = (id, patch, event = null) => db.orders.update(id, (x) => ({ ...x, sfc: { ...x.sfc, ...patch, updated_at: now() }, ...(event ? { timeline: [...(x.timeline || []), { at: now(), event }] } : {}) }));
function alert(o, title, message) {
  try { require('./adminNotifications').notify({ type: 'order', priority: 'warning', title, message, action_url: '/admin#section/sfc-warehouse', key: `sfc_order:${o.id}` }); } catch (e) { console.error('[sfc] alert', e.message); }
}
/** Two clicks, or a click during the scheduled check, must not act on the same order or product at once. */
const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) throw httpError(409, 'This is already being processed. Wait a moment and refresh.');
  busy.add(key);
  try { return await fn(); } catch (e) { throw e.status ? e : e.code?.startsWith?.('SFC_WMS') ? Object.assign(httpError(e.code === 'SFC_WMS_BAD_INPUT' ? 400 : 502, e.message), { unconfirmed: e.unconfirmed }) : e; } finally { busy.delete(key); }
}

// ---------------- products ----------------
const eligible = (l) => l && l.source === 'manual' && l.fulfillment !== 'direct' && ['active', 'private'].includes(l.status);
const optionsOf = (l) => (l.skus || []).map((s) => ({ listing_id: l.id, mp_sku_id: s.mp_sku_id, title: l.title, props: s.props, price: s.price }));
function describe(id, entry) {
  const l = db.listings.get(id);
  const options = l ? optionsOf(l).map((line) => {
    const { product, problems } = P.productOf(line, l);
    return { mp_sku_id: String(line.mp_sku_id), props: line.props || '', sku: product.sku, barcode: product.barcode, battery: product.battery, problems, registered: Boolean(entry.registered?.[product.sku]) };
  }) : [];
  return { listing_id: id, title: l?.title || id, available: Boolean(eligible(l)), live: entry.live === true, options, ready: Boolean(eligible(l)) && options.length > 0 && options.every((x) => !x.problems.length && x.registered) };
}
/** What is missing before anything can be sent to SFC. */
const connection = () => ({ missing: api.missingSettings(), writes: process.env.SFC_WMS_WRITES === 'true', warehouse: /^[1-9]\d*$/.test(process.env.SFC_WMS_WAREHOUSE_ID || '') });
const canSend = (c = connection()) => !c.missing.length && c.writes && c.warehouse;

function orderRow(o) {
  const { problems, order } = P.orderOf(o, (id) => db.listings.get(id));
  return { id: o.id, ref: ref(o), created_at: o.created_at, order_status: o.status, country: o.shipping_address?.country_code || '', service: o.sfc.service || order.service, items: order.items,
    status: o.sfc.status, code: o.sfc.code || null, error: o.sfc.error || null, review: o.sfc.review || null, tracking: o.sfc.tracking || null, fee: o.sfc.fee ?? null, currency: o.sfc.currency || null,
    problems: o.sfc.status === 'to_send' ? [...problems, ...(o.hold ? ['the customer asked to store this order'] : [])] : [] };
}
function overview() {
  const c = connection();
  return { connection: { ...c, ready: canSend(c) }, products: Object.entries(products()).map(([id, e]) => describe(id, e)),
    inbound: jobs('inbound').map(jobView), services: jobs('service').map(jobView),
    orders: db.orders.all((o) => o.sfc && !['cancelled', 'refunded', 'delivered'].includes(o.status)).sort((a, b) => b.created_at - a.created_at).slice(0, 100).map(orderRow) };
}
/** Products that may be chosen, by title. */
function candidates(q) {
  const words = String(q || '').toLowerCase().trim().split(/\s+/).filter(Boolean); const chosen = products();
  return db.listings.all((l) => eligible(l) && !chosen[l.id] && words.every((w) => String(l.title).toLowerCase().includes(w))).slice(0, 20).map((l) => ({ listing_id: l.id, title: l.title, options: (l.skus || []).length }));
}
function add(id) {
  const l = db.listings.get(id);
  if (!l) throw httpError(404, 'Product not found');
  if (!eligible(l)) throw httpError(409, 'Only active products added by hand and shipped from the warehouse can be stocked at SFC');
  if (!products()[id]) saveProducts({ ...products(), [id]: { added_at: now(), live: false, registered: {} } });
  return overview();
}
const entryOf = (id) => products()[id] || (() => { throw httpError(404, 'This product is not in the SFC list'); })();
function remove(id) {
  if (entryOf(id).live) throw httpError(409, 'Stop its SFC orders first');
  const { [id]: _, ...rest } = products(); saveProducts(rest);
  return overview();
}
/** Register every option not registered yet. Stops at the first refusal and keeps what succeeded. */
const register = (id) => once(`p:${id}`, async () => {
  const d = describe(id, entryOf(id)); const l = db.listings.get(id);
  if (!d.available) throw httpError(409, 'This product is no longer active');
  const bad = d.options.find((x) => x.problems.length);
  if (bad) throw httpError(409, `Complete the product first: ${bad.sku}: ${bad.problems.join(', ')}`);
  for (const line of optionsOf(l)) {
    const { product } = P.productOf(line, l);
    if (entryOf(id).registered?.[product.sku]) continue;
    await api.createProduct(product);
    const e = entryOf(id); saveProducts({ ...products(), [id]: { ...e, registered: { ...e.registered, [product.sku]: now() } } });
  }
  return overview();
});
/** Take (or stop taking) this product's new orders. */
function setLive(id, live) {
  const e = entryOf(id);
  if (live && !canSend()) throw httpError(409, 'SFC is not connected yet');
  if (live && !describe(id, e).ready) throw httpError(409, 'Register every option of this product at SFC first');
  if (live && require('./chinadivision').isLiveListing(id)) throw httpError(409, 'ChinaDivision ships this product. Stop its orders there first');
  saveProducts({ ...products(), [id]: { ...e, live: live === true } });
  return overview();
}
function labels(id, option, qty) {
  entryOf(id);
  const l = db.listings.get(id); const line = l && optionsOf(l).find((x) => String(x.mp_sku_id) === String(option));
  if (!line) throw httpError(404, 'Option not found');
  const n = Number(qty);
  if (!Number.isSafeInteger(n) || n < 1 || n > 500) throw httpError(400, 'Print 1 to 500 labels at a time');
  const { product, problems } = P.productOf(line, l);
  const blocking = problems.find((x) => /customer code|English name/.test(x));
  if (blocking) throw httpError(409, `Complete the product first: ${blocking}`);
  return P.labels([{ product, qty: n }]);
}

// ---------------- goods on their way to SFC, and work such as repacking ----------------
const JOBS = 'set_sfc_jobs'; const KEEP = 300;
const CLOSED = { inbound: ['completed', 'on_shelf', 'deleted'], service: ['completed', 'deleted'] };
const allJobs = () => db.settings.get(JOBS)?.list || [];
const jobs = (kind) => allJobs().filter((j) => j.kind === kind).slice(0, 50);
const saveJobs = (list) => { if (db.settings.get(JOBS)) db.settings.update(JOBS, { list }); else db.settings.insert({ id: JOBS, list }); };
const jobOf = (id) => allJobs().find((j) => j.id === id) || (() => { throw httpError(404, 'Not found'); })();
const isClosed = (j) => j.state === 'sent' && CLOSED[j.kind].includes(j.warehouse_status);
const patchJob = (id, patch) => saveJobs(allJobs().map((j) => (j.id === id ? { ...j, ...patch, updated_at: now() } : j)));
const jobView = ({ sent_by: _, ...j }) => ({ ...j, closed: isClosed(j) });
function addJob(job) {
  const id = db.id('sfj'); const list = [{ id, created_at: now(), updated_at: now(), state: 'sending', ...job }, ...allJobs()];
  // Old finished ones go first; an open one is never dropped
  let extra = list.length - KEEP;
  saveJobs(extra > 0 ? list.reverse().filter((j) => !(isClosed(j) && extra-- > 0)).reverse() : list);
  return id;
}
function jobAlert(j, title, message) {
  try { require('./adminNotifications').notify({ type: 'task', priority: 'warning', title, message, action_url: '/admin#section/sfc-warehouse', key: `sfc_job:${j.id}` }); } catch (e) { console.error('[sfc] alert', e.message); }
}
/** Chosen options of one registered product: [{ option, qty }] → [{ sku, qty, props }]. */
function itemsOf(listingId, rows) {
  const e = entryOf(listingId); const d = describe(listingId, e); const out = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const qty = Number(r?.qty);
    if (!qty) continue;
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > 100000) throw httpError(400, 'Quantities must be whole numbers');
    const o = d.options.find((x) => x.mp_sku_id === String(r.option));
    if (!o) throw httpError(404, 'Option not found');
    if (!o.registered) throw httpError(409, 'Register this product at SFC first');
    if (out.has(o.sku)) throw httpError(400, 'Choose each option once');
    out.set(o.sku, { sku: o.sku, qty, props: o.props });
  }
  if (!out.size) throw httpError(400, 'Enter a quantity for at least one option');
  return { title: d.title, items: [...out.values()] };
}
const line1 = (v, max, name) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (s.length > max) throw httpError(400, `${name}: at most ${max} characters`); return s; };

/** Store first, then call: a crash or a lost answer leaves a record to check instead of a silent duplicate. */
async function submit(job, call) {
  const id = addJob(job); const reference = `KN-${id.replace(/[^a-zA-Z0-9]/g, '').slice(-20)}`; patchJob(id, { reference });
  try { const { code } = await call(reference); patchJob(id, { state: 'sent', code }); } catch (e) {
    if (e.unconfirmed) { patchJob(id, { state: 'unconfirmed', error: e.message }); jobAlert({ id }, 'Check a request at SFC', 'SFC did not confirm it. Look it up in the SFC portal before sending it again.'); } else saveJobs(allJobs().filter((j) => j.id !== id));
    throw e;
  }
  return overview();
}
const mustConnect = () => { if (!canSend()) throw httpError(409, 'SFC is not connected yet'); };

/** Tell SFC that a supplier parcel is coming. b: { listing_id, items: [{ option, qty }], tracking, inspect, note } */
const announce = (b, by = null) => once(`in:${b.listing_id}`, async () => {
  mustConnect();
  const { title, items } = itemsOf(b.listing_id, b.items);
  const tracking = line1(b.tracking, 32, 'Tracking number').replace(/\s/g, ''); const note = line1(b.note, 32, 'Note');
  if (tracking && allJobs().some((j) => j.kind === 'inbound' && j.tracking === tracking)) throw httpError(409, 'A parcel with this tracking number was already announced');
  return submit({ kind: 'inbound', listing_id: b.listing_id, title, items, tracking, note, inspect: b.inspect === true, sent_by: by },
    (reference) => api.createInbound({ reference, tracking, note, inspect: b.inspect === true, items: items.map(({ sku, qty }) => ({ sku, qty })) }));
});

let menu = null; // { at, list }: SFC's add-on services rarely change
async function serviceList() {
  mustConnect();
  if (!menu || now() - menu.at > 3600e3) menu = await once('services', async () => ({ at: now(), list: await api.services() }));
  return menu.list;
}
/** Ask for repacking or other work. SFC reviews it and names the fee afterwards. b: { listing_id, items, service_id, note } */
const requestWork = (b, by = null) => once(`sv:${b.listing_id}`, async () => {
  mustConnect();
  const { title, items } = itemsOf(b.listing_id, b.items);
  const note = line1(b.note, 200, 'Instructions');
  if (!note) throw httpError(400, 'Write what SFC has to do');
  const service = (await serviceList()).find((s) => s.id === Number(b.service_id));
  if (!service) throw httpError(400, 'Choose a service from the list');
  return submit({ kind: 'service', listing_id: b.listing_id, title, items, note, service_id: service.id, service: service.name || service.name_cn || String(service.id), sent_by: by },
    (reference) => api.requestServices({ reference, items: items.map(({ sku, qty }) => ({ sku, qty, serviceId: service.id, note })) }));
});

const readJob = (j, code = j.code) => (j.kind === 'inbound' ? api.inboundStatus(code) : api.serviceStatus(code));
async function refreshJob(j) {
  const s = await readJob(j);
  if (s.reference && s.reference !== j.reference) throw httpError(409, 'That SFC number belongs to another reference');
  if (j.kind === 'inbound') {
    const failed = s.inspections.reduce((a, q) => a + (q.failed || 0), 0);
    patchJob(j.id, { warehouse_status: s.status, inspections: s.inspections, error: null });
    if (failed && failed !== (j.inspections || []).reduce((a, q) => a + (q.failed || 0), 0)) jobAlert(j, `SFC found ${failed} faulty units`, `${j.title}: open the SFC warehouse page for the inspection result.`);
  } else {
    patchJob(j.id, { warehouse_status: s.status, fee: s.fee, currency: s.currency, error: null });
    if (s.fee && s.fee !== j.fee) jobAlert(j, 'SFC named the fee for a service', `${j.service} — ${j.title}: ${s.fee} ${s.currency || ''}`.trim());
  }
}
const syncJob = (id) => once(`j:${id}`, async () => { const j = jobOf(id); if (j.state !== 'sent') throw httpError(409, 'SFC has not confirmed this yet'); await refreshJob(j); return overview(); });
/** A person looked in the SFC portal after an unclear answer: `code` = it is there, none = it is not. */
const resolveJob = (id, code) => once(`j:${id}`, async () => {
  const j = jobOf(id);
  if (j.state !== 'unconfirmed') throw httpError(409, 'Nothing to check here');
  if (!code) { saveJobs(allJobs().filter((x) => x.id !== id)); return overview(); }
  const s = await readJob(j, code);
  if (s.reference !== j.reference) throw httpError(409, 'That SFC number belongs to another reference');
  patchJob(id, { state: 'sent', code: s.code, error: null }); await refreshJob(jobOf(id));
  return overview();
});

// ---------------- orders ----------------
const isLive = (line) => { const e = products()[line.listing_id]; return e?.live === true && Boolean(e.registered?.[P.skuOf(line)]); };
/** Called when an order is paid, before anything is bought. true = SFC has the goods, so nobody buys them. */
function claim(orderId) {
  const o = db.orders.get(orderId);
  if (!o || o.sfc) return Boolean(o?.sfc);
  const lines = warehouseLines(o); const mine = lines.filter(isLive);
  if (!mine.length) return false;
  const why = mine.length !== lines.length ? 'it also has items that are not at SFC' : lines.length !== o.lines.length ? 'it also has items a supplier ships directly'
    : o.qc_requested === true ? 'the customer asked to approve inspection photos' : require('../payments/stripe').isTestPayment(o) ? 'it was paid with a test payment' : null;
  if (why) { alert(o, `Order ${ref(o)} was not reserved for SFC`, `It contains SFC products, but ${why}. It follows the usual purchase and warehouse steps.`); return false; }
  db.orders.update(o.id, (x) => ({ ...x, sfc: { status: 'to_send', reserved_at: now() }, timeline: [...(x.timeline || []), { at: now(), event: 'sfc_reserved' }] }));
  alert(o, `Order ${ref(o)} is waiting for SFC`, 'Check it and send it to the SFC warehouse.');
  return true;
}
const active = (id) => {
  const o = db.orders.get(id);
  if (!o?.sfc) throw httpError(404, 'This order is not at SFC');
  if (['cancelled', 'refunded', 'delivered'].includes(o.status)) throw httpError(409, 'This order is closed');
  return o;
};

const send = (id, by = null) => once(`o:${id}`, async () => {
  const o = active(id);
  if (o.sfc.status !== 'to_send') throw httpError(409, 'This order was already sent to SFC, or its last attempt must be checked first');
  if (!canSend()) throw httpError(409, 'SFC is not connected yet');
  if (o.hold) throw httpError(409, 'The customer asked us to store this order until they tap “Ship now”');
  const { order, problems } = P.orderOf(o, (x) => db.listings.get(x));
  if (problems.length) throw httpError(409, `Correct the order first: ${problems.join(', ')}`);
  save(id, { status: 'sending', service: order.service, sent_by: by, error: null }); // before the call: a crash must not look like "never sent"
  let r;
  try { r = await api.createOrder({ ...order, submit: true }); } catch (e) {
    save(id, { status: e.unconfirmed ? 'unconfirmed' : 'to_send', error: e.message });
    if (e.unconfirmed) alert(o, `Check order ${ref(o)} at SFC`, 'SFC did not confirm it. Look it up in the SFC portal before doing anything else, or it may ship twice.');
    throw e;
  }
  save(id, { status: 'sent', code: r.code, sent_at: now() }, 'sfc_sent');
  return overview();
});

/** After an unclear answer a person looked in the SFC portal: `code` = it is there, none = it is not. */
const resolve = (id, code) => once(`o:${id}`, async () => {
  const o = active(id);
  if (!['sending', 'unconfirmed'].includes(o.sfc.status)) throw httpError(409, 'Nothing to check for this order');
  if (!code) { save(id, { status: 'to_send', error: null }); return overview(); }
  const s = await api.orderStatus(code);
  if (s.reference !== o.id) throw httpError(409, 'That SFC order belongs to another reference');
  save(id, { status: 'sent', code: s.code, sent_at: now(), error: null }, 'sfc_sent');
  return overview();
});

async function refresh(o) {
  const s = await api.orderStatus(o.sfc.code);
  if (s.reference && s.reference !== o.id) throw httpError(409, 'That SFC order belongs to another reference');
  save(o.id, { warehouse_status: s.status, review: s.review, tracking: s.tracking, fee: s.fee, currency: s.currency, error: null });
  if (s.review && s.review !== o.sfc.review) alert(o, `SFC stopped order ${ref(o)}`, { insufficient_stock: 'There is not enough stock at SFC.', insufficient_funds: 'The SFC balance is too low. Top it up.', intercepted: 'The order was intercepted.' }[s.review] || 'Open the SFC portal for the reason.');
  // SFC's document and its WSDL number "packed" and "shipped" differently, so a shipping date is needed as well
  const cur = db.orders.get(o.id);
  if (s.tracking && s.shipped_at && !cur.shipment_id && !['cancelled', 'refunded', 'shipped', 'delivered'].includes(cur.status)) markShipped(cur, s);
  return s;
}
function markShipped(o, s) {
  const cost = s.fee !== null && ['RMB', 'CNY'].includes(s.currency) && config.cnyRate > 0 ? money(s.fee / config.cnyRate) : null;
  const sh = db.shipments.insert({ order_id: o.id, order_ids: [o.id], parcel_ids: [], carrier: 'SFC', tracking: s.tracking, url: null, last_mile: null, weight_g: null, cost, label: null,
    destination: { country: o.shipping_address?.country, city: o.shipping_address?.city }, shipped_at: now(), shipped_by: 'sfc', status: 'in_transit', via: 'sfc' });
  db.orders.update(o.id, (x) => ({ ...x, status: 'shipped', shipment_id: sh.id, sfc: { ...x.sfc, status: 'shipped' }, timeline: [...x.timeline, { at: now(), event: 'shipped', tracking: s.tracking, by: 'sfc' }] }));
  try { require('./adminNotifications').resolve(`sfc_order:${o.id}`); } catch { /* optional */ }
  require('../notify').orderShipped(db.orders.get(o.id), [{ carrier: 'SFC', number: s.tracking }]);
}
const sync = (id) => once(`o:${id}`, async () => { const o = active(id); if (!o.sfc.code) throw httpError(409, 'This order was not sent to SFC yet'); await refresh(o); return overview(); });

/** Give an order that was not sent back to the usual steps: buying the goods and NextSmartShip. */
const release = (id) => once(`o:${id}`, async () => {
  const o = active(id);
  if (o.sfc.status !== 'to_send') throw httpError(409, 'This order was already sent to SFC');
  db.orders.update(id, (x) => { const { sfc: _, ...rest } = x; return { ...rest, sub_orders: x.sub_orders.filter((s) => s.status !== 'SFC_STOCK'), timeline: [...(x.timeline || []), { at: now(), event: 'sfc_released' }] }; });
  await require('./orders').procure(id);
  require('./nss').onPaid(id).catch(() => {});
  return overview();
});

/** Before a refund. Returns only when nothing can leave SFC any more; otherwise throws and nothing is refunded. */
const cancel = (id) => once(`o:${id}`, async () => {
  const o = db.orders.get(id);
  if (!o?.sfc || o.sfc.status === 'cancelled') return;
  if (o.sfc.status === 'to_send') { save(id, { status: 'cancelled' }); return; }
  if (!o.sfc.code) throw httpError(409, 'Check in the SFC portal whether this order exists, then record the answer on the SFC page');
  if (!o.sfc.cancel_requested_at) { await api.stopOrder(o.sfc.code); save(id, { cancel_requested_at: now() }, 'sfc_cancel_requested'); }
  const s = await refresh(db.orders.get(id));
  if (s.status === 'deleted' || s.review === 'intercepted') { save(id, { status: 'cancelled' }); return; }
  throw httpError(409, 'SFC was asked to stop this order but has not confirmed. Nothing was refunded; try again later');
});

/** Every 30 minutes: goods on their way, requested work and the tracking of the orders at SFC. */
async function tick() {
  for (const o of db.orders.all((x) => ['sending'].includes(x.sfc?.status) && !busy.has(`o:${x.id}`) && now() - (x.sfc.updated_at || 0) > 10 * 60e3)) save(o.id, { status: 'unconfirmed', error: 'The last attempt was interrupted' });
  // A call takes at most 20 seconds, so an old "sending" was interrupted
  for (const j of allJobs().filter((x) => x.state === 'sending' && now() - x.updated_at > 10 * 60e3)) patchJob(j.id, { state: 'unconfirmed', error: 'The last attempt was interrupted' });
  if (api.missingSettings().length) return;
  for (const j of allJobs().filter((x) => x.state === 'sent' && !isClosed(x))) {
    try { await once(`j:${j.id}`, () => refreshJob(jobOf(j.id))); } catch (e) { patchJob(j.id, { error: e.message }); }
  }
  for (const o of db.orders.all((x) => x.sfc?.status === 'sent' && !['cancelled', 'refunded', 'delivered'].includes(x.status))) {
    try { await once(`o:${o.id}`, () => refresh(db.orders.get(o.id))); } catch (e) { save(o.id, { error: e.message }); }
  }
}

module.exports = { overview, candidates, add, remove, register, setLive, labels, announce, serviceList, requestWork, syncJob, resolveJob, claim, send, resolve, sync, release, cancel, tick };
