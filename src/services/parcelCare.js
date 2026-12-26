// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Paid services on parcels kept for a customer (services/storedShip.js): photo inspection, and combining into one box.
 * Also Kinan's packaging: the sizes staff pack in and the rule that every parcel is repacked before it is sent.
 *
 *   pending_payment → paid → review (inspection photos wait for the customer) → done
 *                          → done (parcels combined by the warehouse)
 *   review → problem: the customer says something is wrong. Staff send new photos, or an admin closes or refunds it.
 *
 * The admin sets the prices; a service without a price is not offered, and everything is closed until `open` is switched on.
 * While a service is open its parcels are held: they cannot be booked, boxed, measured, sent or moved. Same money rules as
 * bookings (ship/bookings.js): the price is read here and never from the request, amount and currency must match, and money
 * for a cancelled service goes back by itself. Every check and the write after it run without an await in between.
 */
const crypto = require('crypto');
const db = require('../db');
const { httpError } = require('../auth');
const { config } = require('../config');
const stripe = require('../payments/stripe');

const SETTINGS = 'set_parcel_care';
const SERVICES = { inspection: 'Photo inspection', combine: 'Combine into one box' };
const STATUS = {
  pending_payment: 'Waiting for payment', paid: 'With our warehouse', review: 'Photos are ready: check them', problem: 'Our team is looking at the problem you reported',
  attention: 'Our team is checking this request', refunding: 'Refund in progress', done: 'Done', cancelled: 'Cancelled', refunded: 'Refunded'
};
const CLOSED = ['done', 'cancelled', 'refunded'];
const UNPAID_HOLD_MS = 24 * 3600e3; // the life of a Stripe payment page
const PHOTOS_KEPT_MS = 60 * 86400e3; // after the service is closed
const MAX_PHOTOS = 6; // fits one request (http/respond.js)
const MAX_PARCELS = 20;
/** Kinan's packaging, outer size in cm. A bag has no fixed height; "other" is any other Kinan box: both are measured. */
const PACKAGING = {
  bag: { name: 'Bag 25 × 35 cm', length_cm: 35, width_cm: 25 }, box_s: { name: 'Box 30 × 20 × 10 cm', length_cm: 30, width_cm: 20, height_cm: 10 },
  box_m: { name: 'Box 40 × 30 × 20 cm', length_cm: 40, width_cm: 30, height_cm: 20 }, box_l: { name: 'Box 60 × 40 × 30 cm', length_cm: 60, width_cm: 40, height_cm: 30 }, other: { name: 'Other size' }
};

const now = () => Date.now();
const flush = async () => { if (typeof db.flush === 'function') await db.flush(); };
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const storedShip = () => require('./storedShip');

// ------------------------------------------------------------------ settings
function settings() {
  const s = db.settings.get(SETTINGS) || {};
  return { open: s.open === true, repack_required: s.repack_required === true, inspection_minor: s.inspection_minor ?? null, combine_minor: s.combine_minor ?? null };
}
function saveSettings(body, user) {
  const b = body && typeof body === 'object' ? body : {}; const next = settings();
  for (const k of ['open', 'repack_required']) if (b[k] !== undefined) { if (typeof b[k] !== 'boolean') throw httpError(400, 'Choose on or off'); next[k] = b[k]; }
  for (const k of ['inspection_minor', 'combine_minor']) {
    if (b[k] === undefined) continue;
    // Stripe does not take payments under €0.50
    if (b[k] !== null && !(Number.isInteger(b[k]) && (b[k] === 0 || (b[k] >= 50 && b[k] <= 100000)))) throw httpError(400, 'A price is free, or between €0.50 and €1000');
    next[k] = b[k];
  }
  if (next.open && next.inspection_minor === null && next.combine_minor === null) throw httpError(400, 'Set at least one price before opening the services');
  const doc = { ...next, updated_at: now(), updated_by: user.id };
  if (db.settings.get(SETTINGS)) db.settings.update(SETTINGS, doc); else db.settings.insert({ id: SETTINGS, ...doc });
  return adminView();
}
/** Price of one parcel, or null when the service is not offered. */
const priceOf = (service) => { const s = settings(); return s.open ? s[`${service}_minor`] : null; };

// ------------------------------------------------------------------ records
/** The open service that holds this parcel, or null. */
function jobOf(p) {
  const j = p?.care_job_id ? db.parcel_jobs.get(p.care_job_id) : null;
  return j && !CLOSED.includes(j.status) ? j : null;
}
function move(id, from, to, patch = {}, note = null, by = null) {
  let moved = null;
  db.parcel_jobs.update(id, (j) => {
    if (!from.includes(j.status)) return j;
    moved = { ...j, ...patch, status: to, ...(CLOSED.includes(to) ? { closed_at: now() } : {}), events: [...(j.events || []), { at: now(), status: to, ...(note ? { note } : {}), ...(by ? { by } : {}) }] };
    return moved;
  });
  if (moved) { try { require('../notify').parcelService(moved); } catch (e) { console.warn('[care] notification', e.message); } }
  return moved;
}
const need = (id) => { const j = db.parcel_jobs.get(String(id || '')); if (!j) throw httpError(404, 'Request not found'); return j; };
/** Someone else's request answers exactly like one that does not exist. */
const mine = (id, user) => { const j = user && db.parcel_jobs.get(String(id || '')); if (!j || j.user_id !== user.id) throw httpError(404, 'Request not found'); return j; };
const photosOf = (id) => db.parcel_photos.all((x) => x.job_id === id).sort((a, b) => a.n - b.n);
const tellStaff = (message) => {
  try { require('./adminNotifications').notify({ type: 'order', priority: 'warning', title: 'Parcel service', message, action_url: '/admin#section/kinan-ship', ar: { title: 'خدمة على طرد' } }); } catch { /* best effort */ }
};

function customerView(j) {
  return {
    id: j.id, ref: j.ref, service: j.service, service_label: SERVICES[j.service], status: j.status, status_label: STATUS[j.status], created_at: j.created_at,
    parcels: j.parcels.map((p) => p.tracking), price_minor: j.price_minor, currency: 'EUR', note: j.note || null,
    pay_url: j.status === 'pending_payment' ? j.payment.url || null : null, demo_payment: j.status === 'pending_payment' && j.payment.provider === 'demo',
    photos: ['paid', 'pending_payment'].includes(j.status) ? 0 : j.photos || 0, revision: j.revision || 0, problem: j.problem || null,
    can_cancel: ['pending_payment', 'paid', 'attention'].includes(j.status) && !j.cancel_requested_at, cancel_requested: Boolean(j.cancel_requested_at) && !CLOSED.includes(j.status)
  };
}
function forCustomer(user) {
  const s = settings(); const price = (k) => (s.open ? s[k] : null);
  return { open: s.open, currency: 'EUR', prices: { inspection: price('inspection_minor'), combine: price('combine_minor') }, repacked: s.repack_required, max_parcels: MAX_PARCELS,
    jobs: db.parcel_jobs.all((j) => j.user_id === user.id).sort((a, b) => b.created_at - a.created_at).slice(0, 30).map(customerView) };
}
/** For the warehouse: no prices and no payment. */
function staffList() {
  return db.parcel_jobs.all((j) => ['paid', 'review', 'problem'].includes(j.status)).sort((a, b) => a.created_at - b.created_at).map((j) => {
    const boxes = j.parcels.map((x) => db.parcels.get(x.id)).filter(Boolean);
    return { id: j.id, ref: j.ref, service: j.service, service_label: SERVICES[j.service], status: j.status, recipient: db.users.get(j.user_id)?.name || '', kinan_id: boxes[0]?.kinan_id || null, warehouse_name: boxes[0]?.warehouse_name || null,
      parcels: boxes.map((p) => ({ id: p.id, tracking: p.tracking, location: p.location || null, weight_g: p.weight_g || null })), note: j.note || null, photos: j.photos || 0, problem: j.problem || null, cancel_requested: Boolean(j.cancel_requested_at), created_at: j.created_at };
  });
}
/** On a stored parcel, for the warehouse. */
const staffLine = (p) => { const j = jobOf(p); return j ? { ref: j.ref, service_label: SERVICES[j.service], status: j.status } : null; };
function adminView() {
  return { settings: settings(), jobs: db.parcel_jobs.all().sort((a, b) => b.created_at - a.created_at).slice(0, 200).map((j) => ({
    ...customerView(j), pay_url: undefined, customer: db.users.get(j.user_id)?.name || '', cancel_requested: Boolean(j.cancel_requested_at) && !CLOSED.includes(j.status), last_note: [...(j.events || [])].reverse().find((e) => e.note)?.note || null })) };
}

// ------------------------------------------------------------------ 1. request
async function create(body, user) {
  if (!user) throw httpError(401, 'Sign in to choose a parcel from your storage');
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const service = Object.hasOwn(SERVICES, b.service) ? b.service : null;
  if (!service) throw httpError(400, 'Choose a service');
  const each = priceOf(service);
  if (each === null) throw httpError(409, 'This service is not available yet');
  const ids = [...new Set((Array.isArray(b.parcel_ids) ? b.parcel_ids : []).map(String))];
  if (service === 'inspection' && ids.length !== 1) throw httpError(400, 'Choose one parcel to inspect');
  if (service === 'combine' && ids.length < 2) throw httpError(400, 'Choose at least 2 parcels');
  if (ids.length > MAX_PARCELS) throw httpError(400, `Up to ${MAX_PARCELS} parcels in one box`);
  const ps = ids.map((id) => storedShip().ownParcel(id, user));
  ps.forEach((p) => storedShip().assertFree(p));
  if (!ps.every((p) => p.warehouse_key && p.warehouse_key === ps[0].warehouse_key)) throw httpError(400, 'Only parcels in the same warehouse can share a box');
  const price = each * ids.length;
  // The page sends the price the customer read: a price changed meanwhile is shown again, never charged silently
  if (b.price_minor !== price) throw httpError(409, 'The price has changed. Refresh the page');

  let ref; do { ref = `KC${crypto.randomBytes(4).toString('hex').toUpperCase()}`; } while (db.parcel_jobs.find((x) => x.ref === ref));
  const demo = stripe.demoMode(); const provider = price === 0 ? 'free' : demo ? 'demo' : 'stripe';
  let job = db.parcel_jobs.insert({ ref, user_id: user.id, service, status: price === 0 ? 'paid' : 'pending_payment', parcels: ps.map((p) => ({ id: p.id, tracking: p.tracking })), price_each_minor: each, price_minor: price, currency: 'EUR',
    note: text(b.note, 300) || null, payment: { provider }, events: [{ at: now(), status: price === 0 ? 'paid' : 'pending_payment' }] });
  for (const p of ps) db.parcels.update(p.id, { care_job_id: job.id });
  await flush();
  if (provider === 'free') { require('../notify').parcelServiceWaiting(job); return customerView(job); }
  if (provider === 'stripe') {
    const back = `${config.publicBaseUrl}/ship?service=${job.id}#storage`;
    try {
      const s = await stripe.careCheckout({ job, name: `Kinan Ship ${ref} — ${SERVICES[service]}`, email: db.users.get(user.id)?.email, success_url: back, cancel_url: back });
      job = db.parcel_jobs.update(job.id, (x) => ({ ...x, payment: { ...x.payment, checkout_id: s.id, url: s.url } }));
      await flush();
    } catch (e) {
      move(job.id, ['pending_payment'], 'cancelled', {}, `payment page failed: ${String(e.message).slice(0, 120)}`); await flush();
      throw httpError(502, 'The payment page could not be opened. Nothing was charged. Try again.');
    }
  }
  return customerView(job);
}

// ------------------------------------------------------------------ 2. payment
/** The payment webhook, or a return from Stripe. The same payment twice changes nothing. */
async function paid(pi) {
  const id = pi?.metadata?.parcel_job_id; const j = id && db.parcel_jobs.get(id);
  if (!j) throw new Error(`Payment for an unknown parcel service: ${pi?.id}`); // stays in the inbox for a person to see
  if (j.payment.intent_id === pi.id) return j;
  const amountOk = pi.amount_received === j.price_minor && String(pi.currency).toLowerCase() === 'eur';
  if (j.status === 'pending_payment' && amountOk) {
    const out = move(j.id, ['pending_payment'], 'paid', { payment: { ...j.payment, intent_id: pi.id, mode: pi.livemode ? 'live' : 'test', paid_at: now() } });
    await flush();
    require('../notify').parcelServiceWaiting(out);
    return out;
  }
  const why = amountOk ? `request was ${j.status}` : 'amount mismatch';
  if (!(j.extra_payments || []).some((x) => x.intent_id === pi.id)) db.parcel_jobs.update(j.id, (x) => ({ ...x, extra_payments: [...(x.extra_payments || []), { intent_id: pi.id, amount: pi.amount_received, why, at: now() }] }));
  await flush();
  await stripe.refundIntent(pi.id, 'duplicate'); // a failure throws: the event is tried again
  tellStaff(`${j.ref}: payment ${pi.id} refunded automatically (${why})`);
  return db.parcel_jobs.get(j.id);
}
/** Ask Stripe whether the page was paid instead of waiting for the webhook. */
async function refresh(j, { force = false } = {}) {
  if (j.status !== 'pending_payment' || !j.payment.checkout_id || (!force && now() - (j.payment.checked_at || 0) < 15e3)) return j;
  db.parcel_jobs.update(j.id, (x) => ({ ...x, payment: { ...x.payment, checked_at: now() } }));
  const s = await stripe.retrieveCheckout(j.payment.checkout_id);
  if (s?.payment_status === 'paid' && s.payment_intent) {
    const pi = await stripe.retrieveIntent(typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent.id);
    if (pi?.status === 'succeeded') await paid(pi);
  }
  return db.parcel_jobs.get(j.id);
}
async function view(id, user) {
  const j = mine(id, user);
  try { return customerView(await refresh(j)); } catch (e) { console.warn('[care] payment check', j.ref, e.message); return customerView(db.parcel_jobs.get(j.id)); }
}
/** Without Stripe keys (development and preview): a payment without money. */
async function demoPay(id, user) {
  const j = mine(id, user);
  if (j.payment.provider !== 'demo' || !stripe.demoMode()) throw httpError(409, 'Pay on the payment page');
  const out = move(j.id, ['pending_payment'], 'paid', { payment: { ...j.payment, intent_id: `demo_${j.id}`, mode: 'demo', paid_at: now() } });
  await flush();
  if (out) require('../notify').parcelServiceWaiting(out);
  return customerView(out || db.parcel_jobs.get(j.id));
}
/** Hourly: payments the webhook missed, then requests nobody paid, then photos no longer needed. */
async function tidy(at = now()) {
  let n = 0;
  for (const j of db.parcel_jobs.all((x) => x.status === 'pending_payment')) {
    let known = true;
    if (!stripe.demoMode() && j.payment.checkout_id) { try { await refresh(j, { force: true }); } catch (e) { known = false; console.warn('[care] payment check', j.ref, e.message); } }
    if (known && at - j.created_at > UNPAID_HOLD_MS && move(j.id, ['pending_payment'], 'cancelled', {}, 'not paid in time')) n += 1;
  }
  for (const x of db.parcel_photos.all()) { const j = db.parcel_jobs.get(x.job_id); if (!j || (CLOSED.includes(j.status) && at - (j.closed_at || 0) > PHOTOS_KEPT_MS)) db.parcel_photos.remove(x.id); }
  await flush();
  return n;
}

// ------------------------------------------------------------------ 3. warehouse
/** Nothing is done on a parcel while its customer waits for a cancellation. */
function workOn(id, service, from) {
  const j = need(id);
  if (j.service !== service || !from.includes(j.status)) throw httpError(409, 'This request changed. Refresh the page');
  if (j.cancel_requested_at) throw httpError(409, 'The customer asked to cancel. Wait for the office');
  return j;
}
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
async function addPhotos(id, images, staff) {
  const j = workOn(id, 'inspection', ['paid', 'review', 'problem']);
  const list = Array.isArray(images) ? images : [];
  if (!list.length) throw httpError(400, 'Add at least one photo');
  if (list.length > MAX_PHOTOS) throw httpError(400, `Up to ${MAX_PHOTOS} photos`);
  for (const im of list) { if (typeof im !== 'string' || im.length > 500 * 1024) throw httpError(400, 'A photo is too large'); if (!IMG.test(im)) throw httpError(400, 'Photos must be JPEG, PNG or WebP'); }
  const old = photosOf(j.id);
  list.forEach((data, n) => db.parcel_photos.insert({ job_id: j.id, n, data, by: staff.id }));
  for (const x of old) db.parcel_photos.remove(x.id);
  move(j.id, ['paid', 'review', 'problem'], 'review', { photos: list.length, revision: (j.revision || 0) + 1, problem: null }, null, staff.id);
  await flush();
  return { id: j.id, photos: list.length };
}
function photo(j, n) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(photosOf(j.id).find((x) => x.n === Number(n))?.data || '');
  return m ? { type: m[1], body: Buffer.from(m[2], 'base64') } : null;
}
const customerPhoto = (id, n, user) => photo(mine(id, user), n);
const staffPhoto = (id, n) => photo(need(id), n);
/** Staff put the parcels of a paid request into one box. */
async function combine(id, body, staff) {
  const j = workOn(id, 'combine', ['paid']);
  const box = require('./warehouse').combine({ parcel_ids: j.parcels.map((p) => p.id), weight_g: body?.weight_g, location: body?.location }, staff, { job: j.id });
  move(j.id, ['paid'], 'done', { box_id: box.id, box_tracking: box.tracking }, null, staff.id);
  await flush();
  return { id: j.id, box: box.tracking };
}

// ------------------------------------------------------------------ 4. customer's answer, cancelling, admin
async function decide(id, body, user) {
  const j = mine(id, user);
  if (typeof body?.ok !== 'boolean' || j.status !== 'review' || body.revision !== j.revision) throw httpError(409, 'The photos changed. Refresh the page and look again');
  const problem = body.ok ? null : text(body.note, 500);
  if (!body.ok && !problem) throw httpError(400, 'Tell us what is wrong');
  const out = move(j.id, ['review'], body.ok ? 'done' : 'problem', { problem }, null, 'customer');
  await flush();
  if (!body.ok) tellStaff(`${j.ref}: the customer reported a problem with the inspection photos.`);
  return customerView(out);
}
/** Not paid, or free: cancelled now. Paid: our team refunds it, unless the work is already done. */
async function requestCancel(id, user) {
  let j = mine(id, user);
  if (j.status === 'pending_payment' && j.payment.checkout_id) {
    try { j = await refresh(j, { force: true }); } catch { throw httpError(502, 'We could not check the payment. Try again in a minute.'); }
    if (j.status !== 'pending_payment') throw httpError(409, 'This request was just paid. Ask again to cancel it.');
  }
  if (j.status === 'pending_payment' || (j.status === 'paid' && j.payment.provider === 'free')) move(j.id, [j.status], 'cancelled', {}, 'cancelled by the customer');
  else if (['paid', 'attention'].includes(j.status)) {
    if (!j.cancel_requested_at) { db.parcel_jobs.update(j.id, { cancel_requested_at: now() }); tellStaff(`${j.ref}: the customer asked to cancel. Refund it in Admin → Kinan Ship.`); }
  } else throw httpError(409, 'The warehouse has already done this. Write to support');
  await flush();
  return customerView(db.parcel_jobs.get(j.id));
}
/** Admin: cancel and refund in full, once. */
async function refund(id, user, reason) {
  const j = need(id); const by = user.email || user.id;
  if (j.status === 'pending_payment') { move(j.id, ['pending_payment'], 'cancelled', {}, text(reason, 200) || null, by); await flush(); return adminView(); }
  const claimed = move(j.id, ['paid', 'review', 'problem', 'attention'], 'refunding', {}, text(reason, 200) || null, by);
  if (!claimed) throw httpError(409, 'This request cannot be refunded here');
  await flush();
  try { if (j.payment.provider === 'stripe') await stripe.refundIntent(j.payment.intent_id); } catch (e) {
    move(j.id, ['refunding'], 'attention', {}, `refund failed: ${String(e.message).slice(0, 120)}`, by); await flush();
    throw httpError(502, 'The refund failed. The request is marked for attention; try again later.');
  }
  move(j.id, ['refunding'], j.payment.provider === 'free' ? 'cancelled' : 'refunded', { refunded_at: now() }, null, by); await flush();
  return adminView();
}
/** Admin: the reported problem is settled with the customer (`close`), or the work goes on after a cancellation was asked (`keep`). */
async function settle(id, action, user) {
  const j = need(id); const by = user.email || user.id;
  if (action === 'close') { if (!move(j.id, ['review', 'problem'], 'done', {}, 'settled by the office', by)) throw httpError(409, 'This request changed. Refresh the page'); }
  else if (action === 'keep') { if (j.status !== 'paid' || !j.cancel_requested_at) throw httpError(409, 'This request changed. Refresh the page'); db.parcel_jobs.update(j.id, { cancel_requested_at: null }); }
  else throw httpError(400, 'Unknown action');
  await flush();
  return adminView();
}

module.exports = { SERVICES, PACKAGING, settings, saveSettings, adminView, forCustomer, staffList, staffLine, jobOf, create, paid, view, demoPay, tidy, addPhotos, customerPhoto, staffPhoto, combine, decide, requestCancel, refund, settle };
