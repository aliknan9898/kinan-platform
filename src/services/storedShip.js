// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Where Kinan Ship and the warehouse meet.
 *
 *  Out  A parcel kept for a customer (services/warehouse.js, "Customer storage") can be sent with Kinan Ship. The warehouse
 *       measures it; the customer chooses it on /ship; origin, weight and size come from the warehouse's record, never from the
 *       request. The booking reserves the parcel, so it cannot be boxed, sent or booked twice. When the carrier is booked,
 *       staff print the label and record the hand-over with the booking's own tracking number. A cancelled or refunded
 *       booking frees the parcel.
 *  In   A Kinan Ship parcel addressed to one of our warehouses becomes an expected parcel of that customer as soon as it has
 *       a tracking number, so the scan at the dock files it by itself.
 */
const db = require('../db');
const { httpError } = require('../auth');
const customerWarehouses = require('./customerWarehouses');
const terms = require('../ship/terms');
const care = require('./parcelCare');

const UNPAID_HOLD_MS = 24 * 3600e3; // an unpaid booking keeps its parcel this long, the life of its payment page
const LIMIT_CM = 270;
const stored = (p) => Boolean(p && p.customer_id && !p.order_id && p.status === 'received');
const measured = (p) => p.weight_g > 0 && p.length_cm > 0 && p.width_cm > 0 && p.height_cm > 0;
/** Kinan's rule, when it is on: a parcel is sent only in Kinan's packaging. */
const repacked = (p) => Boolean(p.packaging) || !care.settings().repack_required;

/** The booking that holds this parcel, or null. */
function bookingOf(p) {
  const b = p?.ship_booking_id ? db.ship_bookings.get(p.ship_booking_id) : null;
  return b && !['cancelled', 'refunded'].includes(b.status) ? b : null;
}
/** What keeps this parcel from being changed or sent: a booking or a paid service. `job`: the service doing the work itself. */
const holdOf = (p) => bookingOf(p) || care.jobOf(p);
function assertFree(p, { job = null } = {}) {
  const b = bookingOf(p);
  if (b) throw httpError(409, `This parcel is booked with Kinan Ship (${b.ref})`);
  const j = care.jobOf(p);
  if (j && j.id !== job) throw httpError(409, `This parcel has a service in progress (${j.ref})`);
}

const owns = (p, user) => { const u = user && db.users.get(user.id); return Boolean(u && (p.customer_id === u.id || (u.kinan_id && p.kinan_id === u.kinan_id))); };
const warehouseOf = async (p) => (p.warehouse_key ? (await customerWarehouses.staffList()).find((w) => w.key === p.warehouse_key || (w.aliases || []).includes(p.warehouse_key)) || null : null);

/** The customer's parcels in storage. No shelf, no staff notes and no street address. */
async function forCustomer(user) {
  const out = [];
  for (const p of db.parcels.all((x) => stored(x) && owns(x, user))) {
    const w = await warehouseOf(p); const b = bookingOf(p); const j = care.jobOf(p); const ready = measured(p) && repacked(p);
    out.push({ id: p.id, tracking: p.tracking, warehouse: p.warehouse_name || null, country: w?.country || null, city: w?.city || null, received_at: p.received_at || null, parcels_inside: p.combined_from?.length || 1,
      weight_g: p.weight_g || null, length_cm: p.length_cm || null, width_cm: p.width_cm || null, height_cm: p.height_cm || null,
      can_ship: Boolean(!b && !j && w && ready), waiting: b ? 'booked' : j ? 'service' : !w ? 'warehouse' : !measured(p) ? 'measure' : !repacked(p) ? 'repack' : null, packaging: care.PACKAGING[p.packaging]?.name || null, service: j ? { id: j.id, ref: j.ref } : null, booking: b ? { ref: b.ref, status: b.status } : null });
  }
  return out.sort((a, b) => (b.received_at || 0) - (a.received_at || 0));
}

/** A parcel in this customer's storage. Someone else's answers like one that does not exist. */
function ownParcel(id, user) {
  const p = db.parcels.get(String(id || ''));
  if (!stored(p) || !owns(p, user)) throw httpError(404, 'This parcel is not in your storage');
  return p;
}
/** A stored parcel of this customer that is ready to be sent, with its warehouse. */
async function ready(id, user) {
  const w = await warehouseOf(ownParcel(id, user)); const p = ownParcel(id, user);
  assertFree(p);
  if (!w) throw httpError(409, 'The warehouse of this parcel is not recorded. Write to support');
  if (!measured(p)) throw httpError(409, 'The warehouse has not measured this parcel yet');
  if (!repacked(p)) throw httpError(409, 'The warehouse has not repacked this parcel yet');
  return { parcel: p, warehouse: w };
}

/** What the warehouse knows this parcel by, kept with the quote and the booking: our reference, inbound tracking and booking, orders and products. */
function references(id) {
  const box = db.parcels.get(id); if (!box) return null;
  const all = [box, ...(box.combined_from || []).map((x) => db.parcels.get(x)).filter(Boolean)];
  const list = (fn) => [...new Set(all.flatMap(fn).filter(Boolean).map(String))].slice(0, 100);
  const orderIds = list((p) => [p.order_id]);
  return { shipment: box.id, tracking: list((p) => [p.tracking]), inbound_bookings: list((p) => [p.inbound_booking]), orders: orderIds,
    products: [...new Set(orderIds.flatMap((x) => (db.orders.get(x)?.lines || []).map((l) => l.listing_id)).filter(Boolean))].slice(0, 100) };
}

/** The quote request for a stored parcel: only the destination and the goods are the customer's to say. The warehouse never
 *  sets shipping terms: the chosen carrier service decides them (ship/terms.js). */
async function shipmentFor(body, user) {
  const { parcel: p, warehouse: w } = await ready(body.stored_parcel, user);
  return { ...body, from: { country: w.country, city: w.city, postal_code: w.postal_code }, parcels: [{ weight_kg: p.weight_g / 1000, length_cm: p.length_cm, width_cm: p.width_cm, height_cm: p.height_cm }] };
}

/** The warehouse as the sender; the customer is the one who gets the emails. */
async function senderFor(quote, user, body) {
  const { parcel: p, warehouse: w } = await ready(quote.stored_parcel_id, user);
  const box = quote.shipment.parcels[0];
  if (Math.abs(box.weight_kg * 1000 - p.weight_g) > 0.5 || box.length_cm !== p.length_cm || box.width_cm !== p.width_cm || box.height_cm !== p.height_cm) throw httpError(410, 'The warehouse measured the parcel again. Compare prices again.');
  return { name: w.recipient, phone: w.phone, email: db.users.get(user.id)?.email || body?.email, line1: w.line1, line2: w.line2, postal_code: w.postal_code };
}
/** Reserve the parcel for a booking. Checked and written together: no await in between. */
function claim(parcelId, bookingId) {
  const p = db.parcels.get(parcelId);
  if (!stored(p)) throw httpError(409, 'This parcel is no longer in storage');
  assertFree(p);
  db.parcels.update(p.id, { ship_booking_id: bookingId });
}

/** Called whenever a Kinan Ship booking changes status. */
function follow(b) {
  if (b.stored_parcel_id && ['cancelled', 'refunded'].includes(b.status)) {
    const p = db.parcels.get(b.stored_parcel_id);
    if (p?.ship_booking_id === b.id) db.parcels.update(p.id, { ship_booking_id: null });
  }
  if (b.status === 'booked') return expectAtWarehouse(b).catch((e) => { console.error('[ship] expected parcel', b.ref, e.message); return 0; });
  return Promise.resolve(0);
}

const plain = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
/** A booked parcel on its way to one of our warehouses is announced there. Returns how many were added. */
async function expectAtWarehouse(b) {
  const r = b.receiver;
  const w = (await customerWarehouses.staffList()).find((x) => x.country === r.country && plain(x.city) === plain(r.city) && plain(r.line1).startsWith(plain(x.line1)));
  if (!w) return 0;
  const identity = require('./identity');
  const written = `${r.name} ${r.line1}`.match(/KN[0-9A-Z]{8}/i)?.[0];
  let owner = null; try { owner = written ? identity.whoIs(written) : null; } catch { owner = null; }
  if (!owner && b.user_id) { const u = identity.ensure({ id: b.user_id }); if (u?.kinan_id) owner = { user_id: u.id, kinan_id: u.kinan_id }; }
  if (!owner) return 0; // nobody to file it under: the dock scan asks for the Kinan ID as before
  let n = 0;
  for (const number of b.tracking?.numbers || []) {
    const tracking = String(number).trim().toUpperCase().replace(/\s+/g, '');
    if (!tracking || db.parcels.find((p) => String(p.tracking || '').trim().toUpperCase().replace(/\s+/g, '') === tracking)) continue;
    db.parcels.insert({ tracking, carrier: b.tracking.carrier, order_id: null, unmatched: false, status: 'expected', customer_id: owner.user_id, kinan_id: owner.kinan_id, warehouse_key: w.key, warehouse_name: w.name, inbound_booking: b.ref });
    n += 1;
  }
  return n;
}

// ---------------- warehouse staff ----------------
/** Weight and size of a stored parcel, as Kinan Ship prices it, and the Kinan packaging it is in. */
function measure(id, body, staff) {
  const p = db.parcels.get(id);
  if (!stored(p)) throw httpError(409, 'This parcel is no longer in storage');
  assertFree(p);
  const num = (k, max, what) => { const n = Number(body?.[k]); if (!(Number.isFinite(n) && n > 0 && n <= max)) throw httpError(400, what); return Math.round(n * 10) / 10; };
  const packaging = body?.packaging || null;
  if (packaging && !Object.hasOwn(care.PACKAGING, packaging)) throw httpError(400, 'Choose the packaging from the list');
  if (!packaging && care.settings().repack_required) throw httpError(400, 'Repack this parcel in Kinan packaging, then choose its size');
  const size = Object.fromEntries(['length_cm', 'width_cm', 'height_cm'].map((k) => [k, num(k, LIMIT_CM, `Each side must be above 0 and up to ${LIMIT_CM} cm`)]));
  const first = !p.measured_at;
  const out = db.parcels.update(p.id, { weight_g: Math.ceil(num('weight_g', 70000, 'Weight must be in grams, between 1 and 70000 g')), ...size, packaging, measured_at: Date.now(), measured_by: staff.id });
  // A box of a collection plan gets its own message with the best line (services/collect.js)
  const planned = db.collect_plans.peek((x) => x.box_id === p.id && x.status === 'boxed').length;
  if (first && !planned) tell('parcel_measured', p, { kg: out.weight_g / 1000, size: `${out.length_cm} × ${out.width_cm} × ${out.height_cm}` });
  return out;
}
const tell = (name, p, vars) => { try { require('./journey').tell(name, p.customer_id, { key: `${name}:${p.id}`, ref: p.tracking, url: '/ship#storage', vars }); } catch (e) { console.warn('[storage] notice', e.message); } };
/** The parcel left with the carrier of its booking. */
function handOver(id, staff) {
  const p = db.parcels.get(id); const b = bookingOf(p);
  if (!stored(p) || !b) throw httpError(409, 'This parcel has no Kinan Ship booking');
  if (!['booked', 'delivered'].includes(b.status) || !b.tracking) throw httpError(409, 'The carrier is not booked yet');
  const out = db.parcels.update(p.id, { status: 'packed', unmatched: false, sent: { carrier: b.tracking.carrier, tracking: b.tracking.numbers.join(', '), at: Date.now(), by: staff.id, booking: b.ref } });
  tell('parcel_sent', p, out.sent);
  return out;
}
function label(id, n) {
  const b = bookingOf(db.parcels.get(id));
  if (!b) throw httpError(404, 'This parcel has no Kinan Ship booking');
  return require('../ship/bookings').adminLabel(b.id, n);
}
/** What the warehouse needs to know of a booking: no prices, no payment and no receiver details. */
function staffBooking(p) {
  const b = bookingOf(p);
  return b ? { ref: b.ref, status: b.status, carrier: b.option.carrier, service: b.option.service, to: `${b.receiver.city}, ${b.receiver.country}`, incoterm: terms.of(b.option).incoterm, terms: terms.label(terms.of(b.option)), tracking: b.tracking?.numbers.join(', ') || null, label: Boolean(b.label_urls?.length || b.label_docs?.length) } : null;
}

/** Hourly: bookings never paid give their parcel back. A payment that still arrives is refunded by bookings.paid(). */
function releaseUnpaid(at = Date.now()) {
  let n = 0;
  for (const b of db.ship_bookings.all((x) => x.stored_parcel_id && x.status === 'pending_payment' && at - x.created_at > UNPAID_HOLD_MS)) if (require('../ship/bookings').expire(b.id)) n += 1;
  return n;
}

module.exports = { stored, bookingOf, holdOf, ownParcel, assertFree, forCustomer, shipmentFor, senderFor, claim, follow, expectAtWarehouse, measure, handOver, label, staffBooking, releaseUnpaid, references };
