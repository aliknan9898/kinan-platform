// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← MaltaPost eSellers: parcels from Malta to Malta and the EU (no customs border, so nothing is due on delivery).
 *
 *   MALTAPOST_API_KEY         required
 *   MALTAPOST_TRANSIT_LOCAL   working days inside Malta (default 1-3)
 *   MALTAPOST_TRANSIT_EU      working days to the EU (default 3-10)
 *
 * MaltaPost's API gives no delivery time, so these are Kinan's own estimates. It cannot order a collection either: the
 * sender hands the parcel in (`dropoff`). The label is paid and printed on the eSellers website by staff (bookings.js).
 */
const malta = require('../services/maltapost');
const { customsExpected } = require('./ddp');

const missing = () => (malta.view().connected ? [] : ['MALTAPOST_API_KEY']);
function transit(to) {
  const local = to === 'MT';
  const m = String(process.env[local ? 'MALTAPOST_TRANSIT_LOCAL' : 'MALTAPOST_TRANSIT_EU'] || '').match(/^(\d{1,2})-(\d{1,2})$/);
  return m && Number(m[1]) <= Number(m[2]) ? [Number(m[1]), Number(m[2])] : local ? [1, 3] : [3, 10];
}
const grams = (p) => Math.ceil(Math.round(p.weight_kg * 1e6) / 1000);

/** A service is offered only when it has a price for every parcel; the cost is the sum. */
async function quote({ from, to, parcels }) {
  if (from.country !== 'MT' || customsExpected(from.country, to.country)) return [];
  const answers = await Promise.all(parcels.map((p) => malta.rates({ weight_g: grams(p), country: to.country, postcode: to.postal_code })));
  const [min, max] = transit(to.country);
  return answers[0].services.filter((s) => /^[A-Za-z0-9_-]{1,20}$/.test(s.code)).map((s) => {
    const prices = answers.map((a) => a.services.find((x) => x.code === s.code)?.price);
    if (!prices.every((x) => x > 0)) return null;
    return { code: s.code, carrier: 'MaltaPost', service: s.name, cost_minor: prices.reduce((sum, x) => sum + Math.round(x * 100), 0), currency: 'EUR', days_min: min, days_max: max, pickup: false, dropoff: true, ddp: false, tracked: false };
  }).filter(Boolean);
}

/** MaltaPost wants a first name (14) and a last name (20). Null when the name cannot be split to fit. */
function splitName(name) {
  const words = String(name || '').trim().split(/\s+/);
  for (let i = words.length - 1; i > 0; i--) {
    const first = words.slice(0, i).join(' '); const last = words.slice(i).join(' ');
    if (first.length <= 14 && last.length <= 20) return { first_name: first, last_name: last };
  }
  return null;
}
/** The receiver's details that MaltaPost would refuse, by booking field, so they are corrected before payment. */
function check(receiver) {
  const e = {};
  if (!splitName(receiver.name)) e['receiver.name'] = 'MaltaPost needs a first name (up to 14 letters) and a last name (up to 20)';
  for (const [k, max] of [['line1', 50], ['line2', 50], ['postal_code', 17]]) if (String(receiver[k] || '').length > max) e[`receiver.${k}`] = `MaltaPost accepts at most ${max} characters here`;
  if (String(receiver.city || '').length > 35) e['receiver.line1'] = 'The town name is too long for MaltaPost (35 characters)';
  if (!receiver.postal_code) e['receiver.postal_code'] = 'Enter the postcode';
  if (receiver.phone.replace(/[^\d+]/g, '').length > 15) e['receiver.phone'] = 'MaltaPost accepts at most 15 digits';
  return e;
}
/** The work order for one parcel of a booking. */
function workOrder(b, parcel) {
  const r = b.receiver;
  return { ...splitName(r.name), country: r.country, postcode: r.postal_code, town: r.city, address1: r.line1, address2: r.line2 || '',
    phone: r.phone.replace(/[^\d+]/g, ''), email: r.email && r.email.length <= 50 ? r.email : '', weight_g: grams(parcel), service: b.option.id.split(':')[1] };
}

/** Offers depend on the route: switched on or off by the id seen in a price check. */
const services = () => [];

module.exports = { id: 'maltapost', name: 'MaltaPost', configured: () => !missing().length, missing, services, quote, check, workOrder, splitName };
