// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * One tracking service for every Kinan Ship booking, whatever the carrier.
 *
 * Sources: DHL's own tracking (DHL_TRACKING_API_KEY), UPS's own (UPS_CLIENT_ID / SECRET), and 17TRACK (TRACK17_API_KEY) for
 * everything else, read on a timer and pushed by its webhook. 17TRACK only tracks: it never prices, books or proves terms.
 *
 * booking.track = { status, stage, at, source, eta, delivered_at, events: [{ at, status, text, place, number, source, raw }] }
 *   status  Kinan's stage (STATUSES); `stage` keeps the older words the apps already read
 *   raw     what the carrier said, unchanged, for staff
 * The same scan reported twice, or by two sources, is kept once. A delivered parcel never goes back.
 */
const crypto = require('crypto');
const db = require('../db');
const track17 = require('../services/track17');
const { stepCode } = require('../services/tracking');
const health = require('./health');

const REFRESH_MS = 6 * 3600e3; const KEEP = 100; const LATE_GRACE_DAYS = 2;
const STATUSES = ['label_created', 'collected', 'in_transit', 'customs_clearance', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'exception', 'return_in_transit', 'returned'];
const OLD = { label_created: 'pre_transit', delivered: 'delivered', exception: 'problem', return_in_transit: 'problem', returned: 'problem' };
const LABEL = {
  label_created: ['Label created', 'تم إنشاء البوليصة'], collected: ['Collected by the carrier', 'استلمته شركة الشحن'], in_transit: ['On the way', 'في الطريق'], customs_clearance: ['In customs', 'في الجمارك'],
  ready_for_pickup: ['Ready for pickup', 'جاهز للاستلام'], out_for_delivery: ['Out for delivery', 'خرج للتوصيل'], delivered: ['Delivered', 'تم التسليم'], exception: ['Delivery problem', 'مشكلة في التوصيل'],
  return_in_transit: ['Returning to the sender', 'في طريق العودة إلى المرسل'], returned: ['Returned to the sender', 'أُعيد إلى المرسل']
};
const STEP = { 1: 'in_transit', 4: 'collected', 5: 'in_transit', 6: 'in_transit', 7: 'customs_clearance', 8: 'customs_clearance', 9: 'in_transit', 10: 'out_for_delivery', 11: 'ready_for_pickup', 12: 'delivered', 13: 'exception', 14: 'return_in_transit', 90: 'in_transit' };

/** 17TRACK's sub-status, then its status, as one of ours; null when it says nothing (NotFound, Expired). */
function from17(status, sub) {
  const s = String(sub || ''); const m = String(status || s.split('_')[0] || '');
  if (/^InTransit_Customs/.test(s)) return 'customs_clearance';
  if (s === 'InTransit_PickedUp') return 'collected';
  if (s === 'Exception_Returning') return 'return_in_transit';
  if (s === 'Exception_Returned') return 'returned';
  return { InfoReceived: 'label_created', InTransit: 'in_transit', AvailableForPickup: 'ready_for_pickup', OutForDelivery: 'out_for_delivery', DeliveryFailure: 'exception', Delivered: 'delivered', Exception: 'exception' }[m] || null;
}
const DHL_CODE = { 'pre-transit': 'label_created', transit: 'in_transit', delivered: 'delivered', failure: 'exception' };
/** The words of a scan say more than a carrier's generic "in transit". */
function fromText(text, fallback = null) { const s = STEP[stepCode({ text })] || null; return !s || (fallback && fallback !== 'in_transit') ? fallback || s : s; }

/** One 17TRACK parcel ({ number, track_info }) → { number, events, status, eta }. */
function parse17(parcel) {
  const info = parcel?.track_info || {}; const events = [];
  const add = (e, carrier, status = e?.stage, sub = e?.sub_status) => {
    const when = e?.time_utc || e?.time_iso || [e?.time_raw?.date, e?.time_raw?.time].filter(Boolean).join('T'); if (!when) return;
    const at = Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(when) ? when : `${when}${when.length === 10 ? 'T00:00:00' : ''}Z`); if (!Number.isFinite(at)) return;
    const text = String(e.description_translation?.description || e.description || '').slice(0, 200);
    events.push({ at, status: from17(status, sub) || fromText(text), text, place: String(e.location || '').slice(0, 100), raw: { status: status || null, sub_status: sub || null, description: String(e.description || '').slice(0, 200), carrier: carrier || null } });
  };
  for (const p of [].concat(info.tracking?.providers || [])) for (const e of [].concat(p.events || [])) add(e, p.provider?.name);
  if (info.latest_event) add(info.latest_event, null, info.latest_status?.status, info.latest_status?.sub_status);
  const eta = Date.parse(info.time_metrics?.estimated_delivery_date?.to || info.time_metrics?.estimated_delivery_date?.from || '');
  return { number: String(parcel?.number || ''), events, status: from17(info.latest_status?.status, info.latest_status?.sub_status), eta: Number.isFinite(eta) ? eta : null };
}

const minute = (t) => Math.floor(t / 60e3);
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** The same moment of the same parcel with the same words, or the same milestone, is one event. */
function merge(old, fresh) {
  const out = [...old];
  for (const e of fresh) {
    const twin = out.findIndex((x) => x.number === e.number && minute(x.at) === minute(e.at) && (norm(x.text) === norm(e.text) || (x.status === e.status && e.status && !['in_transit', 'exception', 'customs_clearance'].includes(e.status))));
    if (twin < 0) out.push(e); else if (!out[twin].status && e.status) out[twin] = { ...out[twin], status: e.status };
  }
  return out.sort((a, b) => b.at - a.at).slice(0, KEEP);
}

/** Saves what a source reported for a booking, moves it to delivered, and tells the customer and the staff. Idempotent. */
async function apply(id, reports, source, { now = Date.now() } = {}) {
  let before = null; let after = null;
  db.ship_bookings.update(id, (b) => {
    if (!['booked', 'delivered'].includes(b.status) || !b.tracking?.numbers?.length) return b;
    const numbers = b.tracking.numbers; const known = (b.track?.events || []).map((e) => ({ ...e, number: e.number || numbers[0] }));
    const events = merge(known, reports.filter((r) => numbers.includes(r.number)).flatMap((r) => r.events.map((e) => ({ ...e, number: r.number, source }))));
    const done = new Set([...events.filter((e) => e.status === 'delivered').map((e) => e.number), ...reports.filter((r) => r.status === 'delivered').map((r) => r.number)]);
    const all = numbers.every((n) => done.has(n)) || b.track?.status === 'delivered';
    const reported = reports.map((r) => r.status).filter((s) => s && s !== 'delivered');
    const status = all ? 'delivered' : events.find((e) => e.status && e.status !== 'delivered')?.status || reported[0] || (done.size ? 'in_transit' : b.track?.status) || null;
    const etas = reports.map((r) => r.eta).filter(Boolean);
    const { error, ...prev } = b.track || {};
    before = b; after = { ...b, track: { ...prev, status, stage: status ? OLD[status] || 'in_transit' : 'unknown', at: now, source, events, eta: all ? null : etas.length ? Math.max(...etas) : prev.eta || null, ...(all ? { delivered_at: prev.delivered_at || events.find((e) => e.status === 'delivered')?.at || now } : {}) } };
    return after;
  });
  if (!after) return db.ship_bookings.get(id);
  const status = after.track.status; const changed = status && status !== before.track?.status;
  if (status === 'delivered' && after.status === 'booked') after = require('./bookings').carrierDelivered(id, `${source === 'dhl' ? 'DHL' : source === 'ups' ? 'UPS' : '17TRACK'} tracking: delivered`) || after;
  else if (changed) {
    try { require('../notify').shipTracking(after, status, LABEL[status]); } catch (e) { console.warn('[ship] tracking notice', e.message); }
    if (['exception', 'return_in_transit', 'returned'].includes(status)) alert(after, 'problem', LABEL[status][0]);
  }
  await db.flush();
  return db.ship_bookings.get(id);
}
function alert(b, what, message) {
  try { require('../services/adminNotifications').notify({ type: 'order', priority: 'warning', key: `ship-${what}:${b.id}`, title: what === 'late' ? 'Kinan Ship parcel is late' : 'Kinan Ship delivery problem', message: `${b.ref} — ${b.option.carrier}: ${message}`, action_url: '/admin#section/kinan-ship', ar: { title: what === 'late' ? 'طرد Kinan Ship متأخر' : 'مشكلة في توصيل Kinan Ship' } }); } catch { /* best effort */ }
}

// ------------------------------------------------------------------ reading
const key17 = () => String(process.env.TRACK17_API_KEY || '').trim();
const isUps = (b) => /\bups\b/i.test(b.tracking.carrier) || b.tracking.numbers.every((n) => /^1Z[0-9A-Z]{16}$/.test(n));
const live = (b) => Boolean(b && b.status === 'booked' && b.tracking?.numbers?.length && !b.demo);
const due = (b, ms = REFRESH_MS) => !b.track || Date.now() - b.track.at >= ms;
function later(b) { db.ship_bookings.update(b.id, (x) => ({ ...x, track: { ...(x.track || { stage: 'unknown', status: null, events: [] }), at: Date.now(), error: true } })); return db.ship_bookings.get(b.id); }

/** Refresh one booking when due. Never throws: the carrier's own link stays on the page. */
async function refresh(b, { force = false } = {}) {
  const dhl = require('./dhlTracking'); const ups = require('./upsProvider');
  if (dhl.covers(b)) return dhl.refresh(b, { force });
  if (!live(b) || (!force && !due(b))) return b;
  try {
    if (ups.canTrack() && isUps(b)) {
      const reports = await health.run('ups', 'track', () => Promise.all(b.tracking.numbers.map(async (number) => { const t = await ups.fetchTrack(number); return { number, eta: t.eta, events: t.events.map((e) => ({ ...e, status: { D: 'delivered', M: 'label_created', X: 'exception', P: 'collected' }[e.raw.type] || fromText(e.text, 'in_transit') })) }; })));
      return await apply(b.id, reports, 'ups');
    }
    if (key17()) return (await read17([b]))[0] || b;
  } catch (e) { console.warn('[ship] tracking', b.ref, e.message); return later(b); }
  return b;
}
async function read17(bookings) {
  const parcels = []; const numbers = bookings.flatMap((b) => b.tracking.numbers);
  await health.run('track17', 'track', () => track17.fetchTracking(numbers, key17(), { onParcel: (p) => parcels.push(parse17(p)) }));
  return Promise.all(bookings.map((b) => apply(b.id, parcels.filter((p) => b.tracking.numbers.includes(p.number.toUpperCase())).map((p) => ({ ...p, number: p.number.toUpperCase() })), '17track')));
}

/** Hourly: every booked parcel that is due, in one 17TRACK request per 40 numbers; then parcels past their delivery time. */
async function refreshDue(limit = 40) {
  let n = await require('./dhlTracking').refreshDue(); const dhl = require('./dhlTracking'); const ups = require('./upsProvider');
  const list = db.ship_bookings.all((b) => live(b) && due(b) && !dhl.covers(b)).sort((a, b) => (a.track?.at || 0) - (b.track?.at || 0)).slice(0, limit);
  const direct = list.filter((b) => ups.canTrack() && isUps(b)); for (const b of direct) await refresh(b);
  const rest = list.filter((b) => !direct.includes(b));
  if (key17() && rest.length) { try { await read17(rest); } catch (e) { console.warn('[ship] 17TRACK', e.message); rest.forEach(later); } n += rest.length; }
  for (const b of late().filter((x) => !x.late_alert_at)) { db.ship_bookings.update(b.id, { late_alert_at: Date.now() }); alert(b, 'late', 'past its delivery time'); } // once per booking
  return n + direct.length;
}
/** Booked parcels that should have arrived: the longest delivery time shown to the customer plus two working days. */
function late(now = Date.now()) {
  const { businessDays } = require('./compareOffers');
  return db.ship_bookings.all((b) => live(b)).filter((b) => { const start = (b.events || []).find((e) => e.status === 'booked')?.at; return start && businessDays(start, now) > b.option.days_max + LATE_GRACE_DAYS; });
}

// ------------------------------------------------------------------ 17TRACK webhook
/** 17TRACK signs with SHA-256 of "<raw body>/<API key>" in the `sign` header. */
function verify(raw, sign) {
  const key = key17(); if (!key || !/^[0-9a-f]{64}$/i.test(String(sign || ''))) return false;
  const want = crypto.createHash('sha256').update(raw).update(`/${key}`).digest();
  return crypto.timingSafeEqual(want, Buffer.from(sign, 'hex'));
}
/** A stored webhook (webhooks.js inbox): the same message twice changes nothing. */
async function onWebhook(msg) {
  if (msg?.event !== 'TRACKING_UPDATED') return 0;
  let n = 0;
  for (const parcel of [].concat(msg.data?.accepted || msg.data || [])) {
    const r = parse17(parcel); r.number = r.number.toUpperCase(); if (!r.number) continue;
    for (const b of db.ship_bookings.all((x) => (x.tracking?.numbers || []).includes(r.number))) { await apply(b.id, [r], '17track'); n += 1; }
  }
  if (n) health.ok('track17', 'webhook');
  return n;
}

/** The customer's timeline: Kinan's stage, the carrier's words and place. */
function publicTrack(b) {
  const t = b.track; if (!t?.events) return null;
  return { stage: t.stage, status: t.status || null, status_label: t.status ? LABEL[t.status][0] : null, at: t.at, estimated_delivery: t.eta || null, delivered_at: t.delivered_at || null,
    events: t.events.slice(0, 20).map((e) => ({ at: e.at, text: e.text, place: e.place, status: e.status || null, ...(b.tracking?.numbers?.length > 1 ? { number: e.number } : {}) })) };
}

module.exports = { STATUSES, LABEL, DHL_CODE, from17, fromText, parse17, merge, apply, refresh, refreshDue, late, verify, onWebhook, publicTrack, REFRESH_MS };
