// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Charm prices: .99 / .89 endings in the customer's currency, never under break-even, charged to the cent as shown. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-charm-'));
delete process.env.DATABASE_URL;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.CHARM_PRICES;
const db = require('../src/db');
const { charm, shopPrice } = require('../src/services/money/charm');

test('rounds down to .99 / .89 and slips under round numbers', () => {
  const cases = [[20.99, 19.99], [20.4, 19.99], [20, 19.99], [20.95, 19.99], [19.99, 19.99], [21.5, 19.99], [23.4, 22.99], [72, 71.99], [5.95, 5.89],
    [10.95, 9.99], [100.5, 99.99], [149.5, 148.99], [52, 51.99], [7, 6.99], [1.5, 1.89], [0.45, 0.45]];
  for (const [p, want] of cases) assert.equal(charm(p), want, `${p} → ${want}`);
  for (const [p] of cases.filter(([p]) => p >= 1)) assert.match(charm(p).toFixed(2), /\.(99|89)$/);
});

test('never under break-even: the next .89 / .99 above it instead, and loss prices are left to the checkout guard', () => {
  assert.equal(charm(20.99, 20.5), 20.99, 'cannot drop to 19.99 below cost');
  assert.equal(charm(20.4, 20.1), 20.89, 'the nearest ending above the break-even');
  assert.equal(charm(9.4, 9.2), 9.89);
  assert.equal(charm(10.95, 10.2), 10.89, 'the round-number drop is skipped when it would lose');
  assert.equal(charm(12, 15), 12, 'already under cost: untouched');
  for (let p = 1; p < 300; p += 0.37) for (const f of [0, p * 0.5, p * 0.9, p]) assert.ok(charm(p, f) + 1e-9 >= f, `${p} floor ${f}`);
});

test('the shop shows and charges the same .99 price in euros, to the cent', async () => {
  db.settings.insert({ id: 'set_fx', base: 'USD', rates: { CNY: 7.2, EUR: 0.92, GBP: 0.79 }, updated_at: Date.now(), source: 'test' });
  const fx = require('../src/services/money/fx'); const rate = fx.chargeRate('EUR');
  // a seller's own supplier product: its stored price is the shop price (Kinan's own products are priced per country,
  // all-inclusive — see landed.test.js)
  const seller = db.sellers.insert({ shop_name: 'Charm shop', status: 'active' });
  const listing = db.listings.insert({ seller_id: seller.id, status: 'active', title: 'Charm fixture', source: 'aliexpress', fulfillment: 'direct',
    ae_from: 'CN', last_synced_at: Date.now(), currency: 'usd', skus: [{ mp_sku_id: 'charm-sku', price: 25, cost_sale: 5, stock: 20, props: 'Standard' }] });
  const catalog = require('../src/services/catalog/catalog');
  const view = catalog.buyerListing(listing.id, 'MT');
  const shown = Math.round(view.skus[0].price * rate * 100) / 100; // what the shop displays (public/shop.html money())
  assert.equal(shown, 22.99, '25 USD ≈ 23.23 EUR → 22.99');
  const items = [{ listing_id: listing.id, mp_sku_id: view.skus[0].mp_sku_id, qty: 2 }];
  const orders = require('../src/services/orders/orders');
  const order = await orders.checkout({ id: 'charm-buyer' }, { items, currency: 'EUR',
    shipping_address: { name: 'Test Buyer', phone: '+35621234567', line1: 'Republic St 1', city: 'Valletta', country_code: 'MT', postal_code: 'VLT 1110' } });
  assert.equal(order.lines[0].local_price, 22.99);
  const rest = order.shipping_fee + (order.packaging_fee || 0) - (order.discount || 0);
  assert.equal(order.charge.total, Math.round((22.99 * 2 + rest * rate) * 100) / 100, 'the card is charged the shown prices');
  const bv = orders.buyerView(order);
  assert.equal(bv.lines[0].price, 22.99); assert.equal(bv.subtotal, 45.98);
  // the sale price still clears break-even
  assert.ok(order.lines[0].price >= require('../src/services/money/landed').breakEven(listing, listing.skus[0], 'MT'));
  // the same product to the US (sale currency): .99 in dollars
  assert.equal(shopPrice(listing, listing.skus[0], 'US', 25).price, 24.99);
  process.env.CHARM_PRICES = '0';
  assert.equal(catalog.buyerListing(listing.id, 'US').skus[0].price, 25, 'off switch');
  delete process.env.CHARM_PRICES;
});
