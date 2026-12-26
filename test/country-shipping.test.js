// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Shipping price per country, and countries the China warehouse cannot send to. Temporary JSON database, demo payments. */
process.env.CHARM_PRICES = '0';
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cship-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', AI_AUTO_REVIEW: 'off', CAMPAIGNS_JSON: '[]', XMAS_AUTO: '0' });
for (const k of ['STRIPE_SECRET_KEY', 'CJ_API_KEY', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'DATABASE_URL', 'NSS_CLIENT_ID', 'SFC_RATES_ENABLED', 'PAYMENTS_PAUSED']) delete process.env[k];

const auth = require('../src/auth');
const db = require('../src/db');
const S = require('../src/services/shipping');
const E = require('../src/services/eligibility');
const { server } = require('../src/server');

let base; let admin; let buyer;
const api = async (method, p, body, token) => {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { status: r.status, body: j };
};
const login = async (email, password) => (await api('POST', '/api/auth/login', { email, password })).body.token;
const save = (countries) => api('PUT', '/api/admin/settings/shipping', { countries }, admin);
const quote = (cc, id = 'lst_mug', qty = 1) => api('POST', '/api/shipping/quote', { items: [{ listing_id: id, mp_sku_id: 'k1', qty }], country_code: cc });
const order = (cc, id = 'lst_mug') => api('POST', '/api/buyer/checkout', { items: [{ listing_id: id, mp_sku_id: 'k1', qty: 1 }], shipping_address: { name: 'A B', phone: '1', country_code: cc, city: 'C', line1: 'St 1' } }, buyer);

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  admin = await login('boss@x.com', 'adminpass1');
  await api('POST', '/api/auth/register', { role: 'buyer', email: 'b@x.com', password: 'buyerpass1', name: 'B' }); buyer = await login('b@x.com', 'buyerpass1');
  db.sellers.insert({ id: 'sel_1', user_id: null, shop_name: 'Shop', status: 'active', commission_pct: 0 });
  db.listings.insert({ id: 'lst_mug', seller_id: 'sel_1', source: 'manual', fulfillment: 'warehouse', status: 'active', title: 'Mug', images: [], weight_kg: 0.5, listed_at: 1, last_synced_at: Date.now(), skus: [{ mp_sku_id: 'k1', props: '', price: 10, stock: 9 }] });
});
test.after(() => server.close());

test('without country prices everything stays on the zone price', async () => {
  assert.deepEqual(S.settings().countries, {});
  assert.equal((await quote('SA')).body.fee, 8); assert.equal((await quote('JO')).body.fee, 10);
});

test('a country price replaces its zone for that country only, with its own days', async () => {
  assert.equal((await save({ SA: { first: 18.8, extra: 6.07, days: '7–11' } })).status, 200);
  const q = (await quote('SA')).body; assert.deepEqual([q.fee, q.days, q.zone], [18.8, '7–11', 'gulf']);
  assert.equal((await quote('SA', 'lst_mug', 2)).body.fee, 24.87, '1 kg = first + one extra step');
  assert.equal((await quote('AE')).body.fee, 8);
  const o = await order('SA'); assert.equal(o.status, 201, JSON.stringify(o.body)); assert.equal(o.body.shipping_fee, 18.8);
  const { warehouse_fee, tariff } = db.orders.get(o.body.id).shipping_quote;
  assert.deepEqual([warehouse_fee, tariff], [18.8, { mode: 'weight', first: 18.8, extra: 6.07 }], 'kept for the settlement after weighing');
});

test('saving other settings keeps the country prices; removing a country returns it to its zone', async () => {
  await api('PUT', '/api/admin/settings/shipping', { settle_tolerance: 1 }, admin);
  assert.equal((await quote('SA')).body.fee, 18.8);
  await save({}); assert.equal((await quote('SA')).body.fee, 8);
});

test('blocked country: no quote, no order, clear reason', async () => {
  await save({ JO: { blocked: true } });
  const q = await quote('JO'); assert.deepEqual([q.status, q.body.error?.code || q.body.code], [409, 'DESTINATION_UNAVAILABLE'], JSON.stringify(q.body));
  const n = db.orders.all().length;
  const o = await order('JO'); assert.equal(o.status, 409);
  assert.match(JSON.stringify(o.body), /NOT_DELIVERABLE/); assert.match(JSON.stringify(o.body), /Mug/);
  assert.equal(db.orders.all().length, n);
  assert.equal(require('../src/services/catalog').delivery('lst_mug', 'JO').none, true);
  const l = db.listings.get('lst_mug');
  assert.equal(E.variantState(l, l.skus[0], 'JO').state, 'unavailable'); assert.equal(E.variantState(l, l.skus[0], 'SA').state, 'eligible');
  assert.equal(S.quote([{ listing_id: 'x', qty: 1 }], 'JO').fee, 0, 'nothing from the warehouse');
  assert.throws(() => require('../src/services/buyforme').estimate({ price_cny: 50, country_code: 'JO' }), { status: 409 });
  await save({}); assert.equal(E.variantState(l, l.skus[0], 'JO').state, 'eligible', 'the block ends at once');
  assert.equal((await order('JO')).status, 201);
});

test('an order placed before the block is still settled by weight', () => {
  S.saveSettings({ countries: { JO: { blocked: true } } });
  const o = db.orders.insert({ buyer_id: db.users.find((u) => u.email === 'b@x.com').id, shipping_fee: 14, shipping_address: { country_code: 'JO' }, lines: [] });
  assert.equal(S.settleAfterWeighing(o, 400).diff, -4);
  S.saveSettings({ countries: {} });
});

test('wrong values are refused and nothing is saved', async () => {
  await save({ SA: { first: 18.8, extra: 6 } });
  for (const bad of [{ SA: { first: 0, extra: 6 } }, { SA: { first: '', extra: 6 } }, { SA: { first: 5 } }, { SA: null }, { SA: { first: 1e6, extra: 1 } }, { LY: { blocked: true } }, { IR: { first: 5, extra: 5 } }, { XX: { blocked: true } }, [], 'x']) assert.equal((await save(bad)).status, 400, JSON.stringify(bad));
  assert.deepEqual(S.settings().countries, { SA: { first: 18.8, extra: 6, days: '' } });
  assert.equal((await api('PUT', '/api/admin/settings/shipping', { countries: {} }, buyer)).status, 403);
});

test('two clicks on “Buy label” buy one label', async (t) => {
  let bought = 0;
  t.mock.method(require('../src/services/couriers'), 'label', async () => { bought += 1; await new Promise((r) => setTimeout(r, 40)); return { carrier: 'DHL', tracking: 'L1', cost: 9, label: null }; });
  const id = (await order('AE')).body.id;
  db.orders.update(id, { status: 'ready_to_ship' });
  const buy = (weight_g = 500) => api('POST', `/api/warehouse/orders/${id}/label`, { carrier: 'dhl', weight_g }, admin);
  assert.equal((await buy(-1)).status, 400); assert.equal(bought, 0, 'a wrong weight is refused before paying');
  assert.deepEqual((await Promise.all([buy(), buy()])).map((r) => r.status).sort(), [200, 409]);
  assert.equal(bought, 1);
});
