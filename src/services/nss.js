// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * NextSmartShip (NSS) as Kinan's China warehouse + international shipping.
 *
 *  1. Paid order with warehouse items (Taobao / manual) → each item is registered at NSS as a product
 *     (SKU, barcode, customs) and an NSS order is created with the customer's address (status "open").
 *     NSS supports order-first: the goods arrive later (Taobao sellers ship them to the NSS China warehouse).
 *  2. When NSS has stock for every item (checked regularly) the order is sent for fulfilment with the
 *     cheapest (or fastest) shipping option → NSS fetches a tracking number and ships.
 *  3. Tracking comes back by webhook (order.shipped, signed) and polling → the Kinan order becomes "shipped"
 *     and the customer gets the tracking link. When only a part has left, the order stays open until the rest follows.
 * Orders paid with test payments are never sent automatically (NSS has no sandbox and charges real fees).
 */
const crypto = require('crypto');
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');
const nss = require('../nss/client');

const now = () => Date.now();
const money = (n) => Math.round(Number(n) * 100) / 100;
const PREFS = 'set_nss_prefs'; const HOOK = 'set_nss_webhook';
const CN_WAREHOUSE = Number(process.env.NSS_WAREHOUSE_ID || 1); // 1 = CN Warehouse

function prefs() { return { auto_create: true, auto_ship: true, shipping: 'cheapest', max_days: 20, ...(db.settings.get(PREFS) || {}) }; }
function savePrefs(b = {}) {
  const p = prefs();
  const doc = {
    auto_create: b.auto_create === undefined ? p.auto_create : Boolean(b.auto_create),
    auto_ship: b.auto_ship === undefined ? p.auto_ship : Boolean(b.auto_ship),
    shipping: ['cheapest', 'fastest', 'balanced'].includes(b.shipping) ? b.shipping : p.shipping,
    max_days: b.max_days === undefined ? p.max_days : Math.min(60, Math.max(3, Number(b.max_days) || 20))
  };
  return db.settings.get(PREFS) ? db.settings.update(PREFS, doc) : db.settings.insert({ id: PREFS, ...doc });
}
const enabled = () => nss.enabled();

// ---------------- products ----------------
/** Customs: a generic HS code and Chinese name per Kinan category (customs officers use generic descriptions). */
const CUSTOMS = {
  women: ['6204.49', '女装', 'polyester'], men: ['6203.43', '男装', 'polyester'], kids: ['6111.20', '童装', 'cotton'], shoes_bags: ['4202.92', '箱包鞋', 'synthetic'],
  beauty: ['3304.99', '化妆品', 'mixed'], home: ['3924.90', '家居用品', 'plastic'], electronics: ['8543.70', '电子产品', 'plastic'], phone: ['8517.79', '手机配件', 'plastic'],
  sports: ['9506.99', '运动用品', 'mixed'], toys: ['9503.00', '玩具', 'plastic'], car: ['8708.99', '汽车配件', 'metal'], other: ['3926.90', '日用品', 'mixed']
};
const customsFor = (l) => CUSTOMS[l?.category] || CUSTOMS.other;
const hash = (s, n = 10) => crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, n).toUpperCase();
/** One NSS SKU per Kinan product option. */
const skuOf = (line) => `KN-${String(line.listing_id).replace(/[^A-Za-z0-9]/g, '').slice(-12)}-${hash(line.mp_sku_id, 8)}`;
/** Cut to NSS's field limit without leaving half a character (emoji) at the end. */
const clip = (s, max) => String(s || '').slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
/** Logistics attribute: a power bank is a battery on its own, not a product with a battery inside. */
function attributeOf(title) {
  if (/power\s?-?bank|充电宝|移动电源/i.test(title)) return 'BATTERY_ONLY';
  if (/battery|电池/i.test(title)) return 'BATTERY_INCLUDED';
  return /magnet|磁/i.test(title) ? 'MAGNETIC' : 'GENERAL_CARGO';
}
const hasZh = (s) => /[一-鿿]/.test(String(s || ''));

const MAX_NAME = 64; // NSS refuses longer product and customs names
/** The option stays readable: the title gives way first, because two options of one product must not look the same. */
function productName(line) {
  const props = line.props ? ` (${clip(line.props, 28)})` : '';
  return clip(line.title, MAX_NAME - props.length) + props;
}
async function ensureProduct(line) {
  const sku = skuOf(line);
  const key = `nss_p_${hash(sku, 16)}`;
  const known = db.settings.get(key);
  if (known && known.product_id) return { sku, product_id: known.product_id };
  const l = db.listings.get(line.listing_id) || {};
  const [hs, zh, material] = customsFor(l);
  const unit = Math.max(1, money(line.price));
  const body = {
    sku, name: productName(line), barcode: `KN${hash(sku, 12)}`,
    attribute: attributeOf(line.title),
    packaging: 'bare-packaged',
    customs: { name_en: clip(String(line.title).replace(/[一-鿿]/g, '').trim(), MAX_NAME) || zh, name_zh: hasZh(clip(line.title, MAX_NAME)) ? clip(line.title, MAX_NAME) : zh, hs_code: hs, material, purpose: 'personal use',
      declared_values: [{ country: 'US', amount: unit, currency: 'USD' }, { country: 'OTHER', amount: unit, currency: 'USD' }] },
    ...(line.image && /^https:\/\//.test(line.image) ? { images: [line.image] } : {}),
    ...(l.weight_kg ? { estimated: { weight: Math.round(l.weight_kg * 1000), length: 200, width: 150, height: 80 } } : {}),
    sales_url: `${config.publicBaseUrl}/p/${line.listing_id}`
  };
  let productId;
  try { productId = (await nss.call('POST', '/products', { body })).data?.product_id; }
  catch (e) {
    // Already registered (e.g. database restored): look it up by SKU
    const list = await nss.call('GET', '/products', { query: { sku, page_size: 10 } }).catch(() => null);
    productId = (list?.data || []).find((p) => p.sku === sku)?.product_id;
    if (!productId) throw e;
  }
  db.settings.get(key) ? db.settings.update(key, { sku, product_id: productId }) : db.settings.insert({ id: key, sku, product_id: productId });
  return { sku, product_id: productId };
}

// ---------------- orders ----------------
const isTest = (o) => require('../payments/stripe').isTestPayment(o);
const warehouseLines = (o) => (o.lines || []).filter((l) => !l.direct);

// NSS wants the two-letter code for the United States; the customer may have typed the name
const US_STATES = Object.fromEntries(('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,PR Puerto Rico')
  .split(',').map((x) => [x.slice(3).toLowerCase(), x.slice(0, 2)]));
const US_CODES = new Set([...Object.values(US_STATES), 'GU', 'VI', 'AS', 'MP', 'AA', 'AE', 'AP']);
/** { state_code } when it can be sent; { extra } keeps a long province name in the address instead of cutting it. */
function stateOf(country, state) {
  const s = String(state || '').trim();
  if (!s) return {};
  if (country === 'US') {
    const code = s.replace(/\./g, '').toUpperCase();
    if (US_CODES.has(code)) return { state_code: code };
    const named = US_STATES[s.toLowerCase().replace(/\s+/g, ' ')];
    return named ? { state_code: named } : { extra: s };
  }
  return s.length <= 10 ? { state_code: s } : { extra: s };
}

function recipientOf(o) {
  const a = o.shipping_address || {};
  const st = stateOf(String(a.country_code || '').toUpperCase(), a.state);
  const line2 = [a.line2, st.extra].filter(Boolean).join(', ');
  const parts = String(a.name || '').trim().split(/\s+/);
  const first = parts.shift() || 'Customer'; const last = parts.join(' ') || first;
  return {
    first_name: first.slice(0, 50), last_name: last.slice(0, 50), phone: String(a.phone || '').slice(0, 30), country_code: String(a.country_code || '').toUpperCase(),
    city: String(a.city || '').slice(0, 80), address1: String(a.line1 || '').slice(0, 200), ...(line2 ? { address2: line2.slice(0, 200) } : {}),
    zip: String(a.postal_code || '').trim().slice(0, 20) || '00000', ...(st.state_code ? { state_code: st.state_code } : {}),
    ...(db.users.get(o.buyer_id)?.email ? { email: db.users.get(o.buyer_id).email } : {})
  };
}

/** Saudi Arabia's national short address (RRRD2929), or '' when it is not one. */
function shortAddress(v) { const s = String(v || '').replace(/[\s-]/g, '').toUpperCase(); return /^[A-Z]{4}\d{4}$/.test(s) ? s : ''; }
const needsShortAddress = (o) => o.shipping_address?.country_code === 'SA' && !shortAddress(o.shipping_address.short_address);
const localized = (o) => (o.shipping_address?.country_code === 'SA' && !needsShortAddress(o) ? { localized_fields: [{ key: 'SHIPPING_SHORT_ADDRESS_SA', value: shortAddress(o.shipping_address.short_address) }] } : {});

const ref = (o) => o.id.slice(-8).toUpperCase();
/** One line in the admin bell per order and problem. */
function alertStaff(o, kind, title, message) {
  try { require('./adminNotifications').notify({ type: 'order', priority: 'warning', title, message, action_url: '/admin#section/orders', key: `nss_${kind}:${o.id}` }); } catch (e) { console.error('[nss] alert', e.message); }
}
function closeAlert(o, kind) { try { require('./adminNotifications').resolve(`nss_${kind}:${o.id}`); } catch { /* optional */ } }

const save = (orderId, patch) => db.orders.update(orderId, (x) => ({ ...x, nss: { ...(x.nss || {}), ...patch, updated_at: now() } }));
const log = (orderId, event, extra = {}) => db.orders.update(orderId, (x) => ({ ...x, timeline: [...(x.timeline || []), { at: now(), event, ...extra }] }));

/** Nothing may be sent for an order in one of these states: not paid, given back, or already on its way. */
const NOT_SENDABLE = ['pending_payment', 'cancelled', 'refunded', 'shipped', 'delivered'];
const assertSendable = (o) => { if (NOT_SENDABLE.includes(o.status) || o.shipment_id) throw httpError(409, 'This order is not paid, was cancelled or has already shipped'); };

/** Create the NSS order for the warehouse items of a paid Kinan order (once): a second call meanwhile gets the same answer. */
const creating = new Map();
function createOrder(orderId, opts) {
  if (!creating.has(orderId)) creating.set(orderId, createOnce(orderId, opts).finally(() => creating.delete(orderId)));
  return creating.get(orderId);
}
async function createOnce(orderId, { force = false } = {}) {
  const o = db.orders.get(orderId);
  if (!o) throw httpError(404, 'Order not found');
  if (o.nss?.order_number) return o;
  assertSendable(o);
  if (o.sfc) throw httpError(409, 'This order is reserved for the SFC warehouse. Release it on the SFC page first');
  if (o.cd) throw httpError(409, 'This order is reserved for the ChinaDivision warehouse. Release it on the ChinaDivision page first');
  if (!enabled()) throw httpError(503, 'NextSmartShip is not connected');
  if (!force && isTest(o)) throw httpError(409, 'This order was paid with a test payment — create it at NextSmartShip by hand if you really want to ship it');
  const lines = warehouseLines(o);
  if (!lines.length) throw httpError(409, 'This order has no items for the China warehouse');
  const items = new Map();
  try {
    for (const l of lines) { const p = await ensureProduct(l); items.set(p.sku, { sku: p.sku, product_id: p.product_id, qty: (items.get(p.sku)?.qty || 0) + l.qty }); }
    const body = { reference_number: o.id, warehouse_id: CN_WAREHOUSE, recipient: recipientOf(o), items: [...items.values()].map(({ sku, qty }) => ({ sku, qty })), note: `Kinan ${ref(o)}`, tags: ['kinan'], ...localized(o) };
    const r = await nss.call('POST', '/orders', { body });
    save(o.id, { order_number: r.data?.order_number, status: 'open', items: [...items.values()], created_at: now(), error: null });
    log(o.id, 'nss_order_created', { nss: r.data?.order_number });
  } catch (e) {
    save(o.id, { error: e.message });
    alertStaff(o, 'create', `Order ${ref(o)} is not at NextSmartShip`, `${e.message}. Correct it, then press “Create at NextSmartShip” on the order.`);
    throw e;
  }
  closeAlert(o, 'create');
  if (needsShortAddress(o)) alertStaff(o, 'short', `Order ${ref(o)} needs a Saudi short address`, 'NextSmartShip cannot ship it without the short address (4 letters and 4 digits). Ask the customer and enter it on the order.');
  return db.orders.get(o.id);
}

/** Shipping options for an NSS order, best first according to the admin's preference. */
async function options(orderId) {
  const o = db.orders.get(orderId);
  if (!o?.nss?.order_number) throw httpError(409, 'Create the order at NextSmartShip first');
  const r = await nss.call('GET', `/orders/${encodeURIComponent(o.nss.order_number)}/shipping-options`);
  const list = (Array.isArray(r.data) ? r.data : r.data?.options || []).map((x) => ({ route_id: x.route_id, channel_id: x.channel_id, name: x.route_name_en || x.route_name, fee: money(x.estimated_fee?.total), currency: x.estimated_fee?.currency || 'USD', min_days: x.min_transit_days, max_days: x.max_transit_days, weight_g: x.estimated_package?.charge_weight || null }));
  const p = prefs();
  const byFee = [...list].sort((a, b) => a.fee - b.fee);
  if (p.shipping === 'fastest') return [...list].sort((a, b) => (a.max_days ?? 99) - (b.max_days ?? 99) || a.fee - b.fee);
  if (p.shipping === 'balanced') return [...byFee.filter((x) => (x.max_days ?? 99) <= p.max_days), ...byFee.filter((x) => (x.max_days ?? 99) > p.max_days)];
  return byFee;
}

/** Send the order for fulfilment with the chosen (or best) shipping option. */
const shipping = new Set();
async function ship(orderId, choice, by) {
  if (shipping.has(orderId)) throw httpError(409, 'This order is already being sent. Wait a moment and refresh.');
  shipping.add(orderId);
  try { return await shipOnce(orderId, choice, by); } finally { shipping.delete(orderId); }
}
async function shipOnce(orderId, { route_id, channel_id } = {}, by = 'auto') {
  const o = db.orders.get(orderId);
  if (!o?.nss?.order_number) throw httpError(409, 'Create the order at NextSmartShip first');
  if (!['open', 'on_hold'].includes(o.nss.status)) throw httpError(409, 'Already sent to NextSmartShip');
  assertSendable(o);
  if (o.nss.cancel_requested_at) throw httpError(409, 'A cancellation was already requested at NextSmartShip');
  if (needsShortAddress(o)) throw httpError(409, 'Enter the customer’s Saudi short address first (4 letters and 4 digits, for example RRRD2929)');
  if (o.hold) throw httpError(409, 'The customer asked us to store this order until they tap “Ship now”');
  let pick = route_id && channel_id ? { route_id: Number(route_id), channel_id: Number(channel_id) } : (await options(orderId))[0];
  if (!pick) throw httpError(422, 'NextSmartShip has no shipping option for this address and parcel');
  assertSendable(db.orders.get(o.id)); // it may have been cancelled or shipped while NSS answered
  await nss.call('POST', `/orders/${encodeURIComponent(o.nss.order_number)}/fulfillments`, { body: { route_id: pick.route_id, channel_id: pick.channel_id } });
  save(o.id, { status: 'requested', route: pick.name || null, est_fee: pick.fee ?? null, requested_at: now(), error: null });
  log(o.id, 'nss_ship_requested', { by, route: pick.name || null });
  return db.orders.get(o.id);
}

/** A package that left the warehouse. A tracking number alone is not proof: it can be reserved before anything is sent. */
const leftWarehouse = (p) => Boolean(p.ship_date) || Boolean(p.delivery_status && !/^(not|un|pending|await|wait|creat|label|cancel|ready)/i.test(p.delivery_status));

/** Read the NSS order: status, tracking; marks the Kinan order shipped when NSS shipped it. */
async function sync(orderId) {
  let o = db.orders.get(orderId);
  if (!o?.nss?.order_number) return o;
  const d = (await nss.call('GET', `/orders/${encodeURIComponent(o.nss.order_number)}`)).data || {};
  o = db.orders.get(orderId); // the webhook and the schedule can ask at the same time: decide on what is true now
  let pk = (d.packages || []).filter((p) => p.nss_tracking_number || p.tracking_number || p.last_mile_tracking_number);
  // The rest was cancelled at NSS: what has left is the whole shipment, and the missing items still have to be refunded.
  // The part may have left since the last look, so the packages count too, not only what was seen before
  const gone = d.status === 'cancelled' ? pk.filter(leftWarehouse) : [];
  const restCancelled = d.status === 'cancelled' && Boolean(o.nss.partly_shipped_at || gone.length);
  if (gone.length) pk = gone;
  save(o.id, { status: d.status || o.nss.status, error: null, hold_reason: d.hold_reason || '', packages: pk.map((p) => ({ tracking: p.nss_tracking_number || p.tracking_number, url: p.nss_tracking_url || p.last_mile_tracking_url || null, last_mile: p.last_mile_tracking_number || null, courier: p.last_mile_courier || null, status: p.delivery_status || '', ship_date: p.ship_date || null })) });
  if (o.nss.cancel_requested_at && ['cancelled', 'fulfilled', 'partially_fulfilled'].includes(d.status)) {
    save(o.id, { cancel_requested_at: null });
    if (restCancelled) { /* told below: a part is on its way */ } else if (d.status === 'cancelled') alertStaff(o, 'cancel', `NextSmartShip cancelled order ${ref(o)}`, 'The warehouse stopped the parcel. Cancel the order now to refund the customer.');
    else alertStaff(o, 'cancel', `Order ${ref(o)} was shipped, not cancelled`, 'The warehouse had already sent the parcel, so the cancellation failed. The customer was not refunded.');
  }
  if (d.status === 'on_hold' && o.nss.status !== 'on_hold') { try { require('../push').telegram(`⚠️ NextSmartShip order ${o.nss.order_number} (Kinan ${o.id.slice(-8)}) is on hold: ${d.hold_reason || 'shipping problem'}`); } catch { /* optional */ } }
  const waiting = pk.length && !o.shipment_id && !['cancelled', 'refunded', 'delivered'].includes(o.status);
  if (waiting && d.status === 'partially_fulfilled' && !o.nss.partly_shipped_at) {
    save(o.id, { partly_shipped_at: now() });
    log(o.id, 'nss_partly_shipped');
    alertStaff(o, 'partial', `Only a part of order ${ref(o)} has left NextSmartShip`, 'The order stays open until the rest is sent. If the rest cannot be sent, cancel it at NextSmartShip and refund only the missing items.');
  }
  if (restCancelled && !o.nss.partly_shipped_at) save(o.id, { partly_shipped_at: now() });
  if (waiting && (d.status === 'fulfilled' || restCancelled)) {
    markShipped(o.id); closeAlert(o, 'partial');
    if (restCancelled) alertStaff(o, 'missing', `Refund the missing items of order ${ref(o)}`, 'NextSmartShip sent a part and cancelled the rest. The customer has not been refunded for the items that were not sent.');
  }
  if (pk.length && d.status !== 'partially_fulfilled' && pk.every((p) => p.delivery_status === 'delivered') && o.status === 'shipped') {
    // Closes the shipment too, and waits for the parts a supplier ships directly before sellers are paid
    require('./warehouse').markDelivered(o.id);
  }
  return db.orders.get(o.id);
}

function markShipped(orderId) {
  const o = db.orders.get(orderId); const p = (o.nss.packages || [])[0];
  const s = db.shipments.insert({ order_id: o.id, order_ids: [o.id], parcel_ids: [], carrier: p.courier || o.nss.route || 'NextSmartShip', tracking: p.tracking, url: p.url || null, last_mile: p.last_mile || null,
    weight_g: null, cost: o.nss.est_fee ?? null, label: null, destination: { country: o.shipping_address?.country, city: o.shipping_address?.city }, shipped_at: now(), shipped_by: 'nss', status: 'in_transit', via: 'nss', packages: o.nss.packages });
  db.orders.update(o.id, (x) => ({ ...x, status: 'shipped', shipment_id: s.id, timeline: [...x.timeline, { at: now(), event: 'shipped', tracking: s.tracking, by: 'nss' }] }));
  require('../notify').orderShipped(db.orders.get(o.id), (o.nss.packages || []).map((x) => ({ carrier: x.courier || 'NextSmartShip', number: x.tracking })));
}

/**
 * Cancel at NSS. Returns only when NSS confirms; the caller refunds the customer after that. While the warehouse is
 * packing, NSS only accepts the request (202 "cancelling") and may still ship, so this throws and tick() follows it up.
 * What we saved can be 30 minutes old, so NSS is asked before the cancel and again after it: no answer, no refund.
 */
async function cancel(orderId) {
  let o = db.orders.get(orderId);
  if (!o?.nss?.order_number) return o;
  // Something has left the warehouse: the caller refunds the whole order after this returns, so it must not
  const assertNothingSent = (x) => { if (x.nss.partly_shipped_at || ['fulfilled', 'partially_fulfilled'].includes(x.nss.status)) throw httpError(409, 'the warehouse has already sent this order or a part of it. Nothing was refunded; refund the missing items as a return'); };
  assertNothingSent(o);
  o = await sync(orderId);
  assertNothingSent(o);
  if (o.nss.status === 'cancelled') return o;
  if (!o.nss.cancel_requested_at) {
    const r = await nss.call('POST', `/orders/${encodeURIComponent(o.nss.order_number)}/cancellations`, { body: {} });
    if (r.data?.cancellation_result === 'cancelled') {
      assertNothingSent(await sync(o.id)); // a part may have left while NSS answered
      save(o.id, { status: 'cancelled' });
      return db.orders.get(o.id);
    }
    // Only "cancelled" is an answer. Anything else means the warehouse is packing the parcel and may still send it.
    save(o.id, { cancel_requested_at: now() });
    log(o.id, 'nss_cancel_requested');
  }
  throw httpError(409, 'the warehouse is already packing this order and was asked to stop. Nothing was refunded; try again when it answers');
}

/** Staff enter the Saudi short address of an order; an order already at NSS is corrected there too. */
async function setShortAddress(orderId, value) {
  const o = db.orders.get(orderId);
  if (!o) throw httpError(404, 'Order not found');
  if (o.shipping_address?.country_code !== 'SA') throw httpError(409, 'Only orders to Saudi Arabia have a short address');
  const short = shortAddress(value);
  if (!short) throw httpError(400, 'The short address has 4 letters and 4 digits, for example RRRD2929');
  if (o.nss?.order_number) {
    if (!['open', 'on_hold'].includes(o.nss.status)) throw httpError(409, 'Already sent to NextSmartShip');
    await nss.call('PATCH', `/orders/${encodeURIComponent(o.nss.order_number)}`, { body: { localized_fields: [{ key: 'SHIPPING_SHORT_ADDRESS_SA', value: short }] } });
    save(o.id, { error: null });
  }
  closeAlert(o, 'short');
  return db.orders.update(o.id, (x) => ({ ...x, shipping_address: { ...x.shipping_address, short_address: short } }));
}

// ---------------- warehouses ----------------
let network = null; let networkAt = 0;
/** The warehouses activated on the NSS account: name and town only (NSS's API has no street address). Kept for an hour. */
async function warehouses() {
  if (!enabled()) return [];
  if (network && now() - networkAt < 3600e3) return network;
  const r = await nss.call('GET', '/warehouses');
  if (!Array.isArray(r.data)) throw new Error('NextSmartShip: unexpected list of warehouses');
  network = r.data.map((w) => ({ id: Number(w.warehouse_id), name: String(w.name || ''), country: String(w.country_code || ''), region: String(w.state || ''), city: String(w.city || ''), operations: Array.isArray(w.operation_types) ? w.operation_types.map(String) : [] }));
  networkAt = now();
  return network;
}

/** Units of a product that our other orders were already promised: sent to NSS for shipping, but not gone yet. */
const PROMISED = ['requested', 'scheduled', 'fulfilling', 'on_hold', 'partially_fulfilled'];
const promised = (productId, exceptId) => db.orders.peek((x) => x.id !== exceptId && PROMISED.includes(x.nss?.status))
  .reduce((sum, x) => sum + (x.nss.items || []).filter((i) => i.product_id === productId).reduce((a, i) => a + (Number(i.qty) || 0), 0), 0);

/** Has NSS received stock for every item of the order, on top of what our other orders are waiting for? */
async function stockReady(o) {
  for (const it of o.nss.items || []) {
    const r = await nss.call('GET', `/inventory/${it.product_id}`).catch(() => null);
    const rows = Array.isArray(r?.data) ? r.data : r?.data ? [r.data] : [];
    const avail = rows.filter((x) => !x.warehouse_id || x.warehouse_id === CN_WAREHOUSE).reduce((a, x) => a + (Number(x.available_qty) || 0) + (Number(x.committed_qty) || 0), 0);
    if (avail - promised(it.product_id, o.id) < it.qty) return false; // available + committed is everything on the shelf
  }
  return true;
}

/** Paid order hook: create the NSS order automatically (real payments only). */
async function onPaid(orderId) {
  if (!enabled() || !prefs().auto_create) return null;
  const o = db.orders.get(orderId);
  if (!o || o.sfc || o.cd || isTest(o) || !warehouseLines(o).length) return null;
  try { return await createOrder(orderId); } catch (e) { console.error('[nss] create order', o.id, e.message); return null; }
}

/** Every 30 minutes: ship orders whose goods arrived, and follow orders in progress. */
async function tick() {
  if (!enabled()) return;
  const p = prefs();
  for (const o of db.orders.all((x) => x.nss?.order_number && !['cancelled', 'refunded', 'delivered'].includes(x.status) && !['cancelled'].includes(x.nss.status))) {
    try {
      if (o.nss.status === 'open') {
        if (!p.auto_ship || o.hold || o.qc_review === 'problem' || isTest(o) || NOT_SENDABLE.includes(o.status) || o.shipment_id || !await stockReady(o)) continue;
        if (o.qc_requested === true && o.qc_review !== 'approved') alertStaff(o, 'qc', `Order ${ref(o)} waits for inspection photos`, 'The goods are at NextSmartShip, but the customer paid for an order they want to see first. Add the photos in the Warehouse app; it ships after the customer approves them.');
        else { closeAlert(o, 'qc'); await ship(o.id); }
      }
      else if (['requested', 'scheduled', 'fulfilling', 'partially_fulfilled', 'on_hold'].includes(o.nss.status) || (o.nss.status === 'fulfilled' && o.status === 'shipped')) await sync(o.id);
    } catch (e) { save(o.id, { error: e.message }); }
  }
}

// ---------------- webhook ----------------
function verify(raw, sig) {
  if (!sig || !process.env.NSS_CLIENT_SECRET) return false;
  const want = crypto.createHmac('sha256', process.env.NSS_CLIENT_SECRET).update(raw).digest('base64');
  const a = Buffer.from(want); const b = Buffer.from(String(sig));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
async function onWebhook(body) {
  const n = body?.data?.order_number || body?.order_number || body?.data?.order?.order_number;
  const o = n && db.orders.find((x) => x.nss?.order_number === n);
  if (!o) return { ignored: true };
  await sync(o.id);
  return { order: o.id };
}
async function registerWebhook() {
  if (!enabled() || !/^https:\/\//.test(config.publicBaseUrl)) return { skipped: true };
  const url = `${config.publicBaseUrl}/webhooks/nss`;
  const s = db.settings.get(HOOK);
  if (s && s.url === url) return s;
  const list = await nss.call('GET', '/webhooks');
  if (!(list.data || []).some((w) => w.endpoint === url && w.topic === 'order.shipped')) await nss.call('POST', '/webhooks', { body: { endpoint: url, topic: 'order.shipped' } });
  const doc = { url, at: now() };
  console.log(`[nss] webhook registered → ${url}`);
  return s ? db.settings.update(HOOK, doc) : db.settings.insert({ id: HOOK, ...doc });
}

async function status() {
  const out = { configured: enabled(), connected: false, balance: null, prefs: prefs(), webhook: db.settings.get(HOOK) || null, customer_code: process.env.NSS_CUSTOMER_CODE || null, error: null };
  if (!out.configured) return out;
  try { out.balance = (await nss.call('GET', '/balance')).data || null; out.connected = true; } catch (e) { out.error = e.message; }
  return out;
}

// ---------------- receiving orders (NSS: one per inbound parcel, created by hand in the NSS portal — not possible by API) ----------------

/** Parcels Taobao sellers sent to the NSS China warehouse that still need a receiving order at NSS. */
function receivings() {
  const out = [];
  for (const p of db.parcels.all((x) => !x.nss_receiving_at && !['received', 'cancelled'].includes(x.status))) {
    const o = db.orders.get(p.order_id); if (!o || ['cancelled', 'refunded'].includes(o.status)) continue;
    const lines = warehouseLines(o).filter((l) => !p.mp_sku_id || String(l.mp_sku_id) === String(p.mp_sku_id));
    const items = (lines.length ? lines : warehouseLines(o)).map((l) => ({ sku: skuOf(l), barcode: `KN${hash(skuOf(l), 12)}`, name: `${l.title}${l.props ? ` (${l.props})` : ''}`.slice(0, 120), qty: l.qty }));
    out.push({ id: p.id, order_id: o.id, order: o.id.slice(-8).toUpperCase(), tracking: String(p.tracking || '').replace(/\s+/g, ''), carrier: p.carrier || '', created_at: p.created_at, items, nss_order: o.nss?.order_number || null });
  }
  return out.sort((a, b) => a.created_at - b.created_at);
}
function receivingDone(parcelId, done = true) {
  const p = db.parcels.get(parcelId); if (!p) throw httpError(404, 'Not found');
  return db.parcels.update(parcelId, { nss_receiving_at: done ? now() : null });
}
/** NSS's China warehouse address for Taobao sellers (recipient carries Kinan's customer code). */
function warehouseAddress() {
  const code = nss.customerCode?.() || process.env.NSS_CUSTOMER_CODE || 'NSS40735';
  return { name: `智选云仓+${code}`, mobile: '18128567051', zip: '523820', state: '广东省', city: '东莞市', district: '大岭山镇', detail: '连平村连环路35号2号楼501室（智选云仓公司件）', country: '中国' };
}

module.exports = { warehouses, shortAddress, setShortAddress, CN_WAREHOUSE, receivings, receivingDone, warehouseAddress, prefs, savePrefs, status, ensureProduct, createOrder, options, ship, sync, cancel, onPaid, tick, verify, onWebhook, registerWebhook, skuOf, recipientOf, attributeOf, CUSTOMS };
