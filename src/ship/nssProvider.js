// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← NextSmartShip (NSS): parcels that leave from the NSS warehouse in China.
 *
 * NSS's API gives prices only for an order that already exists, so these come from the rate calculator in the NSS portal,
 * read by hand on CHECKED. They hold for one parcel of general cargo up to MAX_KG, real or volumetric. A country that was not
 * checked, or a heavier parcel, gets no offer rather than a guess. Check the table again before relying on it.
 *
 * These are reference prices (`reference_price`), not live rates: the "DDP" routes of the portal were read by hand, which does
 * not prove the terms of a shipment, so the terms stay unconfirmed and no duties are added.
 *
 * `priceCheckOnly`: shown in Admin → Kinan Ship → Price check, never offered for booking (quotes.js). A booking would need a
 * receiving order made by hand at NSS first, and that step is not built.
 */
const { toEurMinor } = require('./ddp');

const CHECKED = '2026-12-25';
const MAX_KG = 0.5;
/**
 * Cheapest NSS "DDP" route: [USD without VAT, shortest and longest business days, cm³ per kg, NSS pays the VAT].
 * Surcharges are included in full; VAT is left out.
 * GB is false: there NSS leaves the VAT to the seller, so it needs a UK VAT number (ddp.js).
 */
const RATES = {
  AE: [11.15, 8, 12, 6000, true], KW: [16.25, 8, 13, 6000, true], QA: [18.30, 8, 12, 6000, true], SA: [17.30, 7, 11, 6000, true],
  LB: [14.54, 6, 10, 6000, true], MA: [17.12, 7, 14, 6000, true],
  GB: [7.49, 7, 12, 8000, false], NO: [11.50, 8, 15, 8000, true], US: [13.56, 7, 14, 8000, true]
};

const missing = () => ['NSS_CLIENT_ID', 'NSS_CLIENT_SECRET'].filter((k) => !String(process.env[k] || '').trim());

async function quote({ from, to, parcels }) {
  const rate = from.country === 'CN' ? RATES[to.country] : null;
  if (!rate) return [];
  const [usd, min, max, factor] = rate;
  if (parcels.some((p) => Math.max(p.weight_kg, (p.length_cm * p.width_cm * p.height_cm) / factor) > MAX_KG)) return [];
  return [{ code: 'economic', carrier: 'NextSmartShip', service: 'Economic', cost_minor: toEurMinor(usd, 'USD') * parcels.length, currency: 'EUR',
    days_min: min, days_max: max, pickup: false, dropoff: true, reference_price: true, terms: require('./terms').NONE, ddp: false, tracked: true }];
}

const services = () => [];

module.exports = { id: 'nss', name: 'NextSmartShip (China)', configured: () => !missing().length, missing, services, priceCheckOnly: true, covers: (shipment) => shipment.from.country === 'CN', quote, RATES, CHECKED, MAX_KG };
