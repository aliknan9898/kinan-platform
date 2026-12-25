// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The app's /api/v1 contract: DDP shipping estimate, order tracking with consolidation, return evidence via pre-signed
   R2 uploads, returns through the ERP engine (a fake here). Temporary database, no network, no real credentials. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mobile-v1-'));
process.env.CHARM_PRICES = '0';
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', CONTACT_EMAIL: 'support@kinan.example' });
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'RMA_R2_BUCKET', 'RMA_R2_ACCESS_KEY_ID', 'RMA_R2_SECRET_ACCESS_KEY', 'DELIVERY_DAYS_UNIT', 'ERP_ENABLED']) delete process.env[k];

const db = require('../src/db');
const auth = require('../src/auth');
const v1 = require('../src/routes/mobileV1');
const { server } = require('../src/server');
let base;
test.before(async () => {
  await db.init(); auth.bootstrapAdmin();
  require('../src/services/shipping/tracking')._setFetcher(async () => ({})); // no carrier network
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { v1._setDeps(null); server.close(); });
const api = async (method, p, body, token) => {
  const r = await fetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, body: j, headers: r.headers };
};
const buyer = async (email) => {
  await api('POST', '/api/auth/register', { role: 'buyer', email, password: 'buyerpass1', name: 'Buyer' });
  const token = (await api('POST', '/api/auth/login', { email, password: 'buyerpass1' })).body.token;
  return { token, id: db.users.find((u) => u.email === email).id };
};
const R2 = { R2_ACCOUNT_ID: 'a'.repeat(32), RMA_R2_BUCKET: 'kinan-rma-test', R2_ACCESS_KEY_ID: 'test-key-id', R2_SECRET_ACCESS_KEY: 'test-secret-not-real' };

test('parseDays and carrier codes', () => {
  assert.deepEqual(v1.parseDays('7–12'), { min_days: 7, max_days: 12 });
  assert.deepEqual(v1.parseDays('7-12'), { min_days: 7, max_days: 12 });
  assert.deepEqual(v1.parseDays('8'), { min_days: 8, max_days: 8 });
  for (const bad of [null, '', 'soon', '12–7', '0']) assert.equal(v1.parseDays(bad), null, String(bad));
  assert.equal(v1.carrierCode('China Post EUB'), 'EUB');
  assert.equal(v1.carrierCode('ePacket'), 'EUB');
  assert.equal(v1.carrierCode('SFC Global'), 'SFC');
  assert.equal(v1.carrierCode('4PX Express'), '4PX');
  assert.equal(v1.carrierCode('Royal Mail'), 'OTHER');
});

test('estimate-shipping: same fee as the website quote, minor units, display currency at the shop rate, delivery window', async () => {
  db.settings.upsert ? db.settings.upsert({ id: 'set_fx', base: 'USD', rates: { EUR: 0.9, GBP: 0.8, CNY: 7.2 }, updated_at: Date.now() })
    : db.settings.insert({ id: 'set_fx', base: 'USD', rates: { EUR: 0.9, GBP: 0.8, CNY: 7.2 }, updated_at: Date.now() });
  const seller = db.sellers.insert({ user_id: 'u-seller', shop_name: 'Shop', status: 'active' });
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'manual', title: 'Mug', currency: 'usd', images: [], skus: [{ mp_sku_id: 'S1', props: 'Blue', price: 12, stock: 9, weight_kg: 0.4 }] });
  const sku = require('../src/services/catalog/catalog').buyerListing(l.id).skus[0].mp_sku_id;
  const items = [{ listing_id: l.id, mp_sku_id: sku, qty: 2 }];

  assert.equal((await api('POST', '/api/v1/checkout/estimate-shipping', { items, country_code: 'X' })).status, 400);
  const web = (await api('POST', '/api/shipping/quote', { items, country_code: 'DE' })).body;
  const r = await api('POST', '/api/v1/checkout/estimate-shipping', { items, country_code: 'de' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const e = r.body;
  assert.equal(e.country_code, 'DE');
  assert.equal(e.currency, 'USD');
  assert.equal(e.fee_minor, Math.round(web.fee * 100));
  assert.ok(e.fee_minor > 0);
  const rate = require('../src/services/money/fx').chargeRate('EUR');
  assert.deepEqual(e.display, { currency: 'EUR', rate, fee_minor: Math.round(Math.round(web.fee * rate * 100) / 100 * 100) }, 'Germany → EUR, as the website shows it');
  assert.deepEqual(e.delivery_window, { ...v1.parseDays(web.days), unit: 'calendar_days' });
  assert.equal(e.groups[0].kind, 'warehouse');
  assert.deepEqual(e.groups[0].line_indexes, [0]);

  // GBP chosen explicitly; the owner declares the configured days as business days
  process.env.DELIVERY_DAYS_UNIT = 'business';
  try {
    const g = (await api('POST', '/api/v1/checkout/estimate-shipping', { items, country_code: 'GB', currency: 'gbp' })).body;
    assert.equal(g.display.currency, 'GBP');
    assert.equal(g.delivery_window.unit, 'business_days');
  } finally { delete process.env.DELIVERY_DAYS_UNIT; }
});

test('tracking: buyer only, warehouse + direct parcels with carrier codes, consolidation group when the ERP has one', async () => {
  const a = await buyer('track@x.com');
  const other = await buyer('other@x.com');
  const shipment = db.shipments.insert({ tracking: 'SF1234567890', carrier: 'SFC Global', status: 'in_transit', shipped_at: Date.now(),
    track: { status: 3, events: [{ at: 1, text: 'Departed', place: 'Shenzhen' }] } });
  const o = db.orders.insert({ buyer_id: a.id, status: 'shipped', currency: 'usd', total: 20, subtotal: 20, shipping_fee: 0, created_at: Date.now(), shipment_id: shipment.id,
    shipping_quote: { days: '7–12' }, shipping_address: { country_code: 'GB' },
    lines: [{ line_no: '1', title: 'Mug', qty: 1, price: 10 }, { line_no: '2', title: 'Cap', qty: 1, price: 10, direct: true, seller_id: 's1' }],
    sub_orders: [{ outer_purchase_id: 'D1', seller_id: 's1', direct: true, source: 'aliexpress', status: 'AE_SHIPPED', line_nos: ['2'], logistics: [{ carrier: '4PX Express', tracking: '4PX000111' }] }], timeline: [] });

  assert.equal((await api('GET', `/api/v1/orders/${o.id}/tracking`)).status, 401);
  assert.equal((await api('GET', `/api/v1/orders/${o.id}/tracking`, null, other.token)).status, 404);

  let t = (await api('GET', `/api/v1/orders/${o.id}/tracking`, null, a.token)).body;
  assert.equal(t.order_id, o.id);
  assert.deepEqual(t.delivery_window, { min_days: 7, max_days: 12, unit: 'calendar_days' });
  assert.equal(t.consolidation, null, 'no ERP on this server');
  assert.deepEqual(t.shipments.map((s) => [s.source, s.carrier, s.tracking_number]), [['warehouse', 'SFC', 'SF1234567890'], ['direct', '4PX', '4PX000111']]);
  assert.deepEqual(t.shipments[0].events, [{ at: 1, text: 'Departed', place: 'Shenzhen' }]);

  const asked = [];
  v1._setDeps({ consolidationFor: async (orderId, customerId) => { asked.push([orderId, customerId]); return { group_code: 'GRP-AB12', status: 'DISPATCHED', parcels_expected: 2, parcels_arrived: 2, package_status: 'IN_TRANSIT', carrier: 'SFC', tracking_number: 'SFCX99887766' }; } });
  try {
    t = (await api('GET', `/api/v1/orders/${o.id}/tracking`, null, a.token)).body;
    assert.deepEqual(asked, [[o.id, a.id]]);
    assert.deepEqual(t.consolidation, { group_code: 'GRP-AB12', status: 'DISPATCHED', parcels_expected: 2, parcels_arrived: 2, package_status: 'IN_TRANSIT' });
    assert.deepEqual(t.shipments[0], { source: 'consolidated', carrier: 'SFC', carrier_name: 'SFC', tracking_number: 'SFCX99887766', url: null, stage: null, events: [] });
  } finally { v1._setDeps(null); }
});

test('return evidence: pre-signed direct uploads, checked type / size / owner; staff-only private viewing', async () => {
  const a = await buyer('rma@x.com');
  const other = await buyer('rma-other@x.com');
  const o = db.orders.insert({ buyer_id: a.id, status: 'delivered', currency: 'usd', total: 30, lines: [{ line_no: '1', title: 'Lamp', qty: 1, price: 30 }], shipping_address: { country_code: 'GB' }, timeline: [] });
  const photo = { content_type: 'image/jpeg', size_bytes: 2_000_000 };

  let r = await api('POST', '/api/v1/rma/uploads', { order_id: o.id, files: [photo] }, a.token);
  assert.equal(r.status, 503); assert.equal(r.body.code, 'UPLOADS_UNAVAILABLE');

  Object.assign(process.env, R2);
  try {
    assert.equal((await api('POST', '/api/v1/rma/uploads', { order_id: o.id, files: [photo] }, other.token)).status, 404, 'not their order');
    for (const files of [[], Array(7).fill(photo), [{ content_type: 'application/pdf', size_bytes: 10 }], [{ content_type: 'image/png', size_bytes: 11 * 1048576 }], [{ content_type: 'video/mp4', size_bytes: 51 * 1048576 }], [{ content_type: 'image/png', size_bytes: 0 }]]) {
      r = await api('POST', '/api/v1/rma/uploads', { order_id: o.id, files }, a.token);
      assert.equal(r.status, 422, JSON.stringify(files)); assert.equal(r.body.code, 'RMA_BAD_EVIDENCE');
    }
    r = await api('POST', '/api/v1/rma/uploads', { order_id: o.id, files: [photo, { content_type: 'video/quicktime', size_bytes: 40 * 1048576 }] }, a.token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const [p, v] = r.body.uploads;
    const u = new URL(p.upload_url);
    assert.equal(u.protocol, 'https:');
    assert.equal(u.host, `${R2.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`);
    assert.match(u.pathname, /^\/kinan-rma-test\/rma\/[a-f0-9]{32}\.jpg$/);
    assert.equal(u.searchParams.get('X-Amz-SignedHeaders'), 'content-length;content-type;host', 'type and size are part of the signature');
    assert.equal(u.searchParams.get('X-Amz-Expires'), '900');
    assert.ok(!p.upload_url.includes(R2.R2_SECRET_ACCESS_KEY), 'the secret never leaves the server');
    assert.deepEqual(p.headers, { 'Content-Type': 'image/jpeg', 'Content-Length': '2000000' });
    assert.match(p.evidence_url, /^https:\/\/kinan\.example\/api\/v1\/rma\/evidence\/[a-f0-9]{32}\.jpg$/);
    assert.match(v.evidence_url, /\.mov$/);

    // viewing: staff only, a short-lived link to the private bucket
    const file = p.evidence_url.split('/').pop();
    assert.equal((await api('GET', `/api/v1/rma/evidence/${file}`, null, a.token)).status, 403);
    const admin = (await api('POST', '/api/auth/login', { email: 'boss@x.com', password: 'adminpass1' })).body.token;
    const view = await api('GET', `/api/v1/rma/evidence/${file}`, null, admin);
    assert.equal(view.status, 302);
    const loc = new URL(view.headers.get('location'));
    assert.equal(loc.host, `${R2.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`);
    assert.equal(loc.searchParams.get('X-Amz-Expires'), '300');
    assert.equal((await api('GET', '/api/v1/rma/evidence/nothex.jpg', null, admin)).status, 404);
    assert.equal((await api('GET', `/api/v1/rma/evidence/${file.replace('.jpg', '.exe')}`, null, admin)).status, 404);
  } finally { for (const k of Object.keys(R2)) delete process.env[k]; }
});

test('open a return: evidence must be this customer\'s upload for this order; store credit is not offered in the app', async () => {
  const a = await buyer('open@x.com');
  const o = db.orders.insert({ buyer_id: a.id, status: 'delivered', currency: 'usd', total: 30, lines: [{ line_no: '1', title: 'Lamp', qty: 1, price: 30 }], shipping_address: { country_code: 'GB' }, timeline: [] });
  const o2 = db.orders.insert({ buyer_id: a.id, status: 'delivered', currency: 'usd', total: 9, lines: [{ line_no: '1', title: 'Pen', qty: 1, price: 9 }], shipping_address: { country_code: 'GB' }, timeline: [] });

  let r = await api('POST', '/api/v1/rma', { order_id: o.id, type: 'DAMAGED_DEFECTIVE', evidence_urls: [] }, a.token);
  assert.equal(r.status, 503); assert.equal(r.body.code, 'RMA_UNAVAILABLE');
  assert.equal((await api('GET', '/api/v1/rma', null, a.token)).body.code, 'RMA_UNAVAILABLE');

  const opened = [];
  const present = new Set();
  const fakeRma = {
    openRma: async (input) => {
      opened.push(input);
      if (input.type === 'CHANGE_OF_MIND') throw Object.assign(new Error('the 14-day return window has closed'), { code: 'RMA_WINDOW_CLOSED', status: 409 });
      return { id: 'r1', rma_code: 'RMA-0A1B2C3D', order_id: input.orderId, rma_type: input.type, status: 'OFFERED' };
    },
    customerView: (x) => ({ id: x.id, rma_code: x.rma_code, order_id: x.order_id, type: x.rma_type, status: x.status, resolution: null, currency: 'usd', created_at: 5,
      offers: [{ option: 'STORE_CREDIT', percent: 110, amount_order: '33.00', currency: 'USD' }, { option: 'RETURN_FOR_FULL_REFUND', percent: 100, amount_order: '30.00', currency: 'USD' }] }),
    listRmas: async ({ customerId }) => (customerId === a.id ? [{ id: 'r1', rma_code: 'RMA-0A1B2C3D', order_id: o.id, rma_type: 'DAMAGED_DEFECTIVE', status: 'OFFERED' }] : [])
  };
  Object.assign(process.env, R2);
  v1._setDeps({ rma: () => fakeRma, storage: { ...require('../src/services/orders/evidenceStorage'), exists: async (key) => present.has(key) } });
  try {
    const slots = (await api('POST', '/api/v1/rma/uploads', { order_id: o.id, files: [{ content_type: 'image/png', size_bytes: 1000 }] }, a.token)).body.uploads;
    const slot2 = (await api('POST', '/api/v1/rma/uploads', { order_id: o2.id, files: [{ content_type: 'image/png', size_bytes: 1000 }] }, a.token)).body.uploads;
    const url = slots[0].evidence_url;
    const keyOf = (ev) => `rma/${ev.split('/').pop()}`;

    for (const bad of [['https://evil.example/x.jpg'], [slot2[0].evidence_url], [url.replace(/[a-f0-9]{32}/, 'f'.repeat(32))]]) {
      r = await api('POST', '/api/v1/rma', { order_id: o.id, type: 'DAMAGED_DEFECTIVE', evidence_urls: bad }, a.token);
      assert.equal(r.status, 422, bad[0]); assert.equal(r.body.code, 'RMA_BAD_EVIDENCE');
    }
    r = await api('POST', '/api/v1/rma', { order_id: o.id, type: 'DAMAGED_DEFECTIVE', evidence_urls: [url] }, a.token);
    assert.equal(r.status, 422); assert.equal(r.body.code, 'RMA_EVIDENCE_MISSING', 'upload not finished');
    assert.equal(opened.length, 0, 'nothing reached the returns engine');

    present.add(keyOf(url));
    r = await api('POST', '/api/v1/rma', { order_id: o.id, type: 'DAMAGED_DEFECTIVE', evidence_urls: [url], note: 'Cracked', lines: ['1'] }, a.token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(opened[0], { orderId: o.id, customerId: a.id, type: 'DAMAGED_DEFECTIVE', lines: ['1'], evidenceUrls: [url], note: 'Cracked' });
    assert.deepEqual(r.body.offers, [{ option: 'RETURN_FOR_FULL_REFUND', percent: 100, amount_minor: 3000, currency: 'USD' }]);
    assert.equal(JSON.stringify(r.body).includes('STORE_CREDIT'), false);
    assert.equal(r.body.currency, 'USD');

    r = await api('POST', '/api/v1/rma', { order_id: o.id, type: 'CHANGE_OF_MIND', evidence_urls: [] }, a.token);
    assert.equal(r.status, 409); assert.equal(r.body.code, 'RMA_WINDOW_CLOSED');

    const list = (await api('GET', '/api/v1/rma', null, a.token)).body;
    assert.deepEqual(list.returns.map((x) => x.rma_code), ['RMA-0A1B2C3D']);
  } finally { v1._setDeps(null); for (const k of Object.keys(R2)) delete process.env[k]; }
});
