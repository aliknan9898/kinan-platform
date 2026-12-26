// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Invented carriers and prices for the Kinan Ship preview (KINAN_SHIP_MODE=demo). No network calls.
 * The names are deliberately generic: a made-up price must never be shown next to a real carrier's name.
 * Costs are whole EUR cents. The result is deterministic, so tests and screenshots are repeatable.
 */
const { stated, NONE } = require('./terms');

const SERVICES = [
  // code, carrier, service, base, per kg, days [min, max], pickup from the door, heaviest parcel (kg), duties billed to the sender (DDP)
  { code: 'express', carrier: 'Demo carrier A', service: 'Express air', base: 2400, perKg: 620, days: [1, 2], pickup: true, maxParcelKg: 70, ddp: true },
  { code: 'saver', carrier: 'Demo carrier B', service: 'Economy air', base: 1700, perKg: 460, days: [2, 4], pickup: true, maxParcelKg: 70, ddp: true },
  { code: 'ground', carrier: 'Demo carrier C', service: 'Road and sea', base: 1100, perKg: 240, days: [5, 8], pickup: true, maxParcelKg: 40, ddp: true },
  { code: 'post', carrier: 'Demo carrier D', service: 'Tracked post', base: 800, perKg: 310, days: [6, 12], pickup: false, maxParcelKg: 20, ddp: false }
];
const FAR = new Set(['CN', 'HK', 'US', 'CA', 'AU', 'NZ', 'MY', 'ID', 'PK']);

async function quote(shipment) {
  const domestic = shipment.from.country === shipment.to.country;
  const far = !domestic && (FAR.has(shipment.from.country) || FAR.has(shipment.to.country));
  const zonePct = domestic ? 45 : far ? 170 : 100;
  const heaviest = Math.max(...shipment.parcels.map((p) => p.weight_kg));
  return SERVICES.filter((s) => heaviest <= s.maxParcelKg).map((s) => {
    const extra = far ? 2 : 0;
    const [min, max] = domestic ? [Math.ceil(s.days[0] / 3), Math.ceil(s.days[1] / 3) + 1] : [s.days[0] + extra, s.days[1] + extra];
    return {
      code: s.code, carrier: s.carrier, service: domestic ? `${s.service === 'Tracked post' ? 'Tracked post' : 'Domestic delivery'}` : s.service,
      cost_minor: Math.round(((s.base + s.perKg * shipment.chargeable_kg) * zonePct) / 100), currency: 'EUR',
      days_min: min, days_max: max, pickup: s.pickup, terms: s.ddp ? { ...stated('DDP', 'Example carrier', 'demo'), basis: 'demo' } : NONE, ddp: s.ddp, tracked: true
    };
  });
}

/** Every offer this provider can return, for the on/off list in Admin → Kinan Ship. */
const services = () => SERVICES.map(({ code, carrier, service }) => ({ code, carrier, service }));

module.exports = { id: 'demo', name: 'Demo carriers', demo: true, configured: () => true, missing: () => [], services, quote };
