// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← Aramex (Shipping API v2, RateCalculator): door to door (Aramex collects), strongest in the Gulf, the Middle
 * East and North Africa.
 *
 *   ARAMEX_USERNAME, ARAMEX_PASSWORD, ARAMEX_ACCOUNT, ARAMEX_PIN (+ ARAMEX_ENTITY, ARAMEX_COUNTRY)   as in couriers.js
 *   ARAMEX_API_URL        another address of the same API, for the test environment Aramex gives with test credentials.
 *   ARAMEX_TRANSIT_DAYS   "min-max" working days shown for international express (default 2-5), domestic is 1-2:
 *                         the rate calculator does not return a transit time.
 *   ARAMEX_DDP=1          the Aramex account bills duties and taxes to the shipper.
 *   ARAMEX_DDP_ROUTES     the routes Aramex confirmed for that arrangement, as "AE-SA,AE-KW". The rate calculator says
 *                         nothing about duties, so an offer is DDP only with BOTH settings; otherwise its terms are
 *                         unconfirmed. The calculator does not confirm a collection either.
 */
const { missingOf, postJson } = require('./live');
const { toEurMinor } = require('./ddp');
const terms = require('./terms');

const KEYS = ['ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN'];
const missing = missingOf(KEYS);
const base = () => process.env.ARAMEX_API_URL || 'https://ws.aramex.net/ShippingAPI.V2';
function transit(domestic) {
  if (domestic) return [1, 2];
  const m = String(process.env.ARAMEX_TRANSIT_DAYS || '2-5').match(/^(\d{1,2})-(\d{1,2})$/);
  return m && Number(m[1]) <= Number(m[2]) ? [Number(m[1]), Number(m[2])] : [2, 5];
}

function termsOf(from, to) {
  const route = `${from}-${to}`;
  const routes = String(process.env.ARAMEX_DDP_ROUTES || '').toUpperCase().split(/[\s,]+/);
  if (process.env.ARAMEX_DDP !== '1' || !routes.includes(route)) return terms.NONE;
  return { ...terms.stated('DDP', 'Aramex account', 'ARAMEX_DDP + ARAMEX_DDP_ROUTES'), basis: 'account_config' };
}

/** Why Aramex refused, in its own words (code and message only). Its manual asks for the entity and country with every account. */
function refusal(j) {
  const why = (Array.isArray(j.Notifications) ? j.Notifications : []).slice(0, 3).map((n) => [n?.Code, n?.Message].filter(Boolean).join(' ')).filter(Boolean).join('; ').replace(/\s+/g, ' ').slice(0, 200);
  const unset = ['ARAMEX_ENTITY', 'ARAMEX_COUNTRY'].filter((k) => !String(process.env[k] || '').trim());
  return `Aramex: rate refused${why ? ` — ${why}` : ''}${unset.length ? ` (not set: ${unset.join(', ')})` : ''}`;
}

async function quote(shipment, { signal } = {}) {
  const e = process.env;
  const domestic = shipment.from.country === shipment.to.country;
  const kg = Math.max(0.5, shipment.chargeable_kg);
  const body = {
    ClientInfo: { UserName: e.ARAMEX_USERNAME, Password: e.ARAMEX_PASSWORD, Version: 'v1.0', AccountNumber: e.ARAMEX_ACCOUNT, AccountPin: e.ARAMEX_PIN, AccountEntity: e.ARAMEX_ENTITY || '', AccountCountryCode: e.ARAMEX_COUNTRY || '', Source: 24 },
    OriginAddress: { City: shipment.from.city, CountryCode: shipment.from.country, PostCode: shipment.from.postal_code || '' },
    DestinationAddress: { City: shipment.to.city, CountryCode: shipment.to.country, PostCode: shipment.to.postal_code || '' },
    ShipmentDetails: {
      ActualWeight: { Unit: 'KG', Value: kg }, ChargeableWeight: { Unit: 'KG', Value: kg }, NumberOfPieces: shipment.parcels.length,
      ProductGroup: domestic ? 'DOM' : 'EXP', ProductType: domestic ? 'ONP' : 'PPX', PaymentType: 'P'
    },
    PreferredCurrencyCode: 'EUR'
  };
  const j = await postJson('Aramex', `${base()}/RateCalculator/Service_1_0.svc/json/CalculateRate`, { signal, body });
  if (j.HasErrors) throw new Error(refusal(j));
  const t = j.TotalAmount || {};
  const [min, max] = transit(domestic);
  const cost = toEurMinor(t.Value, t.CurrencyCode);
  const shipTerms = termsOf(shipment.from.country, shipment.to.country);
  return cost > 0 ? [{
    code: domestic ? 'ONP' : 'PPX', carrier: 'Aramex', service: domestic ? 'Domestic express' : 'Priority Parcel Express',
    cost_minor: cost, currency: 'EUR', days_min: min, days_max: max, pickup: true, pickup_confirmed: false, terms: shipTerms, ddp: shipTerms.incoterm === 'DDP', tracked: true
  }] : [];
}

const services = () => [{ code: 'PPX', carrier: 'Aramex', service: 'Priority Parcel Express' }, { code: 'ONP', carrier: 'Aramex', service: 'Domestic express' }];

module.exports = { id: 'aramex', name: 'Aramex', configured: () => !missing().length, missing, services, quote, termsOf };
