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
 *   DHL_LABELS=1                               allow Admin → Kinan Ship to book DHL (label + pickup) for a paid booking
 *
 * VERIFY with DHL: the account must be allowed to rate (and later book) shipments that start outside its own country
 * (import / third-country express account), and the DD service must be enabled on it.
 */
const { missingOf, postJson, daysUntil, int, collection } = require('./live');
const { toEurMinor } = require('./ddp');

const KEYS = ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT'];
const missing = missingOf(KEYS);
const base = () => (process.env.DHL_TEST === '1' ? 'https://express.api.dhl.com/mydhlapi/test' : 'https://express.api.dhl.com/mydhlapi');

const authHeader = () => ({ Authorization: 'Basic ' + Buffer.from(`${process.env.DHL_API_KEY.trim()}:${process.env.DHL_API_SECRET.trim()}`).toString('base64') });
/** MyDHL date format: 2026-12-16T10:00:00GMT+00:00 */
const dhlTime = (d) => d.toISOString().replace(/\.\d+Z$/, 'GMT+00:00');

/** Where a parcel starts or ends, as /rates takes it (street lines hold 45 characters). */
const ratePlace = (p) => ({ postalCode: p.postal_code || '', cityName: p.city, countryCode: p.country, provinceCode: p.region || undefined, addressLine1: p.line1 ? p.line1.slice(0, 45) : undefined });

async function quote(shipment, { signal } = {}) {
  const customs = shipment.from.country !== shipment.to.country;
  const when = collection();
  const body = {
    customerDetails: {
      shipperDetails: ratePlace(shipment.from),
      receiverDetails: ratePlace(shipment.to)
    },
    accounts: [{ typeCode: 'shipper', number: process.env.DHL_ACCOUNT.trim() }],
    plannedShippingDateAndTime: dhlTime(when),
    unitOfMeasurement: 'metric', isCustomsDeclarable: customs,
    monetaryAmount: customs ? [{ typeCode: 'declaredValue', value: shipment.goods.value, currency: 'EUR' }] : undefined,
    valueAddedServices: customs ? [{ serviceCode: 'DD' }] : undefined, // Duties & Taxes Paid (VERIFY on the account)
    estimatedDeliveryDate: { isRequested: true, typeCode: 'QDDC' },
    packages: shipment.parcels.map((p) => ({ weight: p.weight_kg, dimensions: { length: p.length_cm, width: p.width_cm, height: p.height_cm } }))
  };
  const j = await postJson('DHL', `${base()}/rates`, { signal, headers: authHeader(), body });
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

// ---- booking (Admin → Kinan Ship, only with DHL_LABELS=1) ----
const labelsOn = () => !missing().length && process.env.DHL_LABELS === '1';
const party = (p, company) => ({
  postalAddress: { postalCode: p.postal_code || '', cityName: p.city, countryCode: p.country, provinceCode: p.region || undefined, addressLine1: p.line1, addressLine2: p.line2 || undefined },
  contactInformation: { fullName: p.name, companyName: p.company || company || p.name, phone: p.phone, email: p.email || undefined }
});

/** The MyDHL shipment request for a paid Kinan Ship booking: DDP, collection from the sender's door, label + invoice. */
function shipmentBody(b, when = collection()) {
  const s = b.shipment; const customs = s.from.country !== s.to.country; const g = s.goods || {};
  const productCode = String(b.option.id).split(':')[1];
  const kg = s.parcels.reduce((a, p) => a + p.weight_kg, 0);
  return {
    plannedShippingDateAndTime: dhlTime(when), productCode,
    // DHL collects the parcel from the sender (the booking is door to door). VERIFY closeTime/location with the first test booking.
    pickup: { isRequested: true, closeTime: '18:00', location: 'reception' },
    accounts: [{ typeCode: 'shipper', number: process.env.DHL_ACCOUNT.trim() }],
    valueAddedServices: customs ? [{ serviceCode: 'DD' }] : undefined, // Duties & Taxes Paid: billed to Kinan's account
    customerDetails: { shipperDetails: party(b.sender), receiverDetails: party(b.receiver) },
    customerReferences: [{ value: b.ref, typeCode: 'CU' }],
    content: {
      packages: s.parcels.map((p) => ({ weight: p.weight_kg, dimensions: { length: p.length_cm, width: p.width_cm, height: p.height_cm }, customerReferences: [{ value: b.ref, typeCode: 'CU' }] })),
      isCustomsDeclarable: customs, unitOfMeasurement: 'metric', incoterm: 'DDP',
      description: String(g.description || 'Goods').slice(0, 70),
      declaredValue: customs ? g.value : undefined, declaredValueCurrency: customs ? 'EUR' : undefined,
      exportDeclaration: customs ? {
        lineItems: [{ number: 1, description: String(g.description || 'Goods').slice(0, 70), price: g.value, quantity: { value: 1, unitOfMeasurement: 'PCS' },
          // The first 6 digits of an HS code are the same worldwide; the longer ones belong to the sender's country. VERIFY with the first test booking.
          commodityCodes: g.hs_code ? [{ typeCode: 'outbound', value: g.hs_code }, { typeCode: 'inbound', value: g.hs_code.slice(0, 6) }] : undefined,
          exportReasonType: 'permanent', manufacturerCountry: s.from.country, weight: { netValue: +kg.toFixed(3), grossValue: +kg.toFixed(3) } }],
        invoice: { number: b.ref, date: when.toISOString().slice(0, 10) }
      } : undefined
    },
    outputImageProperties: {
      imageOptions: [{ typeCode: 'label', isRequested: true }, ...(customs ? [{ typeCode: 'invoice', isRequested: true, invoiceType: 'commercial' }] : [])]
    }
  };
}

/** Book DHL: returns { numbers, labels: [base64 PDF], invoice, pickup, charge_minor }. Throws on refusal. */
async function createShipment(b, { signal = AbortSignal.timeout(60000) } = {}) {
  const j = await postJson('DHL', `${base()}/shipments`, { signal, headers: authHeader(), body: shipmentBody(b) });
  const main = j.shipmentTrackingNumber ? String(j.shipmentTrackingNumber) : null;
  if (!main) throw new Error('DHL: booked without a tracking number');
  const docs = j.documents || [];
  const charge = (j.shipmentCharges || []).find((t) => t.currencyType === 'BILLC') || (j.shipmentCharges || [])[0] || {};
  return {
    numbers: [main],
    labels: docs.filter((d) => d.typeCode === 'label' && d.content).map((d) => d.content),
    invoice: (docs.find((d) => d.typeCode === 'invoice' && d.content) || {}).content || null,
    pickup: j.dispatchConfirmationNumbers ? [].concat(j.dispatchConfirmationNumbers).join(', ') : null,
    charge_minor: charge.price ? toEurMinor(charge.price, charge.priceCurrency) : null
  };
}

const services = () => [];

module.exports = { id: 'dhl', name: 'DHL Express', configured: () => !missing().length, missing, services, quote, labelsOn, shipmentBody, createShipment };
