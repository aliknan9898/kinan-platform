// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const { config } = require('../config');
const env = process.env;
const enabled = () => Boolean(env.UPS_CLIENT_ID && env.UPS_CLIENT_SECRET && env.UPS_ACCOUNT);
const base = () => env.UPS_TEST === '0' ? 'https://onlinetools.ups.com' : 'https://wwwcie.ups.com';

async function request(path, headers, body) {
  const response = await fetch(base() + path, {
    method: 'POST', headers, body, signal: AbortSignal.timeout(8000), redirect: 'error'
  });
  if (!response.ok) throw new Error(`UPS request failed (HTTP ${response.status})`);
  return response.json();
}

async function rates(order, parcel) {
  const address = order.shipping_address;
  const { warehouse } = config;
  const origin = { CountryCode: 'CN', City: warehouse.city, PostalCode: warehouse.zip };
  if (!origin.City || !origin.PostalCode) throw new Error('Configure the warehouse city and postal code for UPS');
  const credentials = Buffer.from(`${env.UPS_CLIENT_ID}:${env.UPS_CLIENT_SECRET}`).toString('base64');
  const token = await request('/security/v1/oauth/token', {
    Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded'
  }, 'grant_type=client_credentials');
  if (typeof token.access_token !== 'string' || !token.access_token) throw new Error('UPS OAuth did not return a token');
  const response = await request('/api/rating/v2409/Shop', {
    Authorization: `Bearer ${token.access_token}`, 'Content-Type': 'application/json'
  }, JSON.stringify({
    RateRequest: {
      Shipment: {
        Shipper: { ShipperNumber: env.UPS_ACCOUNT, Address: origin },
        ShipFrom: { Address: origin },
        ShipTo: { Address: { CountryCode: address.country_code, City: address.city,
          PostalCode: address.postal_code, StateProvinceCode: address.state_code || address.state } },
        ShipmentRatingOptions: { NegotiatedRatesIndicator: '' },
        Package: [{
          PackagingType: { Code: '02' },
          Dimensions: { UnitOfMeasurement: { Code: 'CM' }, Length: String(parcel.l),
            Width: String(parcel.w), Height: String(parcel.h) },
          PackageWeight: { UnitOfMeasurement: { Code: 'KGS' }, Weight: String(parcel.kg) }
        }]
      }
    }
  }));
  const shipments = response.RateResponse?.RatedShipment;
  if (!Array.isArray(shipments)) throw new Error('UPS returned an invalid rate response');
  return shipments.map((shipment) => {
    const charge = shipment.NegotiatedRateCharges?.TotalCharge || shipment.TotalCharges;
    return {
      carrier: 'ups', carrier_label: 'UPS', service: shipment.Service?.Description || '',
      code: shipment.Service?.Code, price: Number(charge?.MonetaryValue),
      currency: charge?.CurrencyCode, eta: null, can_book: false
    };
  }).filter((rate) => rate.code && Number.isFinite(rate.price) && rate.price > 0 && /^[A-Z]{3}$/.test(rate.currency));
}

module.exports = { enabled, rates };
