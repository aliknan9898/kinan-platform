// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← EasyPost: one API key, offers from every carrier enabled in the EasyPost account (USPS, UPS, FedEx,
 * DHL Express, DHL eCommerce, DPD, Canada Post, Purolator, Australia Post, Parcelforce … 100+ carriers).
 *
 *   EASYPOST_API_KEY   required (a test key EZTK… gives sandbox prices). Quotes only: nothing is bought here.
 *
 * POST /v2/orders with every parcel as one shipment, each with its own options.incoterm = DDP and customs; the order's rates are per carrier service
 * for the whole shipment. The Incoterm we ask for is not proof: an offer's terms are the Incoterm on the individual rate.
 * EasyPost's documented Rate object has no such field (checked 26 December 2026), so across a customs border these offers
 * stay "unconfirmed" and cannot be booked until EasyPost returns one. Collection is not confirmed by a rate either.
 * VERIFY with the owner's account: whether rating accepts city + postcode without a street for every carrier.
 */
const { missingOf, postJson, getJson, int, daysUntil } = require('./live');
const { offerEurMinor } = require('./ddp');
const terms = require('./terms');

const KEYS = ['EASYPOST_API_KEY'];
const missing = missingOf(KEYS);
// Carriers that CAN bill duties and taxes to the sender. Not evidence for an offer (see termsOf); used by the shop's warehouse labels.
const DDP = new Set(['DHLExpress', 'FedEx', 'FedExDefault', 'UPS', 'UPSDAP', 'Purolator']);
const PICKUP = new Set(['DHLExpress', 'FedEx', 'FedExDefault', 'UPS', 'UPSDAP', 'USPS', 'CanadaPost', 'Purolator', 'AustraliaPost', 'Parcelforce', 'DPD', 'DPDUK', 'DhlEcs']);
const NAMES = { DHLExpress: 'DHL Express', FedExDefault: 'FedEx', UPSDAP: 'UPS', DhlEcs: 'DHL eCommerce', CanadaPost: 'Canada Post', AustraliaPost: 'Australia Post', DPDUK: 'DPD' };
const base = () => (process.env.EASYPOST_API_URL || 'https://api.easypost.com/v2').replace(/\/$/, '');

const place = (p) => ({ city: p.city, zip: p.postal_code || undefined, country: p.country });
const codeOf = (r) => `${r.carrier}-${r.service}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
const auth = () => ({ Authorization: 'Basic ' + Buffer.from(`${process.env.EASYPOST_API_KEY.trim()}:`).toString('base64') });
const parcelOf = (p) => ({ length: +(p.length_cm / 2.54).toFixed(2), width: +(p.width_cm / 2.54).toFixed(2), height: +(p.height_cm / 2.54).toFixed(2), weight: +(p.weight_kg * 35.274).toFixed(2) });
const ounces = (kg) => +(kg * 35.274).toFixed(2);

/** Cut a whole number into parts that follow the weights, add up to it exactly and are never below 1. */
function split(total, weights) {
  const sum = weights.reduce((a, w) => a + w, 0); const spare = Math.max(0, total - weights.length);
  let seen = 0; let given = 0;
  return weights.map((w) => { seen += w; const upTo = Math.round((spare * seen) / sum); const part = 1 + upTo - given; given = upTo; return part; });
}

/** One customs declaration per parcel. The declared value is shared by weight, so the parcels together declare it once. */
function customsOf(shipment, signer) {
  if (shipment.from.country === shipment.to.country) return shipment.parcels.map(() => undefined);
  const weights = shipment.parcels.map((p) => p.weight_kg);
  const cents = split(Math.round(shipment.goods.value * 100), weights); const items = split(shipment.goods.items, weights);
  return shipment.parcels.map((p, i) => ({
    contents_type: 'merchandise', customs_certify: true, customs_signer: signer || 'Kinan', non_delivery_option: 'return', restriction_type: 'none', eel_pfc: 'NOEEI 30.37(a)',
    customs_items: [{ description: shipment.goods.description.slice(0, 45) || 'Goods', quantity: items[i], value: cents[i] / 100, currency: 'EUR', weight: ounces(p.weight_kg), origin_country: shipment.from.country }]
  }));
}

/** Parcel, options and customs go on every shipment of the order: EasyPost has deprecated customs on the order itself. */
function shipmentsOf(shipment, incoterm, signer) {
  const customs = customsOf(shipment, signer);
  return shipment.parcels.map((p, i) => ({ parcel: parcelOf(p), options: { incoterm }, customs_info: customs[i] }));
}

/** The terms EasyPost returned for this one rate. */
const termsOf = (r) => terms.stated(r.incoterm ?? r.incoterms, 'EasyPost', 'rate.incoterm');

// When EasyPost gives no delivery time for a rate (common for international express), a carrier's usual door-to-door
// range is shown instead, so the offer is not lost. Conservative on purpose; replaced by the carrier's own figure when given.
const TYPICAL_DAYS = { DHLExpress: [2, 5], FedEx: [2, 6], FedExDefault: [2, 6], UPS: [2, 6], UPSDAP: [2, 6], Purolator: [2, 6] };
function daysOf(r) {
  const d = int(r.delivery_days) ?? int(r.est_delivery_days) ?? (r.delivery_date ? daysUntil(r.delivery_date) : null);
  if (d !== null && d > 0) return [d, d, false];
  const t = TYPICAL_DAYS[r.carrier];
  return t ? [t[0], t[1], true] : [null, null, false];
}

/** EasyPost's per-carrier notes on an order (why a carrier gave no rate): "DHLExpress: Invalid postal code". */
const notesOf = (j) => (j.messages || []).map((m) => `${m.carrier || 'EasyPost'}: ${String(m.message || m.type || '').replace(/\s+/g, ' ').slice(0, 140)}`).slice(0, 10);

async function rawQuote(shipment, { signal } = {}) {
  const order = {
    from_address: place(shipment.from), to_address: place(shipment.to),
    shipments: shipmentsOf(shipment, 'DDP')
  };
  return postJson('EasyPost', `${base()}/orders`, { signal, headers: auth(), body: { order } });
}

function offersOf(j) {
  return (j.rates || []).map((r) => {
    const [min, max, typical] = daysOf(r); const t = termsOf(r);
    return {
      code: codeOf(r), carrier: NAMES[r.carrier] || r.carrier, service: String(r.service || ''),
      cost_minor: offerEurMinor(r.rate, r.currency), currency: 'EUR', days_min: min, days_max: max, days_typical: typical,
      pickup: PICKUP.has(r.carrier), pickup_confirmed: false, terms: t, ddp: t.incoterm === 'DDP', tracked: true
    };
  }).filter((x) => x.days_min !== null && x.cost_minor > 0);
}

async function quote(shipment, opts = {}) {
  const j = await rawQuote(shipment, opts);
  const notes = notesOf(j);
  if (notes.length) console.warn(`[ship] EasyPost notes: ${notes.join(' | ')}`);
  return offersOf(j);
}

/** The carrier accounts in the EasyPost account (type and readable name only). */
async function carrierAccounts({ signal } = {}) {
  const j = await getJson('EasyPost', `${base()}/carrier_accounts`, { signal, headers: auth() });
  return (Array.isArray(j) ? j : j.carrier_accounts || []).map((a) => ({ type: a.type, readable: a.readable || a.type, ddp_possible: DDP.has(String(a.type || '').replace(/Account$/, '')) }));
}

/** Key mode from its prefix only (EZTK… test, EZAK… production); the key itself is never shown. */
const keyMode = () => { const k = String(process.env.EASYPOST_API_KEY || '').trim(); return /^EZTK/.test(k) ? 'test' : /^EZAK/.test(k) ? 'production' : k ? 'unknown' : 'none'; };

// ---- booking (Admin → Kinan Ship, only with EASYPOST_LABELS=1) ----
const fullAddress = (p) => ({ name: p.name, company: p.company || undefined, street1: p.line1, street2: p.line2 || undefined, city: p.city, zip: p.postal_code || undefined, country: p.country, phone: p.phone, email: p.email || undefined });

/** The same order as the quote, with the full addresses and the terms the customer confirmed: EasyPost's order (id, rates). */
async function createOrder(booking) {
  const s = booking.shipment;
  const order = {
    reference: booking.ref, from_address: fullAddress(booking.sender), to_address: fullAddress(booking.receiver),
    shipments: shipmentsOf(s, terms.of(booking.option).incoterm, booking.sender.name)
  };
  return postJson('EasyPost', `${base()}/orders`, { signal: AbortSignal.timeout(30000), headers: auth(), body: { order } });
}

/** Buy every label of the order for one carrier service. Returns { numbers, labels }. */
async function buyOrder(orderId, rate) {
  if (!/^order_[A-Za-z0-9]{6,64}$/.test(String(orderId))) throw new Error('EasyPost: bad order id');
  const j = await postJson('EasyPost', `${base()}/orders/${orderId}/buy`, { signal: AbortSignal.timeout(60000), headers: auth(), body: { carrier: rate.carrier, service: rate.service } });
  const shipments = j.shipments || [];
  const numbers = shipments.map((x) => x.tracking_code).filter(Boolean);
  if (!numbers.length) throw new Error('EasyPost: bought without a tracking number');
  return { numbers, labels: shipments.map((x) => x.postage_label?.label_url).filter((u) => /^https:\/\//.test(u || '')) };
}

/** Offers depend on the carriers enabled in the account: listed for the on/off switches as they appear in quotes. */
const services = () => [];

module.exports = { id: 'easypost', name: 'EasyPost (multi-carrier)', configured: () => !missing().length, missing, services, quote, rawQuote, offersOf, notesOf, carrierAccounts, keyMode, createOrder, buyOrder, codeOf, termsOf, DDP, PICKUP, TYPICAL_DAYS };
