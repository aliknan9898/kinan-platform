// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Warehouse: inbound parcels from Taobao sellers → receive/QC/shelve →
 * consolidate per buyer order → outbound international shipment.
 * Note: per the Distribution Platform agreement (cl. 6.1) goods count as DELIVERED once signed
 * for at your China warehouse. After they leave it, Taobao returns are no longer possible —
 * so QC must happen here, before packing.
 */
const db = require('../db');
const notify = require('../notify');
const orders = require('./orders');
const { httpError } = require('../auth');

const PARCEL_LABEL = { expected: 'Expected', received: 'Received', qc_failed: 'QC failed', packed: 'Packed' };

const CLOSED = ['cancelled', 'refunded'];
/** A message to the customer about a parcel; it never stops the work at the dock. */
const step = (...args) => { try { require('./journey').tell(...args); } catch (e) { console.warn('[notify]', e.message); } };
function normTracking(t) { return String(t || '').trim().toUpperCase().replace(/\s+/g, ''); }

/**
 * A supplier parcel on its way to an order. One that reached the dock before its number was known is waiting unmatched:
 * it joins the order. Returns true only when a new expected parcel was added.
 */
function expect(link) {
  const known = db.parcels.find((x) => normTracking(x.tracking) === normTracking(link.tracking));
  if (!known) { db.parcels.insert({ ...link, status: 'expected' }); return true; }
  if (!known.order_id && !known.customer_id && known.status !== 'packed') db.parcels.update(known.id, { ...link, tracking: known.tracking, unmatched: false });
  return false;
}

/** Scan a tracking number at the dock. Unknown parcels are recorded for manual matching. */
function receive({ tracking, location, weight_g, qc = 'pass', notes, update = false, kinan_id }, staff, warehouse = null) {
  const tr = normTracking(tracking);
  if (!tr) throw httpError(400, 'Tracking number is required');
  const grams = weight_g === undefined || weight_g === null || weight_g === '' ? null : Number(weight_g);
  if (grams !== null && !(Number.isFinite(grams) && grams > 0 && grams <= 70000)) throw httpError(400, 'Weight must be in grams, between 1 and 70000 g');
  // A customer's own parcel carries their Kinan ID: the parcel is filed under that customer
  const customer = String(kinan_id || '').trim() ? require('./identity').whoIs(kinan_id) : null;
  let p = db.parcels.find((x) => normTracking(x.tracking) === tr);
  const owner = p?.order_id && db.orders.get(p.order_id)?.buyer_id;
  if (customer && owner && owner !== customer.user_id) throw httpError(409, 'This parcel belongs to another customer’s order — check the Kinan ID');
  const held = storedShip.holdOf(p);
  // Filed or announced under someone else: only a deliberate correction (update) moves it, never once it is booked
  if (customer && p && !p.order_id && p.customer_id && p.customer_id !== customer.user_id && (update !== true || held)) throw httpError(409, 'This parcel belongs to another customer — check the Kinan ID');
  // Scanned twice: say so and keep the first record unless the person explicitly updates it
  update = update === true;
  if (p && ['received', 'qc_failed'].includes(p.status) && !update) {
    return { parcel: p, matched: Boolean(p.order_id), duplicate: true, readback: readback(p) };
  }
  if (held && (qc === 'fail' || (grams !== null && grams !== p.weight_g))) storedShip.assertFree(p); // its price was paid for this weight
  const patch = {
    status: qc === 'fail' ? 'qc_failed' : 'received',
    location: String(location || '').slice(0, 40) || (update && p ? p.location : null),
    weight_g: grams ?? (update && p ? p.weight_g : null),
    ...(p && grams !== null && grams !== p.weight_g ? { length_cm: null, width_cm: null, height_cm: null, packaging: null } : {}), // weighed again: measure again
    notes: String(notes || '').slice(0, 300) || null,
    ...(warehouse ? { warehouse_key: warehouse.key, warehouse_name: warehouse.name } : {}),
    received_at: Date.now(), received_by: staff.id, ...(customer ? { customer_id: customer.user_id, kinan_id: customer.kinan_id } : {})
  };
  if (!p) {
    p = db.parcels.insert({ tracking: tr, order_id: null, unmatched: true, ...patch });
    notify.parcelReceived(p);
    return { parcel: p, matched: false, readback: readback(p) };
  }
  if (p.status === 'packed') throw httpError(409, 'Parcel is already packed in a shipment');
  p = db.parcels.update(p.id, { ...patch, ...(update ? { updated_by: staff.id, updated_at: Date.now() } : {}) });
  if (p.order_id) {
    orders.recompute(p.order_id);
    // Part of the order is here: the last parcel has its own message (notify.orderStage)
    const o = db.orders.get(p.order_id); const all = db.parcels.all((x) => x.order_id === p.order_id); const got = all.filter((x) => x.status === 'received').length;
    if (!update && p.status === 'received' && got < all.length && o && !CLOSED.includes(o.status)) step('order_parcel', o.buyer_id, { key: `order_parcel:${p.id}`, ref: o.id.slice(-8).toUpperCase(), url: `/#/orders/${o.id}`, vars: { got, total: all.length } });
  } else if (!update) notify.parcelReceived(p);
  return { parcel: p, matched: Boolean(p.order_id), updated: Boolean(update), readback: readback(p) };
}

/** What the scanner should read back: item, order progress and what to do with the parcel next. */
function readback(p) {
  const o = p.order_id ? db.orders.get(p.order_id) : null;
  const line = o?.lines.find((l) => l.mp_sku_id === p.mp_sku_id);
  const ps = o ? db.parcels.all((x) => x.order_id === o.id) : [];
  const got = ps.filter((x) => ['received', 'qc_failed', 'packed'].includes(x.status)).length;
  const c = !o && p.customer_id ? db.users.get(p.customer_id) : null;
  const next = c ? 'Store it under this customer’s Kinan ID' : !o ? 'Put it on the unmatched shelf and link it to an order'
    : CLOSED.includes(o.status) ? 'Keep it apart: this order was cancelled or refunded. Do not ship it'
    : p.status === 'qc_failed' ? 'Keep it apart: quality check failed'
      : got < ps.length ? `Store it: ${ps.length - got} more parcel(s) for this order to come`
        : o.qc_requested && o.qc_review !== 'approved'
          ? (o.qc_review === 'pending' ? 'Wait for the buyer to approve inspection photos' : 'Take inspection photos for the requested items')
          : o.hold ? 'All parcels are here: store it until the customer asks to ship'
            : 'All parcels are here: pack and ship the order';
  return { customer: c ? { kinan_id: p.kinan_id, name: c.name || '' } : null, inspection_order_id: o?.qc_requested && o.status === 'ready_to_ship' ? o.id : null, order_ref: o ? o.id.slice(-8).toUpperCase() : null, item: line ? `${line.title}${line.props ? ` — ${line.props}` : ''} × ${line.qty}` : null, shop: db.sellers.get(p.seller_id)?.shop_name || null,
    parcels_received: got, parcels_total: ps.length, location: p.location || null, warehouse: p.warehouse_name || null, weight_g: p.weight_g || null, received_at: p.received_at || null, next };
}

// ---------------- Customer storage: keep parcels under a Kinan ID and combine them into one box ----------------
const storedShip = require('./storedShip');
const { stored } = storedShip;
const care = require('./parcelCare');
/** Customers with parcels in storage, one row per customer and warehouse. */
function storage() {
  const rows = new Map();
  for (const p of db.parcels.all(stored)) {
    const id = `${p.customer_id}:${p.warehouse_key || ''}`;
    if (!rows.has(id)) rows.set(id, { id, recipient: db.users.get(p.customer_id)?.name || '', kinan_id: p.kinan_id, warehouse_name: p.warehouse_name || null, parcels: [] });
    rows.get(id).parcels.push({ id: p.id, tracking: p.tracking, weight_g: p.weight_g || null, location: p.location || null, received_at: p.received_at, combined: p.combined_from?.length || 0,
      size: p.length_cm ? `${p.length_cm} × ${p.width_cm} × ${p.height_cm} cm` : null, booking: storedShip.staffBooking(p), care: care.staffLine(p), packaging: care.PACKAGING[p.packaging]?.name || null });
  }
  return [...rows.values()];
}
/** Put 2 or more stored parcels of one customer in one box. The box stays in storage; its contents point to it. */
function combine({ parcel_ids, weight_g, location }, staff, { job = null } = {}) {
  const ids = [...new Set((Array.isArray(parcel_ids) ? parcel_ids : []).map(String))];
  const ps = ids.map((id) => db.parcels.get(id));
  if (ps.length < 2) throw httpError(400, 'Choose at least 2 parcels');
  if (!ps.every((p) => p && stored(p))) throw httpError(409, 'A parcel is no longer in storage. Refresh and choose again');
  ps.forEach((p) => storedShip.assertFree(p, { job }));
  const [a] = ps;
  if (!ps.every((p) => p.customer_id === a.customer_id && (p.warehouse_key || null) === (a.warehouse_key || null))) throw httpError(400, 'Only parcels of one customer in the same warehouse can share a box');
  const grams = Number(weight_g);
  if (!(Number.isFinite(grams) && grams > 0 && grams <= 70000)) throw httpError(400, 'Weight must be in grams, between 1 and 70000 g');
  const box = db.parcels.insert({
    tracking: `KB${require('crypto').randomBytes(4).toString('hex').toUpperCase()}`, order_id: null, unmatched: false, status: 'received', customer_id: a.customer_id, kinan_id: a.kinan_id,
    ...(a.warehouse_key ? { warehouse_key: a.warehouse_key, warehouse_name: a.warehouse_name } : {}), weight_g: grams, location: String(location || '').slice(0, 40) || null,
    combined_from: ids, received_at: Date.now(), received_by: staff.id
  });
  for (const p of ps) db.parcels.update(p.id, { status: 'packed', unmatched: false, box_id: box.id });
  return box;
}
/** A stored parcel or box left the warehouse. */
function sendStored(id, { carrier, tracking }, staff) {
  const p = db.parcels.get(id);
  if (!p) throw httpError(404, 'Not found');
  if (!stored(p)) throw httpError(409, 'This parcel is no longer in storage');
  storedShip.assertFree(p);
  if (care.settings().repack_required && !p.packaging) throw httpError(409, 'Repack this parcel in Kinan packaging first');
  if (!String(carrier || '').trim() || !normTracking(tracking)) throw httpError(400, 'Carrier and tracking number are required');
  const out = db.parcels.update(p.id, { status: 'packed', unmatched: false, sent: { carrier: String(carrier).trim().slice(0, 60), tracking: normTracking(tracking).slice(0, 60), at: Date.now(), by: staff.id } });
  step('parcel_sent', p.customer_id, { key: `parcel_sent:${p.id}`, ref: p.tracking, url: '/ship#storage', vars: out.sent });
  return out;
}

function assign(parcelId, orderId) {
  const p = db.parcels.get(parcelId);
  const o = db.orders.get(orderId);
  if (!p || !o) throw httpError(404, 'Not found');
  storedShip.assertFree(p);
  if (p.status === 'packed') throw httpError(409, 'This parcel has already left or was packed in a box');
  if ([...CLOSED, 'pending_payment', 'shipped', 'delivered'].includes(o.status)) throw httpError(409, 'This order is closed, already shipped or not paid yet');
  if (p.customer_id && p.customer_id !== o.buyer_id) throw httpError(409, 'This parcel belongs to another customer — check the Kinan ID');
  const from = p.order_id;
  const r = db.parcels.update(p.id, { order_id: o.id, unmatched: false });
  if (from && from !== o.id) orders.recompute(from);
  orders.recompute(o.id);
  return r;
}

const money = (n) => Math.round(Number(n) * 100) / 100;
const sameAddress = (a, b) => ['country_code', 'city', 'line1', 'postal_code', 'name'].every((k) => String(a?.[k] || '').trim().toLowerCase() === String(b?.[k] || '').trim().toLowerCase());

function inspectionBlocksShipping(order) {
  if (order.qc_requested === true) return order.qc_review !== 'approved';
  return order.qc_review === 'problem';
}

/** The outside warehouse that is already sending this order: it must not leave from our dock as well. */
function sentElsewhere(order) {
  if (order.sfc && order.sfc.status !== 'cancelled') return 'SFC';
  if (order.cd && order.cd.status !== 'cancelled') return 'ChinaDivision';
  return order.nss?.order_number && !['open', 'cancelled'].includes(order.nss.status) ? 'NextSmartShip' : null;
}

function canShip(order) {
  return order.status === 'ready_to_ship' && !order.hold && !inspectionBlocksShipping(order) && !sentElsewhere(order);
}

/**
 * Pack all received parcels of an order into one outbound shipment.
 * `with` = other ready orders of the same customer and address to put in the same box (consolidation):
 * the customer paid shipping per order, so the saving from one combined box goes back to their wallet.
 */
function shippingGroup(orderId, withIds = []) {
  const o = db.orders.get(orderId);
  if (!o) throw httpError(404, 'Order not found');
  const group = [o, ...[...new Set((Array.isArray(withIds) ? withIds : []).map(String))].filter((id) => id !== o.id).map((id) => db.orders.get(id))];
  for (const x of group) {
    if (!x) throw httpError(404, 'Order not found');
    if (x.status !== 'ready_to_ship') throw httpError(409, `Order ${x.id.slice(-8)} is not ready to ship (all parcels must be received and pass QC)`);
    if (x.hold) throw httpError(409, `Order ${x.id.slice(-8)}: the customer asked us to store it until they tap “Ship now”`);
    if (inspectionBlocksShipping(x)) throw httpError(409, 'Wait for the buyer to approve inspection photos');
    if (sentElsewhere(x)) throw httpError(409, `Order ${x.id.slice(-8)} is being shipped by ${sentElsewhere(x)}. Cancel it there first, or the customer gets it twice`);
    if (x !== o && (x.buyer_id !== o.buyer_id || !sameAddress(x.shipping_address, o.shipping_address))) throw httpError(400, 'Only orders of the same customer going to the same address can share a box');
  }
  // One box has one place it leaves from. Parcels scanned without a warehouse are not judged
  const at = new Map(db.parcels.all((p) => p.status === 'received' && p.warehouse_key && group.some((x) => x.id === p.order_id)).map((p) => [p.warehouse_key, p.warehouse_name || p.warehouse_key]));
  if (at.size > 1) throw httpError(409, `The parcels are in different warehouses (${[...at.values()].join(', ')}). Bring them together and scan them again there, then ship`);
  return group;
}

const blank = (v) => v === undefined || v === null || v === '';
/** Weight and cost as typed for a box. Checked before a label is bought too: money is settled on them. */
function checkBox({ weight_g, cost }) {
  if (!blank(weight_g) && !(Number(weight_g) > 0 && Number(weight_g) <= 70000)) throw httpError(400, 'Weight must be in grams, between 1 and 70000 g');
  if (!blank(cost) && !(Number(cost) >= 0 && Number(cost) < 1e6)) throw httpError(400, 'Invalid shipping cost');
}

/**
 * Who pays the import duty and tax of a box: 'kinan', 'customer', or null when nobody has said. It depends on the courier
 * and its service, so a person says it; it is never guessed. The customer reads it on the order (importSummary.js).
 */
function dutyPayer(v) {
  if (blank(v) || v === 'unknown') return null;
  if (!['kinan', 'customer'].includes(v)) throw httpError(400, 'Choose who pays the import duty');
  return v;
}
/** Set or correct it after the box has left (bought labels, outside warehouses, a wrong choice). Every change is kept. */
function setDutyPayer(shipmentId, { duties_paid_by }, staff) {
  const s = db.shipments.get(shipmentId); if (!s) throw httpError(404, 'Shipment not found');
  const next = dutyPayer(duties_paid_by); const now = s.duties_paid_by || null;
  if (next !== now) db.shipments.update(s.id, (x) => ({ ...x, duties_paid_by: next, duties_log: [...(x.duties_log || []), { at: Date.now(), by: staff.id, from: now, to: next }] }));
  return { id: s.id, duties_paid_by: next };
}

function ship(orderId, { carrier, tracking, weight_g, cost, label, duties_paid_by, with: withIds = [] }, staff) {
  const group = shippingGroup(orderId, withIds);
  const [o] = group;
  // Not while a label is being bought. After an unclear purchase the number found at the courier closes it here
  for (const x of group) require('./shopLabels').assertFree(x);
  if (!carrier || !tracking) throw httpError(400, 'Carrier and tracking number are required');
  checkBox({ weight_g, cost });
  const payer = dutyPayer(duties_paid_by);
  const parcels = db.parcels.all((p) => group.some((x) => x.id === p.order_id) && p.status === 'received');
  const s = db.shipments.insert({
    order_id: o.id, order_ids: group.map((x) => x.id), parcel_ids: parcels.map((p) => p.id), carrier: String(carrier).slice(0, 60),
    tracking: String(tracking).slice(0, 60), weight_g: weight_g ? Number(weight_g) : null,
    cost: Number(cost) > 0 ? Math.round(Number(cost) * 100) / 100 : null, // what Kinan paid the courier (for profit reports)
    label: label || null, duties_paid_by: payer,
    destination: { country: o.shipping_address.country, city: o.shipping_address.city },
    shipped_at: Date.now(), shipped_by: staff.id, status: 'in_transit'
  });
  for (const p of parcels) db.parcels.update(p.id, { status: 'packed', shipment_id: s.id });
  for (const x of group) db.orders.update(x.id, (y) => ({ ...y, status: 'shipped', shipment_id: s.id, ...(y.label_purchase ? { label_purchase: null } : {}), timeline: [...y.timeline, { at: Date.now(), event: 'shipped', tracking: s.tracking, ...(group.length > 1 ? { combined: group.length } : {}) }] }));
  // Settle the shipping price with the real weight (overpaid → wallet credit, underpaid → amount due)
  // One parcel without a weight makes the sum too low, and the customer would be refunded for it: then nothing is settled
  const grams = Number(weight_g) || (parcels.every((p) => p.weight_g > 0) ? parcels.reduce((a, p) => a + Number(p.weight_g), 0) : 0);
  settleShipment(group.map((x) => x.id), grams, parcels.every((p) => p.weight_g > 0) ? parcels.reduce((a, p) => a + Number(p.weight_g), 0) : 0);
  for (const x of group) notify.orderShipped(db.orders.get(x.id), [{ carrier: s.carrier, number: s.tracking }]);
  return s;
}

// ---------------- Settling a dispatched box ----------------
const RETRY_MS = 3600e3; const MAX_TRIES = 5;
/** Far from what the parcels weighed: under half, or more than double. Repacking changes a weight, but not this much. */
const oddWeight = (grams, weighed) => weighed > 0 && ((grams < weighed / 2 && weighed - grams > 200) || (grams > weighed * 2 && grams - weighed > 1000));
/**
 * Settles the shipping price of a box that has left. The parcel is already gone, so nothing here may fail silently: what
 * cannot be settled stays on the first order as `shipping_settlement`, is listed in Exceptions, and is tried again or waits
 * for a person. A box is never settled twice.
 *   retry_pending  an error: tried again after an hour, up to 5 times
 *   needs_person   the weight is missing or cannot be right, or the retries are used up (settleByHand)
 */
function settleShipment(ids, grams, weighed = 0, { confirmed = false } = {}) {
  const orders_ = ids.map((id) => db.orders.get(id)); const [first] = orders_; const cur = first.shipping_settlement;
  const keep = (state, reason, error = null) => db.orders.update(first.id, { shipping_settlement: { state, reason, error, order_ids: ids, grams: grams || null, weighed_g: weighed || null, attempts: (cur?.attempts || 0) + (reason === 'error' ? 1 : 0), next_try_at: state === 'retry_pending' ? Date.now() + RETRY_MS : null, at: cur?.at || Date.now() } });
  try {
    const byWeight = orders_.some((x) => require('./shipping').warehousePaid(x) !== null) && !orders_.some((x) => x.shipping_settled);
    if (byWeight && !(grams > 0)) return keep('needs_person', 'no_weight');
    if (byWeight && !confirmed && oddWeight(grams, weighed)) return keep('needs_person', 'odd_weight');
    if (orders_.length === 1) require('./shipping').settleAfterWeighing(first, grams); else settleGroup(orders_, grams);
    if (cur) db.orders.update(first.id, { shipping_settlement: { ...cur, state: 'settled', error: null, next_try_at: null, settled_at: Date.now() } });
  } catch (e) {
    console.error('[shipping] settle failed', first.id, e.message);
    keep((cur?.attempts || 0) + 1 >= MAX_TRIES ? 'needs_person' : 'retry_pending', 'error', String(e.message).slice(0, 200));
  }
  return db.orders.get(first.id);
}
/** Hourly: settlements that failed. */
function retrySettlements(at = Date.now()) {
  let n = 0;
  for (const o of db.orders.all((x) => x.shipping_settlement?.state === 'retry_pending' && (x.shipping_settlement.next_try_at || 0) <= at)) {
    const s = o.shipping_settlement; settleShipment(s.order_ids, s.grams, s.weighed_g, { confirmed: true }); n += 1;
  }
  return n;
}
/** A person looked at the parcel's papers and gives its real weight. */
function settleByHand(orderId, { weight_g }, user) {
  const o = db.orders.get(orderId); const s = o?.shipping_settlement;
  if (!o) throw httpError(404, 'Order not found');
  if (!s || s.state === 'settled') throw httpError(409, 'This order has no open shipping settlement');
  const grams = Number(weight_g);
  if (!(grams > 0 && grams <= 70000)) throw httpError(400, 'Weight must be in grams, between 1 and 70000 g');
  db.orders.update(o.id, (x) => ({ ...x, shipping_settlement: { ...s, grams, attempts: 0 }, timeline: [...(x.timeline || []), { at: Date.now(), event: 'shipping_weight_confirmed', weight_g: grams, by: user.id }] }));
  const out = settleShipment(s.order_ids, grams, s.weighed_g, { confirmed: true });
  if (out.shipping_settlement.state !== 'settled') throw httpError(502, 'The settlement could not be saved. It will be tried again.');
  return { id: out.id, result: out.shipping_settled?.result || null, diff: out.shipping_settled?.diff ?? null };
}

/** One box for several orders: compare one combined shipping price with what was paid in total. */
function settleGroup(group, grams) {
  const shipping = require('./shipping');
  const st = shipping.settings();
  if (!grams || group.some((x) => x.shipping_settled)) return null;
  // Some orders have no price by weight (SFC's carrier price, a flat price, eBay, a free replacement): comparing the box
  // with the zone list would refund or bill a wrong amount. A mixed box needs a person to settle the other orders.
  const fees = group.map(shipping.warehousePaid);
  if (fees.includes(null)) {
    if (fees.some((x) => x !== null)) {
      require('./adminNotifications').notify({ type: 'order', priority: 'warning', title: 'Combined box needs a manual shipping settlement',
        message: `Orders ${group.map((x) => x.id.slice(-8).toUpperCase()).join(', ')} mix weight prices with other shipping prices (SFC, flat, eBay or a replacement); nothing was refunded or charged automatically.`, key: `settle:${group.map((x) => x.id).join(',')}` });
    }
    return null;
  }
  const paid = money(fees.reduce((a, x) => a + x, 0));
  const actual = Math.min(...group.map((x) => shipping.actualFee(x, grams))); // ordered under different price lists: the lower one
  const diff = money(actual - paid);
  const rec = { actual_weight_kg: Math.round(grams) / 1000, actual_fee: actual, diff, combined: group.map((x) => x.id), at: Date.now() };
  const ref = group.map((x) => x.id.slice(-8).toUpperCase()).join(', ');
  if (Math.abs(diff) < st.settle_tolerance) { for (const x of group) db.orders.update(x.id, { shipping_settled: { ...rec, result: 'within_tolerance' } }); return rec; }
  if (diff < 0) {
    const credit = Math.min(-diff, money(group.reduce((a, x) => a + shipping.refundable(x), 0)));
    shipping.creditOnce(group[0], credit, `Combined shipping saving — orders ${ref} shipped in one box`);
    // Each order carries its part of the credit, by what it paid: a later return of one order counts only its own
    let left = credit;
    group.forEach((x, i) => { const part = i === group.length - 1 ? left : Math.min(left, money(credit * fees[i] / (paid || 1))); left = money(left - part); db.orders.update(x.id, { shipping_settled: { ...rec, result: 'credited', credited: part } }); });
  } else {
    db.orders.update(group[0].id, { shipping_due: diff, shipping_settled: { ...rec, result: 'due' } });
    for (const x of group.slice(1)) db.orders.update(x.id, { shipping_settled: { ...rec, result: 'due_on_other_order' } });
  }
  return rec;
}

// ---------------- Check photos (QC) ----------------
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** Warehouse adds photos of the received items; the customer looks at them before the box ships. */
function addQcPhotos(orderId, images, staff) {
  const o = db.orders.get(orderId);
  if (!o) throw httpError(404, 'Order not found');
  if (o.qc_requested !== true) throw httpError(409, 'The buyer did not request photo inspection');
  if (o.status !== 'ready_to_ship') throw httpError(409, 'Receive all parcels before submitting inspection photos');
  if (o.qc_review === 'approved') throw httpError(409, 'The buyer has already approved the photos');
  const list = (Array.isArray(images) ? images : []).map(String);
  if (!list.length) throw httpError(400, 'Add at least one photo');
  if (list.length > 8) throw httpError(400, 'Up to 8 photos per order');
  for (const im of list) { if (!IMG.test(im)) throw httpError(400, 'Photos must be JPEG, PNG or WebP'); if (im.length > 500 * 1024) throw httpError(400, 'A photo is too large'); }
  const at = Math.max(Date.now(), (o.qc_at || 0) + 1);
  const out = db.orders.update(o.id, (x) => ({ ...x, qc_photos: list.map((data) => ({ data, at, by: staff.id })), qc_review: 'pending', qc_note: null, qc_at: at, timeline: [...x.timeline, { at, event: 'qc_photos' }] }));
  try { notify.qcPhotos && notify.qcPhotos(out); } catch { /* email is best effort */ }
  return { photos: out.qc_photos.length, review: out.qc_review };
}

function qcPhoto(order, n) {
  const ph = (order.qc_photos || [])[Number(n) || 0];
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(ph?.data || '');
  return m ? { type: m[1], body: Buffer.from(m[2], 'base64') } : null;
}

/** Customer: photos look right (ship it) or something is wrong (Kinan support looks before it ships). */
function qcDecision(order, buyer, { ok, note, revision }) {
  if (order.buyer_id !== buyer.id) throw httpError(404, 'Not found');
  if (!(order.qc_photos || []).length) throw httpError(409, 'There are no check photos for this order yet');
  if (['shipped', 'delivered'].includes(order.status)) throw httpError(409, 'This order has already shipped');
  if (order.qc_requested === true) {
    if (typeof ok !== 'boolean' || revision !== order.qc_at || order.qc_review !== 'pending' || order.status !== 'ready_to_ship') {
      throw httpError(409, 'Inspection photos changed. Refresh the order before reviewing.');
    }
  }
  const review = ok ? 'approved' : 'problem';
  if (!ok) require('../push').telegram(`⚠️ Customer reported a problem with the warehouse photos — order ${order.id.slice(-8).toUpperCase()}: ${String(note || '').slice(0, 200)}`);
  const updated = db.orders.update(order.id, (x) => ({ ...x, qc_review: review, qc_note: ok ? null : String(note || '').slice(0, 500), timeline: [...x.timeline, { at: Date.now(), event: `qc_${review}` }] }));
  if (ok && updated.qc_requested) { try { notify.qcApproved(updated); } catch { /* email is best effort */ } }
  return updated;
}

// ---------------- Storage: ship several orders together ----------------
/** Customer taps “Ship now”: all their stored orders are released and marked to share one box. */
function releaseStored(buyer) {
  const held = db.orders.all((o) => o.buyer_id === buyer.id && o.hold && !['cancelled', 'refunded', 'shipped', 'delivered'].includes(o.status));
  if (!held.length) throw httpError(409, 'You have no stored orders');
  const group = `grp_${Date.now().toString(36)}`;
  for (const o of held) db.orders.update(o.id, (x) => ({ ...x, hold: false, ship_group: group, timeline: [...x.timeline, { at: Date.now(), event: 'ship_requested' }] }));
  require('../push').toRole('warehouse', { title: 'A customer wants stored items shipped', body: `${held.length} order(s) in one box`, url: '/warehouse', tag: group, ar: { title: 'عميل يطلب شحن أغراضه المخزّنة', body: `${held.length} طلب في صندوق واحد` } });
  return { released: held.length, group };
}

/** Stored orders older than the free storage period are released automatically. */
function releaseExpired(days = Number(process.env.STORAGE_DAYS || 30)) {
  let n = 0;
  for (const o of db.orders.all((x) => x.hold && x.paid_at && Date.now() - x.paid_at > days * 86400e3)) {
    db.orders.update(o.id, (x) => ({ ...x, hold: false, ship_group: x.ship_group || `grp_auto_${x.buyer_id}`, timeline: [...x.timeline, { at: Date.now(), event: 'storage_ended' }] })); n++;
  }
  return n;
}

function markDelivered(orderId) {
  const o = db.orders.get(orderId);
  if (!o || o.status !== 'shipped') throw httpError(409, 'Order has not been shipped yet');
  const sh = o.shipment_id ? db.shipments.get(o.shipment_id) : null;
  const at = sh?.delivered_at || Date.now();
  if (sh && sh.status !== 'delivered') db.shipments.update(sh.id, { status: 'delivered', delivered_at: at });
  for (const id of new Set([o.id, ...(sh?.order_ids || [])])) {
    const order = db.orders.get(id);
    if (order?.status !== 'shipped' || order.shipment_id !== o.shipment_id) continue;
    if (sh && (order.sub_orders || []).some((part) => part.direct && part.status !== 'AE_DELIVERED')) continue;
    for (const entry of db.ledger.all((x) => x.order_id === id && x.status === 'pending_payout')) db.ledger.update(entry.id, { status: 'payable' });
    const delivered = db.orders.update(id, (x) => ({ ...x, status: 'delivered', timeline: [...(x.timeline || []), { at: Date.now(), event: 'delivered' }] }));
    notify.orderDelivered(delivered);
  }
  return db.orders.get(o.id);
}

/** Inventory overview = what is physically in the warehouse right now. */
function inventory() {
  const parcels = db.parcels.all((p) => ['received', 'qc_failed'].includes(p.status) || p.unmatched);
  const byLocation = {};
  for (const p of parcels) (byLocation[p.location || '—'] = byLocation[p.location || '—'] || []).push(p.id);
  return {
    counts: {
      expected: db.parcels.all((p) => p.status === 'expected').length,
      in_stock: parcels.filter((p) => p.status === 'received').length,
      qc_failed: parcels.filter((p) => p.status === 'qc_failed').length,
      unmatched: parcels.filter((p) => p.unmatched).length,
      ready_orders: db.orders.all(canShip).length,
      in_transit: db.shipments.all((s) => s.status === 'in_transit').length
    },
    by_location: byLocation
  };
}

function parcelView(p) {
  const o = p.order_id ? db.orders.get(p.order_id) : null;
  const line = o?.lines.find((l) => l.mp_sku_id === p.mp_sku_id);
  return { ...p, status_label: PARCEL_LABEL[p.status] || p.status, order_status: o?.status, item: line ? `${[line.title, line.props].filter(Boolean).join(' — ')} × ${line.qty}` : p.customer_id ? [db.users.get(p.customer_id)?.name, p.kinan_id].filter(Boolean).join(' · ') : null, shop: db.sellers.get(p.seller_id)?.shop_name };
}

function lists() {
  const readyOrders = db.orders.all((o) => ['ready_to_ship', 'awaiting_parcels', 'attention'].includes(o.status)).map((o) => {
    const ps = db.parcels.all((p) => p.order_id === o.id);
    return { id: o.id, status: o.status, status_label: orders.ORDER_STATUS_LABEL[o.status], destination: `${o.shipping_address.city}, ${o.shipping_address.country}`, recipient: o.shipping_address.name, parcels_total: ps.length, parcels_received: ps.filter((p) => p.status === 'received').length, items: o.lines.reduce((a, l) => a + l.qty, 0), weight_g: ps.reduce((a, p) => a + (Number(p.weight_g) || 0), 0) || null, country_code: o.shipping_address.country_code || null,
      can_ship: canShip(o), label_purchase: require('./shopLabels').view(o), qc_requested: o.qc_requested === true,
      inspection_items: o.lines.filter((line) => line.photo_inspection).map(({ title, props, qty }) => ({ title, props, qty })),
      hold: Boolean(o.hold), ship_group: o.ship_group || null, packaging: o.packaging || 'standard', qc_photos: (o.qc_photos || []).length, qc_review: o.qc_review || null, qc_note: o.qc_note || null,
      combine_with: db.orders.all((x) => x.id !== o.id && x.buyer_id === o.buyer_id && canShip(x) && sameAddress(x.shipping_address, o.shipping_address)).map((x) => x.id) };
  });
  return {
    expected: db.parcels.all((p) => p.status === 'expected').map(parcelView),
    in_stock: db.parcels.all((p) => p.status === 'received' || p.status === 'qc_failed' || p.unmatched).map(parcelView),
    storage: storage(),
    services: care.staffList(), packaging: care.PACKAGING, repack_required: care.settings().repack_required,
    orders: readyOrders,
    shipments: db.shipments.all().slice(-50).reverse().map((x) => ({ ...x, label: x.label ? { type: x.label.type } : null, tracking_url: require('./couriers').trackingUrl(x.carrier, x.tracking) }))
  };
}

module.exports = { dutyPayer, setDutyPayer, shippingGroup, checkBox, expect, receive, storage, combine, sendStored, assign, ship, settleGroup, retrySettlements, settleByHand, markDelivered, inventory, lists, addQcPhotos, qcPhoto, qcDecision, releaseStored, releaseExpired, PARCEL_LABEL };
