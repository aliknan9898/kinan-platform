// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Public API v1 against a real, isolated PostgreSQL (KINAN_TEST_PG=1, database and role "kinan_test"). Every answer is
   checked against the OpenAPI document that /api/v1/openapi.json serves. No network, no suppliers, no real money. */
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');

const RUN = process.env.KINAN_TEST_PG === '1';
Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'pubapi-')), NODE_ENV: 'test', PUBLIC_API_ENABLED: '1' });
delete process.env.PUBLIC_API_LIVE_ENABLED; delete process.env.PARTNER_ORDERS_ENABLED;

test('public API v1 (PostgreSQL)', { skip: !RUN && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const pg = require('pg');
  const pool = new pg.Pool({ user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' });
  await require('./support/partner-harness').resetPartnerSchema(pool);
  require('../src/partner/pg').setPool(pool);
  const db = require('../src/db'); const api = require('../src/publicApi'); const keys = require('../src/publicApi/services/keys'); const configs = require('../src/publicApi/services/configs');
  const engine = require('../src/partner/orders'); const hooks = require('../src/partner/webhooks');
  const { server } = require('../src/server');
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await pool.end(); });
  await require('../src/publicApi/seed').base(); await require('../src/publicApi/seed').base(); // twice: must be repeatable
  require('../src/partner/catalog').sync('sandbox', { force: true });

  const spec = await (await fetch(`${base}/api/v1/openapi.json`)).json();
  const types = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v);
  function check(s, v, at) {
    if (s.$ref) return check(spec.components.schemas[s.$ref.split('/').pop()], v, at);
    if (v === null) { assert.ok(s.nullable, `${at}: null`); return; }
    const ty = types(v); if (s.type) assert.ok(s.type === ty || (s.type === 'number' && ty === 'integer'), `${at}: ${s.type} expected, got ${ty}`);
    if (s.enum) assert.ok(s.enum.includes(v), `${at}: ${v}`);
    if (ty === 'object' && s.properties) { for (const k of s.required || []) assert.ok(k in v, `${at}.${k} missing`); for (const [k, x] of Object.entries(v)) { if (s.properties[k]) check(s.properties[k], x, `${at}.${k}`); else assert.ok(s.additionalProperties, `${at}.${k} is not documented`); } }
    if (ty === 'array' && s.items) v.forEach((x, i) => check(s.items, x, `${at}[${i}]`));
  }
  const sign = (k, method, p, body, o = {}) => { const ts = o.ts || String(Math.floor(Date.now() / 1000)); const nonce = o.nonce || crypto.randomBytes(16).toString('hex'); const h = crypto.createHash('sha256').update(body).digest('hex'); return { 'x-kinan-timestamp': ts, 'x-kinan-nonce': nonce, 'x-kinan-signature': crypto.createHmac('sha256', k.api_secret).update(`${ts}.${nonce}.${method}.${p}.${h}`).digest('hex') }; };
  async function send(k, method, rel, body, headers = {}, o = {}) {
    const p = `/api/v1${rel}`; const raw = method === 'POST' ? JSON.stringify(body || {}) : '';
    const r = await fetch(base + p, { method, body: raw || undefined, headers: { ...(raw ? { 'content-type': 'application/json' } : {}), ...(k ? { 'x-kinan-api-key': k.api_key, ...(o.auth || sign(k, method, p, raw, o)) } : {}), ...headers } });
    const tpl = Object.keys(spec.paths).find((x) => new RegExp(`^${x.replace(/\{\w+\}/g, '[^/]+')}$`).test(p.split('?')[0]) && spec.paths[x][method.toLowerCase()]); assert.ok(tpl, `${method} ${rel} documented`);
    const def = spec.paths[tpl][method.toLowerCase()].responses[r.status]; assert.ok(def, `${method} ${rel}: ${r.status} documented`); const ct = Object.keys(def.content)[0];
    assert.ok(r.headers.get('content-type').startsWith(ct), r.headers.get('content-type')); assert.ok(r.headers.get('x-request-id'));
    if (ct === 'application/pdf') return { status: r.status, raw: Buffer.from(await r.arrayBuffer()) };
    const json = await r.json(); check(def.content[ct].schema, json, `${method} ${rel}`); assert.ok(!/"cost|cost_minor|margin|supplier_cost/.test(JSON.stringify(json)), 'no internal costs');
    return { status: r.status, body: json, headers: r.headers };
  }
  const is = (r, status, code) => { assert.strictEqual(r.status, status, JSON.stringify(r.body)); if (code) assert.strictEqual(r.body.code, code); return r.body; };
  const admin = db.users.insert({ email: 'admin@kinan.test', role: 'admin', status: 'active' });
  await t.test('welcome email: the developer guide goes to the contact, whose Kinan ID becomes the suite code once', async () => {
    const mailer = require('../src/mailer'); const real = mailer.send; const sent = []; mailer.send = async (m) => { sent.push(m); return null; };
    try {
      const u = require('../src/services/identity').ensure(require('../src/db').users.insert({ email: 'dev@shop.example', name: 'Dev', role: 'buyer', status: 'active', lang: 'en' }));
      const one = await keys.createPartner({ name: 'Dev Shop', contact_email: 'dev@shop.example', country: 'DE' }, admin);
      const two = await keys.createPartner({ name: 'Dev Shop 2', contact_email: 'dev@shop.example', country: 'DE' }, admin);
      assert.strictEqual(one.suite_code, u.kinan_id); assert.notStrictEqual(two.suite_code, u.kinan_id);
      assert.strictEqual(sent.length, 2); assert.strictEqual(sent[0].to, 'dev@shop.example'); assert.strictEqual(sent[0].attachments[0].name, 'Kinan-API-guide-en.pdf');
      for (const p of [one, two]) await keys.deletePartner(p.id);
    } finally { mailer.send = real; }
  });

  const mk = async (name, o = {}) => { const p = await keys.createPartner({ name, country: 'DE' }, admin); const k = await keys.createKey(p.id, { environment: 'sandbox', ...o }, admin); return { ...k, partner: p }; };
  const A = await mk('Shop A'); const B = await mk('Shop B'); const idem = () => ({ 'idempotency-key': crypto.randomUUID() });
  const balance = async (k = A) => is(await send(k, 'GET', '/wallet/balance'), 200).balance_minor;
  const events = async (type) => (await pool.query('SELECT * FROM partner_outbox WHERE type = $1', [type])).rows;
  const berlin = { country: 'DE', city: 'Berlin', postal_code: '10115' }; const address = { recipient: 'Test Recipient', line1: 'Example Street 1', ...berlin };

  await t.test('keys: secrets are stored encrypted, access needs key plus secret or signature', async () => {
    const row = (await pool.query('SELECT * FROM api_keys WHERE id = $1', [A.id])).rows[0]; const text = JSON.stringify(row);
    assert.ok(!text.includes(A.api_secret) && !text.includes(A.api_key));
    is(await send(null, 'GET', '/products'), 401, 'INVALID_CREDENTIAL');
    is(await send({ ...A, api_key: `kn_test_${'x'.repeat(32)}` }, 'GET', '/products'), 401, 'INVALID_CREDENTIAL');
    assert.strictEqual((await send(A, 'GET', '/products', null, {}, { auth: {} })).status, 401);
    is(await send(A, 'GET', '/products', null, {}, { auth: { 'x-kinan-api-secret': A.api_secret } }), 200);
    assert.strictEqual((await send(A, 'GET', '/products', null, {}, { auth: { 'x-kinan-api-secret': B.api_secret } })).status, 401);
    // a sensitive operation refuses the plain secret
    assert.strictEqual((await send(A, 'POST', '/orders', {}, idem(), { auth: { 'x-kinan-api-secret': A.api_secret } })).status, 401);
  });
  await t.test('signature: wrong secret, changed body, old time and repeated nonce are refused', async () => {
    is(await send(A, 'GET', '/products?limit=5'), 200);
    assert.strictEqual((await send({ ...A, api_secret: B.api_secret }, 'GET', '/products')).status, 401);
    assert.strictEqual((await send(A, 'GET', '/products', null, {}, { ts: String(Math.floor(Date.now() / 1000) - 400) })).status, 401);
    const nonce = crypto.randomBytes(16).toString('hex'); is(await send(A, 'GET', '/products', null, {}, { nonce }), 200);
    const again = await send(A, 'GET', '/products', null, {}, { nonce }); assert.ok(again.status >= 400);
    const h = sign(A, 'POST', '/api/v1/products/import', '{"items":[]}'); assert.strictEqual((await send(A, 'POST', '/products/import', { items: [{ sku: 'X1' }] }, {}, { auth: h })).status, 401);
  });
  await t.test('scopes, IP list, suspension, rate limit, daily quota and kill switch', async () => {
    const k = await mk('Limited', { scopes: ['products:read'], rate_per_min: 4, daily_quota: 6 });
    const r = await send(k, 'GET', '/products'); is(r, 200); assert.strictEqual(r.headers.get('x-ratelimit-limit'), '4'); assert.strictEqual(r.headers.get('x-ratelimit-remaining'), '3'); assert.strictEqual(r.headers.get('x-quota-limit'), '6');
    assert.strictEqual((await send(k, 'GET', '/wallet/balance')).status, 403);
    let last; for (let i = 0; i < 5; i++) last = await send(k, 'GET', '/products'); is(last, 429); assert.ok(Number(last.headers.get('retry-after')) >= 1);
    await keys.updateKey(k.id, { rate_per_min: 1000 }); for (let i = 0; i < 8; i++) last = await send(k, 'GET', '/products'); is(last, 429, 'QUOTA_EXCEEDED');
    await keys.updateKey(A.id, { ip_allowlist: ['203.0.113.0/24'] }); is(await send(A, 'GET', '/products'), 403, 'IP_NOT_ALLOWED');
    await keys.updateKey(A.id, { ip_allowlist: '127.0.0.1, 10.0.0.0/8' }); is(await send(A, 'GET', '/products'), 200); await keys.updateKey(A.id, { ip_allowlist: [] });
    await keys.updateKey(B.id, { status: 'suspended' }); assert.strictEqual((await send(B, 'GET', '/products')).status, 401); await keys.updateKey(B.id, { status: 'active' });
    const old = { ...B }; B.api_secret = (await keys.rotateSecret(B.id)).api_secret; assert.strictEqual((await send(old, 'GET', '/products')).status, 401); is(await send(B, 'GET', '/products'), 200);
    await configs.set('modules', { reels: false }); assert.strictEqual((await send(A, 'GET', '/reels')).status, 503); is(await send(A, 'GET', '/products'), 200); await configs.set('modules', { reels: true });
    await assert.rejects(keys.createKey(A.partner.id, { environment: 'production' }), /PUBLIC_API_LIVE_ENABLED/);
  });
  await t.test('the shop app keeps its own /api/v1 paths', async () => {
    const r = await fetch(`${base}/api/v1/checkout/estimate-shipping`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); assert.notStrictEqual(r.headers.get('content-type'), 'application/problem+json; charset=utf-8');
    assert.strictEqual((await fetch(`${base}/api/v1/orders/x/tracking`)).status, 401); assert.ok(!(await fetch(`${base}/api/v1/orders/x/tracking`)).headers.get('x-request-id'));
    assert.strictEqual((await fetch(`${base}/api/v1/rma`)).status, 401);
  });

  let product; let variant;
  await t.test('products: import, partial failure, isolation, clean-up, sync and price event', async () => {
    is(await send(A, 'POST', '/products/import', { items: [] }), 400, 'INVALID_INPUT'); is(await send(A, 'POST', '/products/import', { items: [{ sku: 'A', nope: 1 }] }), 400, 'INVALID_INPUT');
    const j = is(await send(A, 'POST', '/products/import', { items: [{ sku: 'CJQB188313305', external_id: 'my-1' }, { url: 'https://evil.example.org/x' }] }), 202); await api.tick();
    const done = is(await send(A, 'GET', `/jobs/${j.job_id}`), 200); assert.deepStrictEqual([done.state, done.succeeded, done.failed], ['done', 1, 1], JSON.stringify(done));
    product = is(await send(A, 'GET', `/products/${done.results[0].product_id}`), 200); variant = product.variants.find((v) => v.stock > 3); assert.ok(variant && variant.price_minor > 0); assert.strictEqual(product.external_id, 'my-1');
    is(await send(B, 'GET', `/products/${product.product_id}`), 404); assert.strictEqual(is(await send(B, 'GET', '/products'), 200).data.length, 0); assert.strictEqual((await send(B, 'GET', `/jobs/${j.job_id}`)).status, 404);
    is(await send(A, 'POST', `/products/${product.product_id}/process`), 202); await api.tick(); assert.strictEqual(is(await send(A, 'GET', `/products/${product.product_id}`), 200).ai_state, 'done');
    is(await send(A, 'POST', '/products/sync', { product_ids: ['prd_unknown'] }), 400);
    is(await send(A, 'POST', `/sandbox/products/${product.product_id}/change`, { cost_change_pct: 20 }), 202); await api.tick();
    const after = is(await send(A, 'GET', `/products/${product.product_id}`), 200); assert.ok(after.variants.find((v) => v.variant_id === variant.variant_id).price_minor > variant.price_minor); variant = after.variants.find((v) => v.variant_id === variant.variant_id);
    assert.strictEqual((await events('product.price_changed')).length, 1); assert.ok(is(await send(A, 'GET', '/products?source=kinan'), 200).data.length > 0);
  });

  const parcel = async (n, value = 1000) => { const p = is(await send(A, 'POST', '/warehouse/inbound', { tracking_number: `YT${n}00000001`, items: [{ description: 'Desk lamp', quantity: 2, unit_value_minor: value }] }), 201); return is(await send(A, 'POST', `/sandbox/parcels/${p.parcel_id}/arrive`, {}), 200); };
  await t.test('warehouse: address with suite code, pre-alert, arrival, services, consolidation', async () => {
    const w = is(await send(A, 'GET', '/warehouse/addresses'), 200).data; assert.ok(JSON.stringify(w[0].address).includes(A.partner.suite_code));
    const p1 = await parcel(1); assert.strictEqual(p1.state, 'stored'); assert.ok(p1.weight_grams > 0 && p1.dimensions_mm.length > 0);
    is(await send(A, 'POST', '/warehouse/inbound', { tracking_number: 'YT100000001', items: [{ description: 'Again', quantity: 1, unit_value_minor: 1 }] }), 409, 'PARCEL_EXISTS');
    assert.strictEqual((await send(B, 'POST', `/sandbox/parcels/${p1.parcel_id}/arrive`, {})).status, 404);
    assert.strictEqual(is(await send(A, 'POST', '/warehouse/qc-request', { parcel_id: p1.parcel_id, types: ['qc', 'repack'] }), 201).data.length, 2);
    const inv = is(await send(A, 'GET', '/warehouse/inventory?state=stored'), 200).data[0]; assert.ok(inv.photos.length >= 2 && inv.weight_grams < p1.weight_grams && inv.services.length === 2);
    const p2 = await parcel(2); const h = idem(); const k = is(await send(A, 'POST', '/warehouse/consolidate', { parcel_ids: [p1.parcel_id, p2.parcel_id] }, h), 201); assert.strictEqual(k.state, 'ready');
    const again = await send(A, 'POST', '/warehouse/consolidate', { parcel_ids: [p1.parcel_id, p2.parcel_id] }, h); is(again, 201); assert.strictEqual(again.headers.get('idempotent-replayed'), 'true'); assert.strictEqual(again.body.consolidation_id, k.consolidation_id);
    is(await send(A, 'POST', '/warehouse/consolidate', { parcel_ids: [p1.parcel_id, p2.parcel_id] }, idem()), 409, 'INVALID_STATE');
    assert.strictEqual((await events('warehouse.parcel_arrived')).length, 2);
  });
  await t.test('shipping: DDP and DDU to several continents, blocked countries, currencies', async () => {
    const box = { parcels: [{ weight_grams: 1200, length_mm: 300, width_mm: 200, height_mm: 150 }], goods: { value_minor: 5000, description: 'Desk lamps' } };
    for (const [country, postal_code, city] of [['US', '10001', 'New York'], ['BR', '01310-100', 'Sao Paulo'], ['AE', undefined, 'Dubai'], ['JP', '100-0001', 'Tokyo'], ['NG', '100001', 'Lagos'], ['AU', '2000', 'Sydney']]) {
      const q = is(await send(A, 'POST', '/shipping/quotes', { ...box, destination: { country, city, ...(postal_code ? { postal_code } : {}) } }), 201);
      assert.ok(q.options.some((o) => o.incoterm === 'DDU'), country); for (const o of q.options) { assert.strictEqual(o.total_minor, o.shipping_minor + o.duties_minor + o.taxes_minor + o.customs_fees_minor); if (o.incoterm === 'DDP') assert.strictEqual(o.receiver_pays_minor, 0); }
    }
    is(await send(A, 'POST', '/shipping/quotes', { ...box, destination: { country: 'KP', city: 'X' } }), 422, 'UNSUPPORTED_DESTINATION');
    await configs.set('markets', { blocked: ['LY', 'AU'] }); is(await send(A, 'POST', '/shipping/quotes', { ...box, destination: { country: 'AU', city: 'Sydney', postal_code: '2000' } }), 422, 'UNSUPPORTED_DESTINATION'); await configs.set('markets', { blocked: ['LY'] });
    assert.strictEqual(is(await send(A, 'POST', '/shipping/quotes', { ...box, currency: 'XXX', destination: berlin }), 201).options[0].display_total, null);
    is(await send(A, 'POST', '/shipping/quotes', { parcels: box.parcels, destination: berlin }), 400, 'INVALID_INPUT');
    const row = (await pool.query('SELECT options FROM api_shipping_quotes LIMIT 1')).rows[0].options; for (const o of row) assert.ok(o.shipping_minor > o.cost_minor, 'KINAN earns on every option');
    await require('../src/publicApi/services/shipping').saveProvider('sandbox', { enabled: false }); is(await send(A, 'POST', '/shipping/quotes', { ...box, destination: berlin }), 503, 'NO_SHIPPING_PROVIDER'); await require('../src/publicApi/services/shipping').saveProvider('sandbox', { enabled: true });
  });

  const quoteFor = async (b, dest = berlin) => { const q = is(await send(A, 'POST', '/shipping/quotes', { destination: dest, ...b }), 201); return { q, o: q.options.find((x) => x.incoterm === 'DDP') || q.options[0] }; };
  const orderOf = ({ q, o }, ref, method = 'wallet', extra = {}) => ({ shipping_quote_id: q.shipping_quote_id, option_id: o.option_id, external_order_ref: ref, payment_method: method, shipping_address: address, ...extra });
  let shipped;
  await t.test('direct order: not enough money creates nothing; paid once under parallel retries', async () => {
    const x = await quoteFor({ items: [{ variant_id: variant.variant_id, quantity: 2 }] }); const n = async () => Number((await pool.query('SELECT count(*) AS n FROM partner_order')).rows[0].n); const before = await n();
    is(await send(A, 'POST', '/orders', orderOf(x, 'A-1'), idem()), 402, 'INSUFFICIENT_BALANCE'); assert.strictEqual(await n(), before);
    is(await send(A, 'POST', '/sandbox/wallet/topup', { amount_minor: 100000 }), 201); const h = idem();
    const all = await Promise.all(Array.from({ length: 5 }, () => send(A, 'POST', '/orders', orderOf(x, 'A-1'), h))); const ok = all.filter((r) => r.status === 201); assert.ok(ok.length >= 1, JSON.stringify(all.map((r) => r.body))); assert.strictEqual(new Set(ok.map((r) => r.body.order_id)).size, 1);
    const o = is(await send(A, 'POST', '/orders', orderOf(x, 'A-1'), h), 201); assert.strictEqual(await n(), before + 1); assert.strictEqual(o.status.payment, 'settled'); assert.strictEqual(o.status.fulfillment, 'confirmed', JSON.stringify(o));
    assert.strictEqual(o.totals.items_ex_tax_minor, variant.price_minor * 2); assert.strictEqual(o.totals.shipping_ex_tax_minor, x.o.shipping_minor); assert.strictEqual(await balance(), 100000 - o.totals.payable_minor);
    is(await send(A, 'POST', '/orders', orderOf(x, 'A-2'), h), 409, 'IDEMPOTENCY_CONFLICT'); assert.strictEqual((await send(A, 'POST', '/orders', orderOf(x, 'A-1'), idem())).status, 409);
    is(await send(A, 'POST', '/orders', orderOf(x, 'A-3', 'wallet', { items: [{ variant_id: variant.variant_id, quantity: 9 }] }), idem()), 409, 'QUOTE_MISMATCH');
    is(await send(A, 'POST', '/orders', { ...orderOf(x, 'A-4'), shipping_address: { ...address, postal_code: '80331' } }, idem()), 409, 'QUOTE_MISMATCH');
    assert.strictEqual((await send(B, 'GET', `/orders/${o.order_id}`)).status, 404); assert.strictEqual(is(await send(B, 'GET', '/orders'), 200).data.length, 0); shipped = o;
  });
  await t.test('shipment: label, tracking, delivery event; then no cancellation', async () => {
    const h = idem(); const s = is(await send(A, 'POST', '/shipping/shipments', { order_id: shipped.order_id }, h), 201); assert.strictEqual(is(await send(A, 'POST', '/shipping/shipments', { order_id: shipped.order_id }, h), 201).shipment_id, s.shipment_id);
    is(await send(A, 'POST', '/shipping/shipments', { order_id: shipped.order_id }, idem()), 409, 'ALREADY_SHIPPED');
    const pdf = await send(A, 'GET', `/shipping/shipments/${s.shipment_id}/label`); assert.ok(pdf.raw.subarray(0, 5).toString() === '%PDF-'); assert.strictEqual((await send(B, 'GET', `/shipping/shipments/${s.shipment_id}/label`)).status, 404);
    assert.ok(!JSON.stringify((await pool.query('SELECT * FROM api_shipments')).rows).includes('Test Recipient'), 'the address is stored encrypted');
    is(await send(A, 'POST', `/sandbox/shipments/${s.shipment_id}/advance`), 200); is(await send(A, 'POST', `/orders/${shipped.order_id}/cancel`, { reason_code: 'customer_request' }, idem()), 409);
    is(await send(A, 'POST', `/sandbox/shipments/${s.shipment_id}/advance`), 200); is(await send(A, 'POST', `/sandbox/shipments/${s.shipment_id}/advance`), 200);
    assert.strictEqual(is(await send(A, 'GET', `/shipping/track/${s.tracking_number}`), 200).state, 'delivered'); assert.strictEqual(is(await send(A, 'GET', `/orders/${shipped.order_id}`), 200).status.fulfillment, 'delivered'); assert.strictEqual((await events('shipment.delivered')).length, 1);
    const other = is(await send(B, 'GET', `/shipping/track/${s.tracking_number}`), 200); assert.strictEqual(other.kind, 'external'); assert.ok(!other.order_id);
  });
  await t.test('warehouse order: parcels are taken once; cancelling refunds and returns them', async () => {
    const p = await parcel(3, 2000); is(await send(A, 'POST', '/warehouse/qc-request', { parcel_id: p.parcel_id, types: ['photos'] }), 201);
    const x = await quoteFor({ parcel_ids: [p.parcel_id] }); const before = await balance();
    const two = await Promise.all(['W-1', 'W-2'].map((r) => send(A, 'POST', '/orders', orderOf(x, r), idem()))); const won = two.filter((r) => r.status === 201); assert.strictEqual(won.length, 1, JSON.stringify(two.map((r) => r.body)));
    const o = won[0].body; assert.deepStrictEqual(o.parcel_ids, [p.parcel_id]); assert.strictEqual(o.totals.items_ex_tax_minor, 0); assert.strictEqual(o.totals.handling_minor, 150 + x.o.customs_fees_minor); assert.strictEqual(await balance(), before - o.totals.payable_minor);
    const s = is(await send(A, 'POST', '/shipping/shipments', { order_id: o.order_id }, idem()), 201); const h = idem(); let c = is(await send(A, 'POST', `/orders/${o.order_id}/cancel`, { reason_code: 'customer_request' }, h), 201);
    if (c.cancellation.state === 'requested') { assert.strictEqual(await balance(), before - o.totals.payable_minor); is(await send(A, 'POST', `/sandbox/shipments/${s.shipment_id}/advance`), 409); const k = (await pool.query('SELECT id FROM partner_cancellation WHERE order_id = $1', [o.order_id])).rows[0]; await require('../src/partner/fulfilment').decideCancellation(k.id, { accept: true }); await api.tick(); c = is(await send(A, 'GET', `/orders/${o.order_id}`), 200); }
    assert.strictEqual(c.status.fulfillment, 'cancelled'); await api.tick(); await api.tick(); assert.strictEqual(await balance(), before, 'refunded exactly once'); assert.strictEqual(is(await send(A, 'GET', '/warehouse/inventory?tracking_number=YT300000001'), 200).data[0].state, 'stored'); assert.strictEqual(is(await send(A, 'GET', `/shipping/shipments/${s.shipment_id}`), 200).state, 'voided');
    // the freed parcel can be ordered again, on an invoice, which waits for KINAN
    const y = await quoteFor({ parcel_ids: [p.parcel_id] }); const inv = is(await send(A, 'POST', '/orders', orderOf(y, 'W-3', 'invoice'), idem()), 201); assert.strictEqual(inv.status.payment, 'pending'); is(await send(A, 'POST', '/shipping/shipments', { order_id: inv.order_id }, idem()), 409, 'ORDER_NOT_PAID'); assert.strictEqual(is(await send(A, 'POST', `/orders/${inv.order_id}/cancel`, { reason_code: 'customer_request' }, idem()), 201).status.fulfillment, 'cancelled'); assert.strictEqual(await balance(), before);
    const page = is(await send(A, 'GET', '/orders?limit=2'), 200); assert.strictEqual(page.data.length, 2); assert.strictEqual(is(await send(A, 'GET', `/orders?limit=2&cursor=${encodeURIComponent(page.next_cursor)}`), 200).data.length, 1);
    await assert.rejects(pool.query('UPDATE api_wallet_entries SET amount_minor = 1'), 'the ledger cannot be edited'); await assert.rejects(pool.query('DELETE FROM api_wallet_entries')); const w = is(await send(A, 'GET', '/wallet/transactions'), 200).data; assert.strictEqual(w.reduce((a, e) => a + e.amount_minor, 0), before);
  });
  await t.test('a destination without postal codes can be ordered', async () => {
    const dubai = { country: 'AE', city: 'Dubai' }; const x = await quoteFor({ items: [{ variant_id: variant.variant_id, quantity: 1 }] }, dubai); const o = is(await send(A, 'POST', '/orders', { ...orderOf(x, 'D-1'), shipping_address: { recipient: 'Test Recipient', line1: 'Example Road 1', ...dubai } }, idem()), 201); assert.strictEqual(o.ship_to.postal_code, null);
  });
  await t.test('reels: generated, isolated, player page with strict policy', async () => {
    const r = is(await send(A, 'POST', '/reels/generate', { product_id: product.product_id, captions: ['<script>alert(1)</script>'] }), 201); assert.ok(r.scenes.length >= 3); assert.strictEqual(is(await send(A, 'GET', '/reels'), 200).data.length, 1); assert.strictEqual(is(await send(B, 'GET', '/reels'), 200).data.length, 0); is(await send(A, 'GET', '/reels?source=kinan'), 200);
    const h = await fetch(`${base}/api/v1/player/${r.reel_id}`); const html = await h.text(); assert.strictEqual(h.status, 200); assert.ok(!html.includes('<script>alert')); assert.match(h.headers.get('content-security-policy'), /script-src 'nonce-/); assert.strictEqual((await fetch(`${base}/api/v1/player/rel_${'x'.repeat(20)}`)).status, 404);
  });
  await t.test('webhooks: verify, signed delivery, admin test, failure and replay', async () => {
    const got = []; let fail = false; let last;
    hooks.setLookup(async () => ['93.184.216.34']); hooks.setTransport(async (url, headers, body) => { last = { url, headers, body }; const b = JSON.parse(body); if (fail) return { status: 500, body: '' }; got.push(b); return { status: 200, body: JSON.stringify({ challenge: b.data?.challenge }) }; });
    is(await send(A, 'POST', '/webhooks', { url: 'http://127.0.0.1/x' }), 400); const w = is(await send(A, 'POST', '/webhooks', { url: 'https://hooks.example.com/kinan', events: ['warehouse.parcel_arrived'] }), 201); assert.match(w.signing_secret, /^whsec_/); assert.match(w.note, /\/webhooks\/.+\/verify/);
    assert.strictEqual(is(await send(A, 'POST', `/webhooks/${w.webhook_id}/verify`), 200).state, 'active'); assert.strictEqual((await send(B, 'DELETE', `/webhooks/${w.webhook_id}`)).status, 404);
    await parcel(4); await hooks.dispatch('sandbox'); const e = got.find((x) => x.type === 'warehouse.parcel_arrived' && !x.test); assert.ok(e, JSON.stringify(got)); const sig = Object.entries(last.headers).find(([k]) => /kinan-signature/i.test(k))[1]; const [, ts, v1] = sig.match(/t=(\d+),v1=([0-9a-f]+)/); assert.strictEqual(crypto.createHmac('sha256', w.signing_secret).update(`${ts}.${last.body}`).digest('hex'), v1);
    const S = require('../src/publicApi/services/webhooks'); const tried = await S.test(w.webhook_id, 'order.updated'); assert.ok(tried.ok); assert.ok(got.at(-1).test);
    await pool.query(`UPDATE partner_webhook_delivery SET state = 'dead'`); const queued = (await S.replayFailed({ environment: 'sandbox' })).queued; assert.ok(queued >= 1); got.length = 0; await hooks.dispatch('sandbox'); assert.strictEqual(got.length, queued);
    is(await send(A, 'GET', `/webhooks/${w.webhook_id}/deliveries`), 200); is(await send(A, 'POST', `/webhooks/${w.webhook_id}/replay`, { event_id: e.id }), 200); is(await send(A, 'DELETE', `/webhooks/${w.webhook_id}`), 200); assert.strictEqual(is(await send(A, 'GET', '/webhooks'), 200).data.length, 0);
  });
  await t.test('documentation, logs and admin panel', async () => {
    const d = await fetch(`${base}/api/docs`); assert.strictEqual(d.status, 200); assert.match(await d.text(), /swagger-ui/); assert.strictEqual((await fetch(`${base}/api/docs/ui/swagger-ui-bundle.js`)).status, 200); assert.strictEqual((await fetch(`${base}/api/docs/ui/..%2f..%2fpackage.json`)).status, 404);
    const token = require('../src/auth').createSession(admin).token; const adm = async (method, p, body) => { const r = await fetch(`${base}/api/admin/api-center${p}`, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
    assert.strictEqual((await fetch(`${base}/api/admin/api-center`)).status, 401); const all = await adm('GET', ''); assert.strictEqual(all.status, 200, JSON.stringify(all.body)); assert.ok(all.body.partners.length >= 3); assert.ok(!/key_hash|secret_enc/.test(JSON.stringify(all.body)));
    const logs = await adm('GET', '/logs?status=4xx&limit=20'); assert.strictEqual(logs.status, 200); assert.ok(logs.body.data.length > 5 && logs.body.data.every((l) => l.status >= 400 && l.status < 500)); const text = JSON.stringify((await pool.query('SELECT * FROM api_request_logs')).rows); for (const secret of [A.api_key, A.api_secret, 'Test Recipient', 'Example Street']) assert.ok(!text.includes(secret), `the log hides ${secret.slice(0, 8)}`);
    const st = await adm('GET', '/stats?days=1'); assert.ok(st.body.requests > 50 && st.body.slowest.length && st.body.top_partners[0].name === 'Shop A');
    for (const p of ['/shipping', '/webhooks', '/warehouse', '/endpoints']) assert.strictEqual((await adm('GET', p)).status, 200, p);
    const made = await adm('POST', '/partners', { name: 'From panel', markup_pct: 5 }); assert.strictEqual(made.status, 200, JSON.stringify(made.body)); const k = await adm('POST', `/partners/${made.body.id}/keys`, { environment: 'sandbox', ip_allowlist: '203.0.113.7' }); assert.ok(k.body.api_secret);
    const run = await adm('POST', '/try', { key_id: k.body.id, method: 'GET', path: '/api/v1/warehouse/addresses' }); assert.strictEqual(run.body.status, 200, JSON.stringify(run.body)); assert.ok(run.body.body.data.length); for (const bad of ['http://evil.example/', '/api/admin/users', '/api/v1/../admin/users']) assert.ok((await adm('POST', '/try', { key_id: k.body.id, method: 'GET', path: bad })).status >= 400, bad);
    assert.strictEqual((await adm('POST', `/partners/${made.body.id}/wallet`, { environment: 'sandbox', type: 'topup', amount_minor: 500, reference: 'BANK-1' })).status, 200); assert.strictEqual((await adm('POST', `/partners/${made.body.id}/wallet`, { environment: 'sandbox', type: 'topup', amount_minor: 500, reference: 'BANK-1' })).status, 409);
    const wh = await adm('POST', '/warehouses', { code: 'TR-IST', name: 'Istanbul', provider: 'sandbox', environment: 'sandbox', priority: 1, address: { recipient: 'KINAN', line1: 'Example 1', city: 'Istanbul', country: 'TR' } }); assert.strictEqual(wh.status, 200, JSON.stringify(wh.body)); assert.strictEqual(is(await send(A, 'GET', '/warehouse/addresses'), 200).data[0].code, 'TR-IST');
    assert.strictEqual((await adm('PUT', '/configs/pricing', { shipping_markup_pct: -1 })).status, 400); assert.strictEqual((await adm('PUT', '/configs/pricing', { shipping_markup_pct: 20 })).body.shipping_markup_pct, 20); assert.strictEqual((await adm('DELETE', `/partners/${made.body.id}`)).status, 200); assert.strictEqual((await send(k.body, 'GET', '/products')).status, 401);
  });
});

test('public API is off by default: nothing answers and the app routes are untouched', async () => {
  const saved = process.env.PUBLIC_API_ENABLED; delete process.env.PUBLIC_API_ENABLED;
  try { assert.strictEqual(await require('../src/publicApi').handle({ method: 'GET', headers: {} }, {}, '/api/v1/products', new URL('http://x/api/v1/products')), false); } finally { process.env.PUBLIC_API_ENABLED = saved; }
});
test('every route has a documented answer, a known scope and money operations are signed', () => {
  const { routes } = require('../src/publicApi/router'); const { SCOPES } = require('../src/publicApi/services/keys'); const d = require('../src/publicApi/openapi').build();
  for (const r of routes) { assert.ok(SCOPES.includes(r.scope), r.path); assert.ok(r.ok[1] === 'pdf' || d.components.schemas[r.ok[1]], `${r.path}: ${r.ok[1]}`); if (r.idem) assert.ok(r.signed, r.path); }
  for (const p of ['/orders', '/orders/:order_id/cancel', '/shipping/shipments', '/warehouse/consolidate', '/webhooks']) assert.ok(routes.find((r) => r.path === p && r.method === 'POST').signed, p);
});
