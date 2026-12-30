// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Collecting a customer's parcels in one of Kinan's warehouses and sending them in one box ("collection plan").
 *
 *   collecting → ready       the expected number arrived, the longest wait is over, the free storage is ending, or the box is full
 *   ready      → combining   the customer confirms the price (services/parcelCare.js); when combining is free it starts by itself
 *   combining  → boxed       the warehouse packed the box. One parcel alone needs no combining and is its own box
 *   boxed      → booked → shipped → delivered   the customer pays for the line with Kinan Ship (services/storedShip.js)
 *
 * Nothing here charges, books or sends: money stays in parcelCare.js and ship/bookings.js. The plan follows those records, so a
 * restart or a parcel handled by hand never leaves it wrong. `advise()` compares sending apart with sending together.
 */
const db = require('../db');
const { httpError } = require('../auth');
const care = require('./parcelCare');
const storedShip = require('./storedShip');

const SETTINGS = 'set_collect';
const DEFAULTS = { open: false, free_days: 30, wait_days: 14, warn_days: 5 };
const OPEN = ['collecting', 'ready', 'combining', 'boxed', 'booked', 'shipped'];
const STATUS = { collecting: 'Collecting your parcels', ready: 'Ready to combine', combining: 'The warehouse is packing your box', boxed: 'Your box is ready: choose a shipping line', booked: 'Booked with Kinan Ship', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Stopped' };
const DAY = 86400e3; const MAX_G = 60000; const MAX_PARCELS = 20;

function settings() { const { id, created_at, updated_at, ...s } = db.settings.get(SETTINGS) || {}; return { ...DEFAULTS, ...s }; }
function saveSettings(b) {
  const next = settings(); const src = b && typeof b === 'object' ? b : {};
  if (src.open !== undefined) { if (typeof src.open !== 'boolean') throw httpError(400, 'Choose on or off'); next.open = src.open; }
  for (const [k, min, max, what] of [['free_days', 1, 180, 'Free storage in days'], ['wait_days', 1, 90, 'Longest wait in days'], ['warn_days', 1, 30, 'Warning before the free storage ends']]) {
    if (src[k] === undefined) continue;
    const n = Number(src[k]); if (!Number.isInteger(n) || n < min || n > max) throw httpError(400, `${what}: from ${min} to ${max}`);
    next[k] = n;
  }
  if (next.warn_days >= next.free_days) throw httpError(400, 'The warning must come before the free storage ends');
  if (db.settings.get(SETTINGS)) db.settings.update(SETTINGS, next); else db.settings.insert({ id: SETTINGS, ...next });
  return next;
}

// ------------------------------------------------------------------ parcels
/** The customer's parcels in this warehouse that nothing holds yet, oldest first. */
const waiting = (userId, key) => db.parcels.all((p) => storedShip.stored(p) && p.customer_id === userId && p.warehouse_key === key && !storedShip.holdOf(p)).sort((a, b) => (a.received_at || 0) - (b.received_at || 0));
const coming = (userId, key) => db.parcels.peek((p) => p.customer_id === userId && !p.order_id && p.status === 'expected' && (!p.warehouse_key || p.warehouse_key === key)).length;
const grams = (list) => list.reduce((n, p) => n + (p.weight_g || 0), 0);

// ------------------------------------------------------------------ advice
const kg = (p) => ({ weight_kg: p.weight_g / 1000, length_cm: p.length_cm || 0, width_cm: p.width_cm || 0, height_cm: p.height_cm || 0 });
/** All parcels as one box: the weights together, and the volume together when every one was measured. */
function together(list) {
  const cm3 = list.every((p) => p.length_cm > 0 && p.width_cm > 0 && p.height_cm > 0) ? list.reduce((n, p) => n + p.length_cm * p.width_cm * p.height_cm, 0) : 0;
  const side = Math.cbrt(cm3); return { weight_kg: grams(list) / 1000, length_cm: side, width_cm: side, height_cm: side };
}
/**
 * Apart or together: shipping only, from the price lists in Admin (ship/companies.js), as an estimate. Null when a parcel has no
 * weight yet or no line goes there. The price paid is always the one of the quote for the measured box.
 */
async function advise(list, { warehouse_key, to_country }) {
  if (!list.length || !to_country || !list.every((p) => p.weight_g > 0)) return null;
  const { profitMinor } = require('../ship/quotes'); const s = require('../ship/settings').get();
  const price = (r) => r.cost_minor + profitMinor(r.cost_minor, { margin_pct: r.margin_pct ?? s.margin_pct, min_profit_minor: r.min_profit_minor ?? s.min_profit_minor });
  const offers = async (parcels) => (await Promise.all(require('../ship/companies').providers().map((p) => p.quote({ warehouse_key, to: { country: to_country }, parcels })))).flat().filter((r) => r.terms.incoterm);
  const cheapest = (rows) => rows.map((r) => ({ r, price: price(r) })).sort((a, b) => a.price - b.price || a.r.days_max - b.r.days_max)[0] || null;
  const one = cheapest(await offers([together(list)]));
  const each = await Promise.all(list.map(async (p) => cheapest(await offers([kg(p)]))));
  if (!one) return null;
  const apart = each.every(Boolean) ? each.reduce((n, x) => n + x.price, 0) : null;
  return { currency: 'EUR', together_minor: one.price, apart_minor: apart, saving_minor: apart === null ? null : Math.max(0, apart - one.price), carrier: one.r.carrier, service: one.r.service, days_min: one.r.days_min, days_max: one.r.days_max, departs_on: one.r.departure.departs_on, cutoff_at: one.r.departure.cutoff_at };
}

// ------------------------------------------------------------------ plan
const tell = (plan, step, vars) => { try { require('./journey').tell(step, plan.user_id, { key: `${step}:${plan.id}:${plan.round || 0}`, ref: plan.warehouse_name, url: '/ship#storage', vars }); } catch (e) { console.warn('[collect] notice', e.message); } };
/** Moves a plan only from the state it was read in, so two runs at once never do a step twice. */
function move(plan, to, patch = {}) {
  let moved = null;
  db.collect_plans.update(plan.id, (p) => { if (p.status !== plan.status) return p; moved = { ...p, ...patch, status: to, events: [...(p.events || []), { at: Date.now(), status: to }].slice(-40) }; return moved; });
  return moved;
}
const freeUntil = (list, s) => (list[0]?.received_at ? list[0].received_at + s.free_days * DAY : null);
function due(plan, list, s, now) {
  if (!list.length) return null;
  if (plan.expected && list.length >= plan.expected) return 'complete';
  if (list.length >= MAX_PARCELS || grams(list) >= MAX_G) return 'full';
  if (freeUntil(list, s) - now <= s.warn_days * DAY) return 'storage';
  if (list[0].received_at && now - list[0].received_at >= plan.wait_days * DAY) return 'waited';
  return null;
}
/** The parcels that fit in one box, oldest first; the rest wait for the next one. */
function boxful(list) { const out = []; for (const p of list) if (out.length < MAX_PARCELS && (!out.length || grams(out) + (p.weight_g || 0) <= MAX_G)) out.push(p); return out; }

const box = (plan) => (plan.box_id ? db.parcels.get(plan.box_id) : null);
/** Brings one plan up to date with its parcels, service, box and booking. */
async function follow(id, now = Date.now()) {
  let plan = db.collect_plans.get(id); const s = settings();
  if (plan?.status === 'collecting') {
    const list = waiting(plan.user_id, plan.warehouse_key); const why = due(plan, list, s, now);
    if (!why) return plan;
    const chosen = boxful(list);
    if (chosen.length === 1) {
      plan = move(plan, 'boxed', { box_id: chosen[0].id, parcel_ids: [chosen[0].id], reason: why, ready_at: now });
    } else {
      plan = move(plan, 'ready', { parcel_ids: chosen.map((p) => p.id), reason: why, ready_at: now });
      if (plan && care.settings().open && care.settings().combine_minor === 0) {
        try { return await confirm(plan.id, { id: plan.user_id }, 0); } catch (e) { console.warn('[collect] combine', plan.id, e.message); }
      }
      if (plan) tell(plan, 'collect_ready', { count: chosen.length });
    }
    if (!plan) return db.collect_plans.get(id);
  }
  if (plan?.status === 'ready') {
    // Staff packed them by hand: every parcel points to the same box
    const boxes = new Set(plan.parcel_ids.map((x) => db.parcels.get(x)?.box_id || null)); const [only] = boxes;
    if (boxes.size === 1 && only) plan = move(plan, 'boxed', { box_id: only }) || plan;
  }
  if (plan?.status === 'ready' && !plan.parcel_ids.every((x) => { const p = db.parcels.get(x); return storedShip.stored(p) && !storedShip.holdOf(p); })) {
    // A parcel left or was used elsewhere meanwhile: the list the customer saw no longer holds
    plan = move(plan, 'collecting', { parcel_ids: [], reason: null }) || plan;
  }
  if (plan?.status === 'combining') {
    const job = db.parcel_jobs.get(plan.job_id);
    if (job?.status === 'done' && job.box_id) plan = move(plan, 'boxed', { box_id: job.box_id }) || plan; // the customer is told by parcelCare
    else if (!job || ['cancelled', 'refunded'].includes(job.status)) plan = move(plan, 'ready', { job_id: null }) || plan;
  }
  if (plan?.status === 'boxed') {
    const b = box(plan); const booking = storedShip.bookingOf(b);
    if (booking) plan = move(plan, 'booked', { booking_id: booking.id }) || plan;
    else if (b?.sent) plan = move(plan, 'shipped') || plan;
    else if (!storedShip.stored(b)) plan = move(plan, 'cancelled', { reason: 'parcel_gone' }) || plan;
    else if (b.weight_g > 0 && b.length_cm > 0 && !plan.choose_told) {
      db.collect_plans.update(plan.id, { choose_told: now }); plan.choose_told = now;
      const a = await advise([b], plan).catch(() => null);
      tell(plan, 'collect_choose', { line: a ? `${a.carrier} · ${a.service}` : null, departs_on: a?.departs_on || null });
    }
  }
  if (plan?.status === 'booked') {
    const b = box(plan);
    if (b?.sent) plan = move(plan, 'shipped') || plan;
    else if (!storedShip.bookingOf(b)) plan = move(plan, 'boxed', { booking_id: null }) || plan;
  }
  if (plan?.status === 'shipped') { const b = plan.booking_id && db.ship_bookings.get(plan.booking_id); if (b?.status === 'delivered') plan = move(plan, 'delivered') || plan; }
  return plan;
}

const mine = (id, user) => { const p = user && db.collect_plans.get(String(id || '')); if (!p || p.user_id !== user.id) throw httpError(404, 'Plan not found'); return p; };
async function start(b, user) {
  const s = settings(); if (!s.open) throw httpError(409, 'Collecting parcels is not available yet');
  const src = b && typeof b === 'object' ? b : {};
  const w = (await require('./customerWarehouses').staffList()).find((x) => x.key === src.warehouse_key);
  if (!w || (!w.open && !waiting(user.id, w.key).length)) throw httpError(400, 'Choose a warehouse from the list');
  const country = String(src.to_country || '').toUpperCase(); if (!require('../countries').isPublicMarket(country)) throw httpError(400, 'Choose a country from the list');
  const whole = (v, min, max, what) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw httpError(400, `${what}: from ${min} to ${max}`); return n; };
  const expected = src.expected === undefined || src.expected === null || src.expected === '' ? null : whole(src.expected, 2, MAX_PARCELS, 'Parcels to wait for');
  const wait_days = src.wait_days === undefined || src.wait_days === '' ? s.wait_days : whole(src.wait_days, 1, Math.min(90, s.free_days), 'Longest wait in days');
  if (db.collect_plans.find((p) => p.user_id === user.id && p.warehouse_key === w.key && ['collecting', 'ready'].includes(p.status))) throw httpError(409, 'You are already collecting parcels in this warehouse');
  const plan = db.collect_plans.insert({ user_id: user.id, warehouse_key: w.key, warehouse_name: w.name, to_country: country, expected, wait_days, status: 'collecting', parcel_ids: [], events: [{ at: Date.now(), status: 'collecting' }] });
  await follow(plan.id); await db.flush();
  return view(db.collect_plans.get(plan.id));
}
/** The customer agrees to the price of combining, as shown; the server's own price must be the same (parcelCare.create). */
async function confirm(id, user, price_minor) {
  const plan = mine(id, user); if (plan.status !== 'ready') throw httpError(409, 'This plan changed. Refresh the page');
  // Claimed before the wait: a double tap must not open two requests
  const claimed = move(plan, 'combining', { round: (plan.round || 0) + 1 }); if (!claimed) throw httpError(409, 'This plan changed. Refresh the page');
  let job;
  try { job = await care.create({ service: 'combine', parcel_ids: plan.parcel_ids, price_minor }, user); } catch (e) { move(claimed, 'ready', { job_id: null }); throw e; }
  db.collect_plans.update(plan.id, { job_id: job.id }); await db.flush();
  return { ...(await view(db.collect_plans.get(plan.id))), pay_url: job.pay_url, demo_payment: job.demo_payment, job_id: job.id };
}
async function stop(id, user) {
  const plan = mine(id, user);
  if (!['collecting', 'ready'].includes(plan.status) || !move(plan, 'cancelled')) throw httpError(409, 'The box is already being packed. Cancel the service instead');
  await db.flush(); return { stopped: plan.id };
}

async function view(plan) {
  const s = settings(); const open = ['collecting', 'ready'].includes(plan.status);
  const list = plan.status === 'collecting' ? waiting(plan.user_id, plan.warehouse_key) : (plan.box_id ? [box(plan)] : plan.parcel_ids.map((x) => db.parcels.get(x))).filter(Boolean);
  const each = care.settings().open ? care.settings().combine_minor : null; const unpaid = plan.status === 'combining' && db.parcel_jobs.get(plan.job_id)?.status === 'pending_payment';
  return { id: plan.id, status: plan.status, status_label: unpaid ? 'Waiting for payment' : STATUS[plan.status], warehouse: plan.warehouse_name, to_country: plan.to_country, expected: plan.expected, wait_days: plan.wait_days, reason: plan.reason || null, arrived: list.length, coming: open ? coming(plan.user_id, plan.warehouse_key) : 0,
    weight_g: grams(list) || null, free_until: open ? freeUntil(list, s) : null, box_id: plan.status === 'boxed' ? plan.box_id : null,
    combine_minor: plan.status === 'ready' && each !== null ? each * plan.parcel_ids.length : null, advice: open || plan.status === 'boxed' ? await advise(list, plan).catch(() => null) : null, created_at: plan.created_at };
}
async function forCustomer(user) {
  const s = settings();
  for (const p of db.collect_plans.all((x) => x.user_id === user.id && OPEN.includes(x.status))) await follow(p.id);
  const plans = db.collect_plans.all((p) => p.user_id === user.id && p.status !== 'cancelled').sort((a, b) => b.created_at - a.created_at).slice(0, 10);
  const warehouses = s.open ? (await require('./customerWarehouses').staffList()).filter((w) => w.open || waiting(user.id, w.key).length).map((w) => ({ key: w.key, name: w.name, country: w.country })) : [];
  return { open: s.open, free_days: s.free_days, wait_days: Math.min(s.wait_days, s.free_days), max_parcels: MAX_PARCELS, warehouses, countries: require('../countries').publicMarkets().map(([code, en, ar]) => [code, en, ar]), plans: await Promise.all(plans.map(view)) };
}

/** Every few minutes: plans, then a warning for parcels whose free storage is ending and that nobody asked to send. */
async function tick(now = Date.now()) {
  const s = settings(); let n = 0;
  for (const p of db.collect_plans.all((x) => OPEN.includes(x.status))) { try { const after = await follow(p.id, now); if (after && after.status !== p.status) n += 1; } catch (e) { console.warn('[collect]', p.id, e.message); } }
  if (s.open) for (const p of db.parcels.all((x) => storedShip.stored(x) && x.received_at && !x.storage_warned && !storedShip.holdOf(x) && x.received_at + (s.free_days - s.warn_days) * DAY <= now
    && x.received_at + s.free_days * DAY > now)) { // never "is ending" about a day that has passed: parcels older than this feature
    db.parcels.update(p.id, { storage_warned: now });
    require('./journey').tell('storage_ending', p.customer_id, { key: `storage_ending:${p.id}`, ref: p.tracking, url: '/ship#storage', vars: { until: p.received_at + s.free_days * DAY } });
  }
  await db.flush();
  return n;
}
/** Admin: every open plan with its customer, and what is worth doing now. */
async function adminList() {
  const plans = db.collect_plans.all((p) => OPEN.includes(p.status)).sort((a, b) => a.created_at - b.created_at).slice(0, 200);
  return Promise.all(plans.map(async (p) => { const u = db.users.get(p.user_id); return { ...(await view(p)), customer: u?.name || '', kinan_id: u?.kinan_id || null }; }));
}

module.exports = { STATUS, settings, saveSettings, advise, together, due, follow, start, confirm, stop, forCustomer, tick, adminList };
