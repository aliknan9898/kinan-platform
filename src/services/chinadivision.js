// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * ChinaDivision as an additional China warehouse for chosen products, next to NextSmartShip and SFC (sfcFulfil.js).
 *
 *  1. An admin chooses products typed in by hand (Kinan's own stock), completes their data and registers them. A product
 *     is `live` only after that, and only then are its orders taken here.
 *  2. A paid order whose warehouse items are all live is reserved: nothing is bought and no NSS order is made. It WAITS
 *     for a person: sending it makes ChinaDivision pack and ship it and charge the wallet.
 *  3. The state is read by a check every 30 minutes and after each webhook. A webhook is only a hint to look; its
 *     contents never change an order.
 * An order never has two warehouses. Shipping prices and stock are not in their API, so checkout prices do not come from here.
 */
const crypto = require('crypto');
const db = require('../db');
const { httpError } = require('../auth');
const api = require('../chinadivision/client');
const nss = require('./nss');
const { isEU } = require('./taxes');
const ddp = require('../ship/ddp');

const ID = 'set_chinadivision_products';
const now = () => Date.now();
const products = () => db.settings.get(ID)?.products || {};
function saveProducts(next) { if (db.settings.get(ID)) db.settings.update(ID, { products: next }); else db.settings.insert({ id: ID, products: next }); }
const warehouseLines = (o) => (o.lines || []).filter((l) => !l.direct);
const ref = (o) => o.id.slice(-8).toUpperCase();
const CLOSED = ['cancelled', 'refunded', 'delivered'];
const save = (id, patch, event = null) => db.orders.update(id, (x) => ({ ...x, cd: { ...x.cd, ...patch, updated_at: now() }, ...(event ? { timeline: [...(x.timeline || []), { at: now(), event }] } : {}) }));
function alert(o, title, message) {
  try { require('./adminNotifications').notify({ type: 'order', priority: 'warning', title, message, action_url: '/admin#section/chinadivision', key: `cd_order:${o.id}` }); } catch (e) { console.error('[chinadivision] alert', e.message); }
}
/** Two clicks, or a click during the scheduled check, must not act on the same order or product at once. */
const busy = new Set();
async function once(key, fn) {
  if (busy.has(key)) throw httpError(409, 'This is already being processed. Wait a moment and refresh.');
  busy.add(key);
  try { return await fn(); } catch (e) { throw e.status || !String(e.code || '').startsWith('CD_') ? e : Object.assign(httpError(502, e.message), { unconfirmed: e.unconfirmed }); } finally { busy.delete(key); }
}

// ---------------- products ----------------
const cut = (s, max) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const skuOf = (line) => `KN${crypto.createHash('sha1').update(JSON.stringify([String(line.listing_id), String(line.mp_sku_id)])).digest('hex').slice(0, 10).toUpperCase()}`;
const PID = /^[A-Za-z0-9]{1,70}$/;
// Their attribute numbers (GET /v1/product/attribute)
const ATTRIBUTE = { GENERAL_CARGO: 1, BATTERY_INCLUDED: 30, MAGNETIC: 31, BATTERY_ONLY: 3 };
/** Facts only a person can know. The three EU identifiers are customs declarations: they are never invented here. */
const DETAILS = ['category_id', 'upc', 'brand', 's_pid', 'ns_pid', 'supplier_id', 'm_pid'];
const euProblems = (d) => [...(d.s_pid ? [] : ['missing S-PID (EU)']), ...(d.ns_pid && d.supplier_id ? [] : ['missing NS-PID or supplier (EU)']), ...(d.m_pid ? [] : ['missing M-PID (EU)'])];

const pidsOf = (d) => ({ ...(d.s_pid ? { s_pid: d.s_pid } : {}), ...(d.ns_pid && d.supplier_id ? { ns_pids: [{ supplier_id: Number(d.supplier_id), ns_pid: d.ns_pid }] } : {}),
  ...(d.m_pid ? { m_pids: [{ sales_platform_id: 1, m_pid: d.m_pid }] } : {}) }); // 1 = ChinaDivision, the one required for the EU

function productOf(line, listing, details = {}) {
  const problems = []; const l = listing || {}; const d = details;
  const option = (l.skus || []).find((s) => String(s.mp_sku_id) === String(line.mp_sku_id)) || {};
  const [kg, length, width, height] = ['weight_kg', 'length_cm', 'width_cm', 'height_cm'].map((k) => { const v = Number(option[k] ?? l[k]); if (Number.isFinite(v) && v > 0) return v; problems.push(`missing ${k}`); return null; });
  const [hs, , material] = nss.CUSTOMS[l.category] || nss.CUSTOMS.other;
  const title = cut(l.title || line.title, 200); const latin = cut(title.replace(/[^\x20-\x7E]/g, ' '), 200);
  if (!/[A-Za-z]{3}/.test(latin)) problems.push('missing English name');
  const price = Number(option.price ?? line.price);
  if (!(price > 0)) problems.push('missing price');
  const kind = nss.attributeOf(title);
  if (kind === 'BATTERY_ONLY') problems.push('a battery on its own needs an agreement with ChinaDivision');
  const image = option.image || line.image || (Array.isArray(l.images) ? l.images[0] : null);
  if (!(typeof image === 'string' && /^https:\/\//.test(image))) problems.push('missing image');
  if (!d.category_id) problems.push('missing ChinaDivision category');
  if (!d.brand) problems.push('missing brand');
  const sku = skuOf(line); const props = cut(option.props ?? line.props, 60);
  return { problems, eu: euProblems(d), battery: kind === 'BATTERY_INCLUDED', product: {
    sku, upc: d.upc || sku, // their sample uses the SKU where a product has no UPC
    product_name: latin + (props ? ` (${props})` : ''), product_img_url: image || '', name_en: latin, price, declared_price: price,
    weight: kg && Math.round(kg * 1000), length, width, height, size: props || 'One size', color: props || 'Other', brand: d.brand || '', hs_code: hs.replace(/\D/g, ''), isbn: '',
    category_id: Number(d.category_id) || null, attribute: ATTRIBUTE[kind] || 1, material, purpose: 'personal use',
    ...pidsOf(d)
  } };
}
const eligible = (l) => l && l.source === 'manual' && l.fulfillment !== 'direct' && ['active', 'private'].includes(l.status);
const optionsOf = (l) => (l.skus || []).map((s) => ({ listing_id: l.id, mp_sku_id: s.mp_sku_id, title: l.title, props: s.props, price: s.price }));
const detailsOf = (e, option) => e?.details?.[String(option)] || {};
function describe(id, entry) {
  const l = db.listings.get(id);
  const options = l ? optionsOf(l).map((line) => {
    const { product, problems, eu, battery } = productOf(line, l, detailsOf(entry, line.mp_sku_id));
    return { mp_sku_id: String(line.mp_sku_id), props: line.props || '', sku: product.sku, battery, problems, eu, details: detailsOf(entry, line.mp_sku_id), registered: Boolean(entry.registered?.[product.sku]) };
  }) : [];
  return { listing_id: id, title: l?.title || id, available: Boolean(eligible(l)), live: entry.live === true, options, ready: Boolean(eligible(l)) && options.length > 0 && options.every((x) => !x.problems.length && x.registered) };
}
const connection = () => ({ missing: api.missingSettings(), writes: api.writesOn() });
const canSend = (c = connection()) => !c.missing.length && c.writes;
const mustConnect = () => { if (!canSend()) throw httpError(409, 'ChinaDivision is not connected yet'); };
function overview() {
  const c = connection();
  return { connection: { ...c, ready: canSend(c) }, products: Object.entries(products()).map(([id, e]) => describe(id, e)),
    orders: db.orders.all((o) => o.cd && !CLOSED.includes(o.status)).sort((a, b) => b.created_at - a.created_at).slice(0, 100).map(orderRow) };
}
function candidates(q) {
  const words = String(q || '').toLowerCase().trim().split(/\s+/).filter(Boolean); const chosen = products();
  return db.listings.all((l) => eligible(l) && !chosen[l.id] && words.every((w) => String(l.title).toLowerCase().includes(w))).slice(0, 20).map((l) => ({ listing_id: l.id, title: l.title, options: (l.skus || []).length }));
}
function add(id) {
  const l = db.listings.get(id);
  if (!l) throw httpError(404, 'Product not found');
  if (!eligible(l)) throw httpError(409, 'Only active products added by hand and shipped from the warehouse can be stocked at ChinaDivision');
  if (db.settings.get('set_sfc_products')?.products?.[id]?.live) throw httpError(409, 'SFC ships this product. Stop its SFC orders first');
  if (!products()[id]) saveProducts({ ...products(), [id]: { added_at: now(), live: false, registered: {}, details: {} } });
  return overview();
}
const entryOf = (id) => products()[id] || (() => { throw httpError(404, 'This product is not in the ChinaDivision list'); })();
function remove(id) {
  if (entryOf(id).live) throw httpError(409, 'Stop its ChinaDivision orders first');
  const { [id]: _, ...rest } = products(); saveProducts(rest);
  return overview();
}
/** What a person fills in for one option. Once registered only the EU identifiers can change, and they are sent at once. */
const setDetails = (id, option, input = {}) => once(`p:${id}`, async () => {
  const row = describe(id, entryOf(id)).options.find((x) => x.mp_sku_id === String(option));
  if (!row) throw httpError(404, 'Option not found');
  const d = {};
  for (const k of DETAILS) { const v = cut(input[k], 100); if (v) d[k] = v; }
  for (const k of ['category_id', 'supplier_id']) if (d[k] && !/^[1-9]\d{0,14}$/.test(d[k])) throw httpError(400, `${k}: a number from ChinaDivision`);
  for (const k of ['s_pid', 'ns_pid', 'm_pid']) if (d[k] && !PID.test(d[k])) throw httpError(400, `${k}: letters and digits only, at most 70`);
  if (Boolean(d.ns_pid) !== Boolean(d.supplier_id)) throw httpError(400, 'NS-PID and supplier number go together');
  if (row.registered) {
    if (['category_id', 'upc', 'brand'].some((k) => (d[k] || '') !== (row.details[k] || ''))) throw httpError(409, 'Already registered. Change this in the ChinaDivision portal');
    if (euProblems(d).length) throw httpError(400, 'Enter all three EU identifiers');
    mustConnect();
    const found = await api.findSku(row.sku);
    if (!found?.product_id) throw httpError(409, 'ChinaDivision does not list this product');
    await api.updatePids(found.product_id, pidsOf(d));
  }
  const e = entryOf(id); saveProducts({ ...products(), [id]: { ...e, details: { ...e.details, [String(option)]: d } } });
  return overview();
});
function labels(id, option, qty) {
  entryOf(id);
  const l = db.listings.get(id); const line = l && optionsOf(l).find((x) => String(x.mp_sku_id) === String(option)); const n = Number(qty);
  if (!line) throw httpError(404, 'Option not found');
  if (!Number.isSafeInteger(n) || n < 1 || n > 500) throw httpError(400, 'Print 1 to 500 labels at a time');
  const { product } = productOf(line, l);
  return require('./carriers/sfcProducts').labels([{ qty: n, product: { sku: product.sku, barcode: product.sku, name: product.name_en || product.sku } }]);
}
/** Register every option not registered yet. Stops at the first refusal and keeps what succeeded. */
const register = (id) => once(`p:${id}`, async () => {
  mustConnect();
  const d = describe(id, entryOf(id)); const l = db.listings.get(id);
  if (!d.available) throw httpError(409, 'This product is no longer active');
  const bad = d.options.find((x) => x.problems.length);
  if (bad) throw httpError(409, `Complete the product first: ${bad.sku}: ${bad.problems.join(', ')}`);
  for (const line of optionsOf(l)) {
    const { product } = productOf(line, l, detailsOf(entryOf(id), line.mp_sku_id));
    if (entryOf(id).registered?.[product.sku]) continue;
    // Looked up first, so repeating after a lost answer does not register it twice
    if (!await api.findSku(product.sku)) await api.createSku(product);
    const e = entryOf(id); saveProducts({ ...products(), [id]: { ...e, registered: { ...e.registered, [product.sku]: now() } } });
  }
  return overview();
});
/** Take (or stop taking) this product's new orders. */
function setLive(id, live) {
  const e = entryOf(id);
  if (live) {
    mustConnect();
    if (!describe(id, e).ready) throw httpError(409, 'Register every option of this product at ChinaDivision first');
    if (db.settings.get('set_sfc_products')?.products?.[id]?.live) throw httpError(409, 'SFC ships this product. Stop its SFC orders first');
  }
  saveProducts({ ...products(), [id]: { ...e, live: live === true } });
  return overview();
}
const isLiveListing = (id) => products()[id]?.live === true;

// ---------------- orders ----------------
/**
 * Kinan's IOSS number for an EU order it covers (goods up to EUR 150), or ''. Their API wants it as the SENDER's tax number and
 * refuses a recipient tax number for the EU (20301). A number that is set but unusable stops the order: without it the customer
 * could be asked to pay the VAT again.
 */
function iossOf(o, problems) {
  const cc = o.shipping_address?.country_code; const number = String(process.env.EU_IOSS_NUMBER || '').trim().toUpperCase();
  if (!isEU(cc) || !number) return '';
  if (!/^IM\d{10}$/.test(number)) { problems.push('EU_IOSS_NUMBER must look like IM + 10 digits'); return ''; }
  try { return ddp.prepaidScheme(cc, ddp.toEurMinor(o.subtotal, o.currency) / 100) === 'IOSS' ? number : ''; } catch { problems.push('no exchange rate to check the EUR 150 IOSS limit'); return ''; }
}
function orderOf(o) {
  const problems = []; const items = new Map(); const lines = warehouseLines(o); const eu = isEU(o.shipping_address?.country_code);
  if (!lines.length) problems.push('no warehouse items');
  for (const line of lines) {
    const { product, problems: p, eu: missing } = productOf(line, db.listings.get(line.listing_id), detailsOf(products()[line.listing_id], line.mp_sku_id));
    for (const x of [...p, ...(eu ? missing : [])]) problems.push(`${product.sku}: ${x}`);
    const had = items.get(product.sku);
    items.set(product.sku, { sku: product.sku, product_name: product.product_name, quantity: (had?.quantity || 0) + Number(line.qty), unit_price: Number(line.price) || product.price, product_url: product.product_img_url });
  }
  const a = o.shipping_address || {}; const to = nss.recipientOf(o); const phone = String(a.phone || '').trim();
  for (const [k, v] of [['name', a.name], ['address', a.line1], ['city', a.city], ['postcode', a.postal_code], ['phone', phone], ['country', a.country_code]]) if (!String(v || '').trim()) problems.push(`missing ${k}`);
  const name = String(a.name || '').trim();
  if (name && (!/^[\x20-\x7EÀ-ɏ]+$/.test(name) || /\d/.test(name) || name.split(/\s+/).length < 2)) problems.push('the name must be in Latin letters, with a first and a last name');
  if (phone && !/^[\d()+\- ]{8,20}$/.test(phone)) problems.push('the phone number must have 8 to 20 digits');
  const ioss = iossOf(o, problems);
  return { problems, order: {
    order_id: o.id, first_name: to.first_name, last_name: to.last_name, ship_address1: to.address1, ship_address2: to.address2 || '', ship_city: to.city, ship_state: String(a.state || '').trim().slice(0, 100) || to.city, // required, and many countries have none
    ship_zip: String(a.postal_code || '').trim(), ship_country: to.country_code, ship_phone: phone, ship_email: to.email || '', shop_name: 'KINAN', ...(ioss ? { sender_vat: ioss } : {}), info: [...items.values()]
  } };
}
function orderRow(o) {
  const { problems, order } = orderOf(o);
  return { id: o.id, ref: ref(o), created_at: o.created_at, order_status: o.status, country: o.shipping_address?.country_code || '', items: order.info.map((i) => ({ sku: i.sku, qty: i.quantity })), eu: isEU(o.shipping_address?.country_code),
    status: o.cd.status, code: o.cd.sys_order_id || null, error: o.cd.error || null, warehouse_status: o.cd.warehouse_status || null, track_status: o.cd.track_status || null, method: o.cd.method || null, tracking: o.cd.tracking || null, fee: o.cd.fee ?? null, charged: o.cd.charged === true,
    problems: o.cd.status === 'to_send' ? [...problems, ...(o.hold ? ['the customer asked to store this order'] : [])] : [] };
}
/** Called when an order is paid, before anything is bought. true = ChinaDivision has the goods, so nobody buys them. */
function claim(orderId) {
  const o = db.orders.get(orderId);
  if (!o || o.cd || o.sfc) return Boolean(o?.cd);
  const lines = warehouseLines(o); const mine = lines.filter((l) => isLiveListing(l.listing_id) && products()[l.listing_id].registered?.[skuOf(l)]);
  if (!mine.length) return false;
  const why = mine.length !== lines.length ? 'it also has items that are not there' : lines.length !== o.lines.length ? 'it also has items a supplier ships directly'
    : o.qc_requested === true ? 'the customer asked to approve inspection photos' : require('../payments/stripe').isTestPayment(o) ? 'it was paid with a test payment' : null;
  if (why) { alert(o, `Order ${ref(o)} was not reserved for ChinaDivision`, `It contains ChinaDivision products, but ${why}. It follows the usual purchase and warehouse steps.`); return false; }
  db.orders.update(o.id, (x) => ({ ...x, cd: { status: 'to_send', reserved_at: now() }, timeline: [...(x.timeline || []), { at: now(), event: 'cd_reserved' }] }));
  alert(o, `Order ${ref(o)} is waiting for ChinaDivision`, 'Check it and send it to the ChinaDivision warehouse.');
  return true;
}
const active = (id) => {
  const o = db.orders.get(id);
  if (!o?.cd) throw httpError(404, 'This order is not at ChinaDivision');
  if (CLOSED.includes(o.status)) throw httpError(409, 'This order is closed');
  return o;
};
const send = (id, by = null) => once(`o:${id}`, async () => {
  const o = active(id);
  if (o.cd.status !== 'to_send') throw httpError(409, 'This order was already sent to ChinaDivision, or its last attempt must be checked first');
  mustConnect();
  if (o.hold) throw httpError(409, 'The customer asked us to store this order until they tap “Ship now”');
  const { order, problems } = orderOf(o);
  if (problems.length) throw httpError(409, `Correct the order first: ${problems.join(', ')}`);
  save(id, { status: 'sending', sent_by: by, error: null }); // before the call: a crash must not look like "never sent"
  let r;
  try { r = await api.createOrder(order); } catch (e) {
    save(id, { status: e.unconfirmed ? 'unconfirmed' : 'to_send', error: e.message });
    if (e.unconfirmed) alert(o, `Check order ${ref(o)} at ChinaDivision`, 'ChinaDivision did not confirm it. Check it before doing anything else, or it may ship twice.');
    throw e;
  }
  save(id, { status: 'sent', sys_order_id: r.sys_order_id, sent_at: now() }, 'cd_sent');
  return overview();
});

// The document lists no status numbers, only names. Anything not clearly on its way waits for a person (confirmShipped).
const ON_ITS_WAY = /\b(shipped|dispatched|in transit|out for delivery|delivered)\b/i; const NOT_YET = /\b(not|un|pending|await\w*|waiting|to be|cancel\w*)\b/i;
const onItsWay = (s) => [s.status_name, s.track_status_name].some((x) => x && ON_ITS_WAY.test(x) && !NOT_YET.test(x));

async function refresh(o) {
  const s = await api.orderInfo(o.id);
  const found = ['unconfirmed', 'sending'].includes(o.cd.status);
  save(o.id, { ...(found ? { status: 'sent', sent_at: o.cd.sent_at || now() } : {}), sys_order_id: s.sys_order_id || o.cd.sys_order_id || null, warehouse_status: s.status_name, track_status: s.track_status_name, method: s.method, tracking: s.tracking, last_mile: s.last_mile, fee: s.fee, charged: s.charged, error: null }, found ? 'cd_sent' : null);
  const cur = db.orders.get(o.id);
  if (s.tracking && onItsWay(s)) markShipped(cur, s.tracking, null);
  return s;
}
function markShipped(o, tracking, by) {
  if (o.shipment_id || o.cd.status !== 'sent' || [...CLOSED, 'shipped'].includes(o.status)) return;
  // `cost` stays empty: the document does not say which currency `freight` is in
  const sh = db.shipments.insert({ order_id: o.id, order_ids: [o.id], parcel_ids: [], carrier: 'ChinaDivision', tracking, url: null, last_mile: o.cd.last_mile || null, weight_g: null, cost: null, label: null,
    destination: { country: o.shipping_address?.country, city: o.shipping_address?.city }, shipped_at: now(), shipped_by: by || 'chinadivision', status: 'in_transit', via: 'chinadivision' });
  db.orders.update(o.id, (x) => ({ ...x, status: 'shipped', shipment_id: sh.id, cd: { ...x.cd, status: 'shipped' }, timeline: [...x.timeline, { at: now(), event: 'shipped', tracking, by: by || 'chinadivision' }] }));
  try { require('./adminNotifications').resolve(`cd_order:${o.id}`); } catch { /* optional */ }
  require('../notify').orderShipped(db.orders.get(o.id), [{ carrier: 'ChinaDivision', number: tracking }]);
}
const readable = (o) => { if (!['sent', 'unconfirmed', 'shipped'].includes(o.cd.status)) throw httpError(409, 'This order was not sent to ChinaDivision yet'); };
/** Read it again. After an unclear answer this also finds out that the order does exist there. */
const sync = (id) => once(`o:${id}`, async () => { const o = active(id); readable(o); await refresh(o); return overview(); });
/** A person saw in the portal that the parcel left, but the status name was not one we recognise. */
const confirmShipped = (id, by = null) => once(`o:${id}`, async () => {
  const o = active(id); readable(o); await refresh(o);
  const cur = db.orders.get(id);
  if (!cur.cd.tracking) throw httpError(409, 'ChinaDivision has not given a tracking number yet');
  markShipped(cur, cur.cd.tracking, by);
  return overview();
});
/** After an unclear answer a person looked in the portal and the order is not there. */
const absent = (id) => once(`o:${id}`, async () => {
  const o = active(id);
  if (o.cd.status !== 'unconfirmed') throw httpError(409, 'Nothing to check for this order');
  save(id, { status: 'to_send', error: null });
  return overview();
});
/** Give an order that was not sent back to the usual steps: buying the goods and NextSmartShip. */
const release = (id) => once(`o:${id}`, async () => {
  const o = active(id);
  if (o.cd.status !== 'to_send') throw httpError(409, 'This order was already sent to ChinaDivision');
  db.orders.update(id, (x) => { const { cd: _, ...rest } = x; return { ...rest, sub_orders: x.sub_orders.filter((s) => s.status !== 'SFC_STOCK'), timeline: [...(x.timeline || []), { at: now(), event: 'cd_released' }] }; });
  await require('./orders').procure(id);
  nss.onPaid(id).catch(() => {});
  return overview();
});
/** Before a refund. Returns only when nothing can leave ChinaDivision any more; otherwise throws and nothing is refunded. */
const cancel = (id) => once(`o:${id}`, async () => {
  const o = db.orders.get(id);
  if (!o?.cd || o.cd.status === 'cancelled') return;
  if (o.cd.status === 'to_send') { save(id, { status: 'cancelled' }); return; }
  if (o.cd.status !== 'sent') throw httpError(409, 'Check first whether this order exists at ChinaDivision, on the ChinaDivision page');
  await api.cancelOrder(o.id);
  save(id, { status: 'cancelled' }, 'cd_cancelled');
});

const openOrders = () => db.orders.all((x) => ['sent', 'unconfirmed'].includes(x.cd?.status) && !CLOSED.includes(x.status));
/** Every 30 minutes. */
async function tick() {
  // A call takes at most a minute, so an old "sending" was interrupted
  for (const o of db.orders.all((x) => x.cd?.status === 'sending' && !busy.has(`o:${x.id}`) && now() - (x.cd.updated_at || 0) > 10 * 60e3)) save(o.id, { status: 'unconfirmed', error: 'The last attempt was interrupted' });
  if (api.missingSettings().length) return;
  for (const o of openOrders()) {
    try { await once(`o:${o.id}`, () => refresh(db.orders.get(o.id))); } catch (e) { if (o.cd.status === 'sent') save(o.id, { error: e.message }); }
  }
}
/** A stored, verified webhook: find our order in it and read its state from ChinaDivision. The check above covers the rest. */
async function onWebhook(event) {
  const d = event?.data || {}; const ids = [d.order_id, d.sys_order_id, d.info?.order_id, d.info?.sys_order_id].filter((x) => x !== undefined && x !== null).map(String);
  const o = openOrders().find((x) => ids.includes(x.id) || (x.cd.sys_order_id && ids.includes(x.cd.sys_order_id)));
  if (o) await once(`o:${o.id}`, () => refresh(db.orders.get(o.id)));
  return Boolean(o);
}
const test = () => once('check', async () => { await api.check(); return { ok: true }; });
const categories = () => once('categories', async () => ({ categories: await api.categories() }));

module.exports = { overview, candidates, add, remove, setDetails, labels, register, setLive, isLiveListing, claim, send, sync, confirmShipped, absent, release, cancel, tick, onWebhook, test, categories };
