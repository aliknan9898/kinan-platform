// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Live DHL tracking (DHL "Shipment Tracking - Unified" API) for Kinan Ship bookings booked with DHL.
 *
 *   DHL_TRACKING_API_KEY   the API key of the DHL developer app (header DHL-API-Key). Without it: the tracking link only.
 *   DHL_TRACKING_DAILY     optional cap on calls per day (default 200; DHL's free plan allows 250).
 *
 * Each tracking number is asked at most every 2 hours (results are kept on the booking), and only while the parcel
 * is not delivered. When DHL says "delivered", the booking moves to delivered by itself.
 */
const { getJson } = require('./live');

const BASE = () => (process.env.DHL_TRACKING_API_URL || 'https://api-eu.dhl.com/track/shipments');
const REFRESH_MS = 2 * 3600e3;
const configured = () => Boolean(String(process.env.DHL_TRACKING_API_KEY || '').trim());
const isDhl = (carrier) => /dhl/i.test(String(carrier || ''));

// Calls today (UTC), to stay under the plan's daily limit
let usage = { day: '', n: 0 };
const today = () => new Date().toISOString().slice(0, 10);
function allowCall() {
  const cap = Number(process.env.DHL_TRACKING_DAILY) || 200;
  if (usage.day !== today()) usage = { day: today(), n: 0 };
  if (usage.n >= cap) return false;
  usage.n += 1; return true;
}

const STAGE = { 'pre-transit': 'pre_transit', transit: 'in_transit', delivered: 'delivered', failure: 'problem', unknown: 'unknown' };
const place = (l) => [l?.address?.addressLocality, l?.address?.countryCode].filter(Boolean).join(', ');

/** Events of one DHL shipment, newest first: { stage, events: [{ at, text, place }] }. */
async function fetchTrack(number, { lang = 'en', signal = AbortSignal.timeout(10000) } = {}) {
  const url = `${BASE()}?trackingNumber=${encodeURIComponent(number)}&service=express&language=${lang === 'ar' ? 'ar' : 'en'}`;
  const j = await getJson('DHL tracking', url, { signal, headers: { 'DHL-API-Key': process.env.DHL_TRACKING_API_KEY.trim() } });
  const s = (j.shipments || [])[0];
  if (!s) return { stage: 'unknown', events: [] };
  const events = (s.events || []).map((e) => ({ at: Date.parse(e.timestamp) || null, text: String(e.description || e.status || '').slice(0, 200), place: place(e.location) })).filter((e) => e.at && e.text);
  events.sort((a, b) => b.at - a.at);
  return { stage: STAGE[s.status?.statusCode] || 'unknown', events: events.slice(0, 30) };
}

/**
 * Refresh a booking's DHL tracking when due. Returns the booking (updated or not). Never throws: tracking is a bonus,
 * the carrier's own link stays on the page.
 */
async function refresh(b, { force = false } = {}) {
  const db = require('../db');
  if (!configured() || !b || b.status !== 'booked' || !b.tracking || !isDhl(b.tracking.carrier) || !b.tracking.numbers?.length) return b;
  if (!force && b.track && Date.now() - b.track.at < REFRESH_MS) return b;
  if (!allowCall()) return b;
  try {
    const t = await fetchTrack(b.tracking.numbers[0], { lang: b.lang || 'en' });
    let out = db.ship_bookings.update(b.id, (x) => ({ ...x, track: { ...t, at: Date.now() } }));
    if (t.stage === 'delivered') {
      out = db.ship_bookings.update(b.id, (x) => (x.status !== 'booked' ? x : { ...x, status: 'delivered', events: [...(x.events || []), { at: Date.now(), status: 'delivered', note: 'DHL tracking: delivered' }] }));
    }
    await db.flush();
    return out;
  } catch (e) {
    console.warn('[ship] DHL tracking', b.ref, e.message);
    db.ship_bookings.update(b.id, (x) => ({ ...x, track: { ...(x.track || { stage: 'unknown', events: [] }), at: Date.now(), error: true } }));
    return db.ship_bookings.get(b.id);
  }
}

/** Hourly: refresh booked DHL bookings that are due (oldest first, a few at a time). */
async function refreshDue(limit = 20) {
  if (!configured()) return 0;
  const db = require('../db');
  const due = db.ship_bookings.all((b) => b.status === 'booked' && b.tracking && isDhl(b.tracking.carrier) && (!b.track || Date.now() - b.track.at >= REFRESH_MS))
    .sort((a, b) => (a.track?.at || 0) - (b.track?.at || 0)).slice(0, limit);
  for (const b of due) await refresh(b);
  return due.length;
}

module.exports = { configured, fetchTrack, refresh, refreshDue, REFRESH_MS, _usage: () => usage, _resetUsage: () => { usage = { day: '', n: 0 }; } };
