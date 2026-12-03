'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

test('warehouse returns UPS negotiated quotes via sandbox OAuth', async (t) => {
  const values = {
    UPS_CLIENT_ID: 'test-client', UPS_CLIENT_SECRET: 'test-secret', UPS_ACCOUNT: 'TEST01',
    UPS_TEST: '1', WAREHOUSE_CITY: 'Guangzhou', WAREHOUSE_ZIP: '510000'
  };
  for (const [key, value] of Object.entries(values)) {
    const original = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
  }

  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'wwwcie.ups.com');
    if (url.endsWith('/oauth/token')) {
      assert.equal(options.body, 'grant_type=client_credentials');
      return Response.json({ access_token: 'test-token' });
    }
    assert.ok(url.endsWith('/rating/v2409/Shop'));
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    const { Shipment } = JSON.parse(options.body).RateRequest;
    assert.equal(Shipment.Shipper.ShipperNumber, 'TEST01');
    assert.equal(Shipment.ShipTo.Address.CountryCode, 'MT');
    assert.equal(Shipment.Package[0].PackageWeight.Weight, '1.2');
    return Response.json({ RateResponse: { RatedShipment: [{
      Service: { Code: '07' },
      TotalCharges: { MonetaryValue: '30.00', CurrencyCode: 'CNY' },
      NegotiatedRateCharges: { TotalCharge: { MonetaryValue: '25.50', CurrencyCode: 'CNY' } }
    }] } });
  });

  const couriers = require('../src/services/couriers');
  assert.equal(couriers.status().ups, true);
  const order = { shipping_address: { country_code: 'MT', city: 'Naxxar', postal_code: 'NXR 1000' } };
  const dims = { weight_g: 1200 };
  const result = await couriers.rates(order, dims);
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.rates.map(({ carrier, price, currency, can_book }) =>
    ({ carrier, price, currency, can_book })), [
    { carrier: 'ups', price: 25.5, currency: 'CNY', can_book: false }
  ]);
  assert.equal(fetch.mock.callCount(), 2);
  await assert.rejects(() => couriers.label(order, { carrier: 'ups' }, dims), /not connected/);
});
