// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← Eurosender (API 2025-03.1, POST /v1/quotes): one key, courier offers across Europe. Quotes only: nothing is
 * ordered here.
 *
 *   EUROSENDER_API_KEY   required. EUROSENDER_TEST=1 uses the sandbox.
 *   EUROSENDER_PAYMENT   'deferred' (the API's default) or 'credit': how the Kinan account pays.
 *
 * The quote has no incoterm, so offers are never marked DDP: they appear on routes without a customs border, or where the
 * tax is prepaid (see ddp.js). It returns a courier id but no courier name, so the offer is shown as "Eurosender".
 * The gross price is used, so the cost is never understated. VERIFY: the format of `edt`, and written permission to resell.
 */
const { missingOf, postJson } = require('./live');
const { toEurMinor } = require('./ddp');

const missing = missingOf(['EUROSENDER_API_KEY']);
const base = () => (process.env.EUROSENDER_API_URL || (process.env.EUROSENDER_TEST === '1' ? 'https://sandbox-api.eurosender.com' : 'https://api.eurosender.com')).replace(/\/$/, '');
// Parcel services only: freight, van and full-truck offers are not parcel delivery.
const NAMES = { selection: 'Standard', flexi: 'Flexi', regular_plus: 'Regular Plus', express: 'Express' };

const place = (p) => ({ country: p.country, zip: p.postal_code || null, city: p.city });

/** "2-4", "3 days", "24-48h" → [min, max] whole days; null when there is no usable number. */
function parseDays(edt) {
  const s = String(edt ?? '').toLowerCase();
  const nums = (s.match(/\d+(?:\.\d+)?/g) || []).slice(0, 2).map(Number);
  if (!nums.length) return null;
  const hours = /\d\s*(h|hrs?|hours?)\b/.test(s);
  const days = nums.map((n) => Math.max(1, Math.ceil(hours ? n / 24 : n)));
  const [min, max] = [Math.min(...days), Math.max(...days)];
  return max <= 60 ? [min, max] : null; // a date or another format is not a number of days
}

async function quote(shipment, { signal } = {}) {
  const each = Math.max(1, Math.ceil(shipment.goods.value / shipment.parcels.length));
  const body = {
    shipment: { pickupAddress: place(shipment.from), deliveryAddress: place(shipment.to), pickupType: 'new_pickup_request' },
    parcels: {
      packages: shipment.parcels.map((p, i) => ({
        parcelId: `P${i + 1}`, quantity: 1, length: Math.ceil(p.length_cm), width: Math.ceil(p.width_cm), height: Math.ceil(p.height_cm),
        weight: p.weight_kg, content: shipment.goods.description || 'Goods', value: each
      }))
    },
    paymentMethod: process.env.EUROSENDER_PAYMENT === 'credit' ? 'credit' : 'deferred', currencyCode: 'EUR'
  };
  const j = await postJson('Eurosender', `${base()}/v1/quotes`, { signal, headers: { 'x-api-key': process.env.EUROSENDER_API_KEY.trim() }, body });
  return (j.options?.serviceTypes || []).filter((s) => NAMES[s.name]).map((s) => {
    const days = parseDays(s.edt);
    const price = s.price?.original || {};
    return {
      code: [s.name, s.serviceSubtype, s.courierId].filter(Boolean).join('-').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60),
      carrier: 'Eurosender', service: NAMES[s.name], cost_minor: toEurMinor(price.gross, price.currencyCode || 'EUR'), currency: 'EUR',
      days_min: days && days[0], days_max: days && days[1], pickup: s.serviceSubtype === 'door_to_door', ddp: false, tracked: true
    };
  }).filter((x) => x.days_min !== null && x.cost_minor > 0);
}

/** Offers depend on the route: switched on or off by the id seen in a price check. */
const services = () => [];

module.exports = { id: 'eurosender', name: 'Eurosender (multi-carrier)', configured: () => !missing().length, missing, services, quote, parseDays };
