// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← DHL Express (MyDHL API, POST /rates): door to door from any country to any country, with duties and
 * taxes billed to the shipper's account (DHL "Duties & Taxes Paid", value-added service DD), so every DHL offer is DDP.
 *
 *   DHL_API_KEY, DHL_API_SECRET, DHL_ACCOUNT   the same settings as the warehouse labels (services/couriers.js)
 *   DHL_TEST=1                                 DHL's test environment
 *
 * VERIFY with DHL: the account must be allowed to rate (and later book) shipments that start outside its own country
 * (import / third-country express account), and the DD service must be enabled on it.
 */
const { missingOf, postJson, daysUntil, int, collection } = require('./live');
const { toEurMinor } = require('./ddp');

const KEYS = ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT'];
const missing = missingOf(KEYS);
const base = () => (process.env.DHL_TEST === '1' ? 'https://express.api.dhl.com/mydhlapi/test' : 'https://express.api.dhl.com/mydhlapi');

async function quote(shipment, { signal } = {}) {
  const customs = shipment.from.country !== shipment.to.country;
  const when = collection();
  const body = {
    customerDetails: {
      shipperDetails: { postalCode: shipment.from.postal_code || '', cityName: shipment.from.city, countryCode: shipment.from.country },
      receiverDetails: { postalCode: shipment.to.postal_code || '', cityName: shipment.to.city, countryCode: shipment.to.country }
    },
    accounts: [{ typeCode: 'shipper', number: process.env.DHL_ACCOUNT.trim() }],
    plannedShippingDateAndTime: when.toISOString().replace(/\.\d+Z$/, 'GMT+00:00'),
    unitOfMeasurement: 'metric', isCustomsDeclarable: customs,
    monetaryAmount: customs ? [{ typeCode: 'declaredValue', value: shipment.goods.value, currency: 'EUR' }] : undefined,
    valueAddedServices: customs ? [{ serviceCode: 'DD' }] : undefined, // Duties & Taxes Paid (VERIFY on the account)
    estimatedDeliveryDate: { isRequested: true, typeCode: 'QDDC' },
    packages: shipment.parcels.map((p) => ({ weight: p.weight_kg, dimensions: { length: p.length_cm, width: p.width_cm, height: p.height_cm } }))
  };
  const auth = 'Basic ' + Buffer.from(`${process.env.DHL_API_KEY.trim()}:${process.env.DHL_API_SECRET.trim()}`).toString('base64');
  const j = await postJson('DHL', `${base()}/rates`, { signal, headers: { Authorization: auth }, body });
  return (j.products || []).map((x) => {
    const price = (x.totalPrice || []).find((t) => t.currencyType === 'BILLC') || (x.totalPrice || [])[0] || {};
    const days = int(x.deliveryCapabilities?.totalTransitDays) ?? daysUntil(x.deliveryCapabilities?.estimatedDeliveryDateAndTime, when.getTime());
    return {
      code: String(x.productCode || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 10), carrier: 'DHL Express', service: String(x.productName || 'Express'),
      cost_minor: toEurMinor(price.price, price.priceCurrency), currency: 'EUR', days_min: days, days_max: days,
      pickup: true, ddp: true, tracked: true
    };
  }).filter((x) => x.code && x.days_min !== null && x.cost_minor > 0);
}

const services = () => [];

module.exports = { id: 'dhl', name: 'DHL Express', configured: () => !missing().length, missing, services, quote };
