// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship's one entry point for the shop, seller, warehouse and admin code. The parts:
 *   carrierRegistry  who can do what      quotes / compareOffers  prices and choice     terms  DDP, DAP, EXW
 *   bookings         booking to delivery  tracking                one timeline          health errors and pauses
 * HTTP routes: src/routes/ship.js. Provider keys and provider answers never leave these modules.
 */
const registry = require('./carrierRegistry');
const quotes = require('./quotes');
const bookings = require('./bookings');
const tracking = require('./tracking');
const health = require('./health');
const compareOffers = require('./compareOffers');
const settings = require('./settings');
const { httpError } = require('../auth');

const SAMPLE = { from: { country: 'GB', city: 'London', postal_code: 'SW1A 1AA' }, to: { country: 'DE', city: 'Berlin', postal_code: '10115' }, parcels: [{ weight_kg: 2, length_cm: 30, width_cm: 20, height_cm: 10 }], goods: { value: 60, description: 'Books', items: 1 }, chargeable_kg: 2 };
const FROM_MALTA = { ...SAMPLE, from: { country: 'MT', city: 'Valletta', postal_code: 'VLT 1000' } };
const TO_DUBAI = { ...SAMPLE, to: { country: 'AE', city: 'Dubai', postal_code: '' } }; // a main Aramex route

/** Admin → test one provider with a sample question. Nothing is booked, bought or registered. */
async function test(id) {
  const p = registry.get(id); if (!p) throw httpError(404, 'Unknown provider');
  if (!registry.view(p).can_test) throw httpError(409, 'This provider cannot be tested here yet');
  try {
    if (id === 'track17') { await health.run(id, 'track', () => require('../services/track17').quota(process.env.TRACK17_API_KEY.trim())); return { ok: true, offers: null, provider: registry.view(p) }; }
    const rows = await health.run(id, 'quote', () => require(p.quoteModule).quote({ maltapost: FROM_MALTA, aramex: TO_DUBAI }[id] || SAMPLE, { signal: AbortSignal.timeout(20000) }));
    return { ok: rows.length > 0, offers: rows.length, provider: registry.view(p) };
  } catch (e) { return { ok: false, offers: 0, error: health.of(id).quote?.error || health.of(id).track?.error || 'No answer', provider: registry.view(p) }; }
}

/** Admin → control centre: providers, what needs attention, and the reports. */
function control() {
  const brief = (b) => ({ id: b.id, ref: b.ref, carrier: b.option.carrier, to: b.receiver.country, status: b.status, track: b.track?.status || null, note: (b.events || []).at(-1)?.note || null });
  const db = require('../db');
  return {
    providers: registry.list(), capabilities: registry.CAPS, errors: health.log().slice(0, 30), priorities: settings.get().priorities,
    alerts: { failed_bookings: db.ship_bookings.all((b) => b.status === 'attention' || bookings.interrupted(b)).map(brief), delayed: tracking.late().map(brief),
      problems: db.ship_bookings.all((b) => b.status === 'booked' && ['exception', 'return_in_transit', 'returned'].includes(b.track?.status)).map(brief), cancel_requests: db.ship_bookings.all((b) => b.cancel_requested_at && ['paid', 'attention'].includes(b.status)).map(brief) },
    reports: compareOffers.report(), min_sample: compareOffers.MIN_SAMPLE
  };
}

module.exports = {
  carriers: registry.publicList, quote: quotes.compare, compare: quotes.compareInternal,
  createShipment: bookings.create, getShipment: bookings.view, cancelShipment: bookings.requestCancel, label: bookings.label, history: bookings.history,
  track: tracking.refresh, onTrackingWebhook: tracking.onWebhook, control, test
};
