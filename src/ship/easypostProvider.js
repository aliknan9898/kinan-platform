// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← EasyPost: one API key, offers from every carrier enabled in the EasyPost account (USPS, UPS, FedEx,
 * DHL Express, DHL eCommerce, DPD, Canada Post, Purolator, Australia Post, Parcelforce … 100+ carriers).
 *
 *   EASYPOST_API_KEY   required (a test key EZTK… gives sandbox prices). Quotes only: nothing is bought here.
 *
 * POST /v2/orders with every parcel as one shipment and options.incoterm = DDP; the order's rates are per carrier service
 * for the whole shipment. VERIFY with the owner's account: (1) whether rating accepts city + postcode without a street
 * for every carrier (some ask for a full address), (2) that `incoterm: DDP` is honoured for the DDP carriers below.
 */
const { missingOf, postJson, int } = require('./live');
const { toEurMinor } = require('./ddp');

const KEYS = ['EASYPOST_API_KEY'];
const missing = missingOf(KEYS);
// Carriers that bill duties and taxes to the sender (DDP) and collect from the door. VERIFY against the account.
const DDP = new Set(['DHLExpress', 'FedEx', 'FedExDefault', 'UPS', 'UPSDAP', 'Purolator']);
const PICKUP = new Set(['DHLExpress', 'FedEx', 'FedExDefault', 'UPS', 'UPSDAP', 'USPS', 'CanadaPost', 'Purolator', 'AustraliaPost', 'Parcelforce', 'DPD', 'DPDUK', 'DhlEcs']);
const NAMES = { DHLExpress: 'DHL Express', FedExDefault: 'FedEx', UPSDAP: 'UPS', DhlEcs: 'DHL eCommerce', CanadaPost: 'Canada Post', AustraliaPost: 'Australia Post', DPDUK: 'DPD' };
const base = () => (process.env.EASYPOST_API_URL || 'https://api.easypost.com/v2').replace(/\/$/, '');

const place = (p) => ({ city: p.city, zip: p.postal_code || undefined, country: p.country });
const codeOf = (r) => `${r.carrier}-${r.service}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
const auth = () => ({ Authorization: 'Basic ' + Buffer.from(`${process.env.EASYPOST_API_KEY.trim()}:`).toString('base64') });
const parcelOf = (p) => ({ length: +(p.length_cm / 2.54).toFixed(2), width: +(p.width_cm / 2.54).toFixed(2), height: +(p.height_cm / 2.54).toFixed(2), weight: +(p.weight_kg * 35.274).toFixed(2) });
function customsOf(shipment, signer) {
  if (shipment.from.country === shipment.to.country) return undefined;
  return {
    contents_type: 'merchandise', customs_certify: true, customs_signer: signer || 'Kinan', non_delivery_option: 'return', restriction_type: 'none', eel_pfc: 'NOEEI 30.37(a)',
    customs_items: [{ description: shipment.goods.description.slice(0, 45) || 'Goods', quantity: shipment.goods.items, value: shipment.goods.value, currency: 'EUR',
      weight: +(shipment.parcels.reduce((a, p) => a + p.weight_kg, 0) * 35.274).toFixed(2), origin_country: shipment.from.country }]
  };
}

async function quote(shipment, { signal } = {}) {
  const order = {
    from_address: place(shipment.from), to_address: place(shipment.to),
    shipments: shipment.parcels.map((p) => ({ parcel: parcelOf(p) })), options: { incoterm: 'DDP' }, customs_info: customsOf(shipment)
  };
  const j = await postJson('EasyPost', `${base()}/orders`, { signal, headers: auth(), body: { order } });
  return (j.rates || []).map((r) => {
    const days = int(r.delivery_days) ?? int(r.est_delivery_days);
    return {
      code: codeOf(r), carrier: NAMES[r.carrier] || r.carrier, service: String(r.service || ''),
      cost_minor: toEurMinor(r.rate, r.currency), currency: 'EUR', days_min: days, days_max: days,
      pickup: PICKUP.has(r.carrier), ddp: DDP.has(r.carrier), tracked: true
    };
  }).filter((x) => x.days_min !== null && x.cost_minor > 0);
}

// ---- booking (Admin → Kinan Ship, only with EASYPOST_LABELS=1) ----
const fullAddress = (p) => ({ name: p.name, company: p.company || undefined, street1: p.line1, street2: p.line2 || undefined, city: p.city, zip: p.postal_code || undefined, country: p.country, phone: p.phone, email: p.email || undefined });

/** The same order as the quote, with the full addresses: returns EasyPost's order (id, rates). */
async function createOrder(booking) {
  const s = booking.shipment;
  const order = {
    reference: booking.ref, from_address: fullAddress(booking.sender), to_address: fullAddress(booking.receiver),
    shipments: s.parcels.map((p) => ({ parcel: parcelOf(p) })), options: { incoterm: 'DDP' }, customs_info: customsOf(s, booking.sender.name)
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

module.exports = { id: 'easypost', name: 'EasyPost (multi-carrier)', configured: () => !missing().length, missing, services, quote, createOrder, buyOrder, codeOf, DDP, PICKUP };
