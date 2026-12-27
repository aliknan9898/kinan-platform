// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← MaltaPost eSellers: parcels from Malta to every country MaltaPost has a price for.
 * Malta and the EU have no customs border, so nothing is due on delivery. Elsewhere the post collects import duty, tax and
 * its customs fee from the receiver: those offers are DAP (`dap: true`, owner decision 24 December 2026) and say so
 * everywhere. MaltaPost's API cannot bill them to the sender. Not the USA: see NOT_BY_ESELLERS in services/maltapost.js.
 *
 *   MALTAPOST_API_KEY         required
 *   MALTAPOST_TRANSIT_LOCAL   working days inside Malta (default 1-3)
 *   MALTAPOST_TRANSIT_EU      working days to the EU (default 3-10)
 *   MALTAPOST_TRANSIT_WORLD   working days elsewhere (default 7-20)
 *
 * MaltaPost's API gives no delivery time, so these are Kinan's own estimates. It cannot order a collection either: the
 * sender hands the parcel in (`dropoff`). The label is paid and printed on the eSellers website by staff (bookings.js).
 */
const malta = require('../services/maltapost');
const { customsExpected } = require('./ddp');

const missing = () => (malta.view().connected ? [] : ['MALTAPOST_API_KEY']);
function transit(to) {
  const [zone, usual] = to === 'MT' ? ['LOCAL', [1, 3]] : customsExpected('MT', to) ? ['WORLD', [7, 20]] : ['EU', [3, 10]];
  const m = String(process.env[`MALTAPOST_TRANSIT_${zone}`] || '').match(/^(\d{1,2})-(\d{1,2})$/);
  return m && Number(m[1]) <= Number(m[2]) ? [Number(m[1]), Number(m[2])] : usual;
}
const grams = (p) => Math.ceil(Math.round(p.weight_kg * 1e6) / 1000);

/** From Malta only, and not where eSellers refuses parcels. */
const covers = (shipment) => shipment.from.country === 'MT' && !malta.NOT_BY_ESELLERS.has(shipment.to.country);

/** The first question after a pause can stay without an answer, while a second one is answered in about a second. */
const TIMEOUT_MS = 18000; const ASK_AGAIN_MS = 5000;
/** Asks once more when there is no answer yet, and takes whichever comes first. A price question changes nothing at MaltaPost. */
async function rates(question) {
  let timer;
  const first = malta.rates(question);
  const second = new Promise((resolve) => { timer = setTimeout(() => resolve(malta.rates(question).catch(() => first)), ASK_AGAIN_MS); });
  try { return await Promise.race([first, second]); } finally { clearTimeout(timer); }
}

/** A service is offered only when it has a price for every parcel; the cost is the sum. */
async function quote({ from, to, parcels }) {
  if (!covers({ from, to })) return [];
  const customs = customsExpected(from.country, to.country);
  const answers = await Promise.all(parcels.map((p) => rates({ weight_g: grams(p), country: to.country, postcode: to.postal_code })));
  const [min, max] = transit(to.country);
  const terms = customs ? { incoterm: 'DAP', basis: 'carrier_policy', evidence: { source: 'MaltaPost eSellers', field: 'no duties-paid service outside the EU', value: 'DAP' } } : undefined;
  return answers[0].services.filter((s) => /^[A-Za-z0-9_-]{1,20}$/.test(s.code)).map((s) => {
    const prices = answers.map((a) => a.services.find((x) => x.code === s.code)?.price);
    if (!prices.every((x) => x > 0)) return null;
    return { code: s.code, carrier: 'MaltaPost', service: s.name, cost_minor: prices.reduce((sum, x) => sum + Math.round(x * 100), 0), currency: 'EUR', days_min: min, days_max: max, pickup: false, dropoff: true, terms, ddp: false, dap: customs, customs_form: customs, tracked: false };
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
  if (!receiver.postal_code && !malta.NO_POSTCODE.has(receiver.country)) e['receiver.postal_code'] = 'Enter the postcode';
  if (receiver.phone.replace(/[^\d+]/g, '').length > 15) e['receiver.phone'] = 'MaltaPost accepts at most 15 digits';
  return e;
}
/** What customs needs besides the goods already entered: the kind of sending, where it was made and, when known, the HS code. */
function customsForm(raw, errors) {
  const c = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = { content_type: String(c.content_type || ''), origin: String(c.origin || '').trim().toUpperCase(), hs_code: String(c.hs_code || '').replace(/[ .]/g, '') };
  if (!malta.CONTENT_TYPES.includes(out.content_type)) errors['customs.content_type'] = 'Choose what kind of sending it is';
  if (!/^[A-Z]{2}$/.test(out.origin)) errors['customs.origin'] = 'Choose the country where the goods were made';
  if (out.hs_code && !malta.HS.test(out.hs_code)) errors['customs.hs_code'] = 'HS code: 6, 8 or 10 digits';
  return out;
}
/** The work order for one parcel of a booking. */
function workOrder(b, parcel) {
  const r = b.receiver;
  const goods = b.shipment.goods; const n = b.shipment.parcels.length; const i = b.shipment.parcels.indexOf(parcel);
  // The declared value is shared between the parcels to the cent, so together they declare exactly what the customer entered
  const cents = Math.round(goods.value * 100); const share = Math.max(1, Math.floor(cents / n) + (i < cents % n ? 1 : 0));
  const customs = b.customs ? { description: goods.description, qty: 1, value_eur: share / 100, ...b.customs } : {};
  return { ...customs, ...splitName(r.name), country: r.country, postcode: r.postal_code, town: r.city, address1: r.line1, address2: r.line2 || '',
    phone: r.phone.replace(/[^\d+]/g, ''), email: r.email && r.email.length <= 50 ? r.email : '', weight_g: grams(parcel), service: b.option.id.split(':')[1] };
}

/** Offers depend on the route: switched on or off by the id seen in a price check. */
const services = () => [];

module.exports = { id: 'maltapost', name: 'MaltaPost', configured: () => !missing().length, missing, services, worldwide: true, timeoutMs: TIMEOUT_MS, covers, quote, check, customsForm, workOrder, splitName };
