// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Carrier gateway (src/services/carriers): SFC primary / 4PX fallback, ASN, consolidated DDP order, signed warehouse
   webhooks with event-id idempotency. Part 1 — unit tests (no database, no network: fetch is stubbed).
   Part 2 — end to end on PostgreSQL in CARRIER_MOCK_MODE (KINAN_TEST_PG=1). All identifiers are fake test data. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'carriers-'));
for (const k of ['CARRIER_MOCK_MODE', 'CARRIER_MOCK_FAIL', 'SFC_APP_KEY', 'SFC_API_TOKEN', 'SFC_API_BASE_URL', 'FOURPX_APP_KEY', 'FOURPX_APP_SECRET', 'STRIPE_SECRET_KEY']) delete process.env[k];
Object.assign(process.env, { SFC_CUSTOMER_CODE: 'Y7422', UK_EORI_NUMBER: 'GB123456789000', WAREHOUSE_WEBHOOK_SECRET: 'whsec_test_only', ERP_FX_USD_GBP: '0.79' });

const AD = require('../src/services/shipping/carriers/adapters');
const GW = require('../src/services/shipping/carriers/carrierGateway');
const WH = require('../src/services/shipping/carriers/warehouseWebhook');
const quiet = { warn() {}, log() {}, error() {} };
WH.setLogger(quiet);
require('../src/workers/consolidationWorker').setLogger(quiet);
require('../src/services/money/ledgerService').setLogger(quiet);
require('../src/services/shipping/repackAndVolumetricEngine').setLogger(quiet);
const realWarn = console.warn;

const withEnv = async (vars, fn) => {
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  try { return await fn(); } finally { for (const [k, v] of Object.entries(prev)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};
const withFetch = async (impl, fn) => { const real = global.fetch; global.fetch = impl; try { return await fn(); } finally { global.fetch = real; } };
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });

const ADDR = { name: 'Alice Test', line1: '1 High Street', line2: 'Flat 2', city: 'London', postal_code: 'SW1A 1AA', country_code: 'GB', phone: '+44 7700 900123' };
const DDP = {
  reference: 'GRP-ABC123', customer_code: 'Y7422', service_code: 'SFC-EUR-PLUS', incoterm: 'DDP', receiver_tag: 'KINAN-Y7422 #GRP-ABC123',
  inbound_tracking_numbers: ['YT1', 'YT2'], vas: { removeSupplierPackaging: true, removeSupplierInvoices: true, packagingSku: 'PKG-KINAN-BOX-S', inserts: ['PKG-KINAN-CARD'] },
  recipient: { ...ADDR, email: null, state: null },
  customs: { destination_country: 'GB', uk_eori_number: 'GB123456789000', currency: 'GBP', total_value: '20.00', lines: [{ description: 'Mug', hs_code: '691200', qty: 2, unit_value: '10.00', currency: 'GBP', origin_country: 'CN' }] }
};

// ------------------------------------------------------------------ Part 1: unit tests ---------------------------

test('mock mode is the default; only an explicit false goes live', async () => {
  await withEnv({ CARRIER_MOCK_MODE: undefined }, () => { assert.strictEqual(AD.mode(), 'MOCK'); assert.strictEqual(AD.adapterFor('SFC').mock, true); });
  await withEnv({ CARRIER_MOCK_MODE: 'true' }, () => assert.strictEqual(AD.mode(), 'MOCK'));
  await withEnv({ CARRIER_MOCK_MODE: 'yes-please' }, () => assert.strictEqual(AD.mode(), 'MOCK'));
  await withEnv({ CARRIER_MOCK_MODE: 'false' }, () => { assert.strictEqual(AD.mode(), 'LIVE'); assert.strictEqual(AD.adapterFor('SFC'), AD.sfc); });
  assert.throws(() => AD.adapterFor('DHL'), { code: 'CARRIER_UNKNOWN' });
});

test('live adapters without keys fail as retryable "not configured", naming the missing variables, without calling out', async () => {
  let called = 0;
  await withFetch(async () => { called += 1; return reply({}); }, () => withEnv({ CARRIER_MOCK_MODE: 'false' }, async () => {
    await assert.rejects(AD.sfc.createDdpOrder(DDP), (e) => e.code === 'CARRIER_NOT_CONFIGURED' && e.retryable && /SFC_APP_KEY, SFC_API_TOKEN, SFC_API_BASE_URL/.test(e.message));
    await assert.rejects(AD.fourpx.submitAsn({ items: [] }), (e) => e.code === 'CARRIER_NOT_CONFIGURED' && e.retryable && /FOURPX_APP_KEY, FOURPX_APP_SECRET/.test(e.message));
  }));
  assert.strictEqual(called, 0);
});

test('SFC live request carries VAS, customs and auth headers; errors are classified for the fallback', async () => {
  const env = { CARRIER_MOCK_MODE: 'false', SFC_APP_KEY: 'app/key', SFC_API_TOKEN: 'tok', SFC_API_BASE_URL: 'https://sfc.sandbox.invalid/api/' };
  let seen;
  await withEnv(env, () => withFetch(async (url, o) => { seen = { url: String(url), headers: o.headers, body: JSON.parse(o.body) }; return reply({ success: true, data: { orderCode: 'SFC-ORD-9' } }); }, async () => {
    const r = await AD.sfc.createDdpOrder(DDP);
    assert.strictEqual(r.reference, 'SFC-ORD-9');
  }));
  assert.strictEqual(seen.url, 'https://sfc.sandbox.invalid/api/consolidation/order/create');
  assert.deepStrictEqual([seen.headers.appKey, seen.headers.token, seen.headers.userId], ['app%2Fkey', 'tok', 'Y7422']);
  assert.deepStrictEqual(seen.body.inboundTrackingNumbers, ['YT1', 'YT2']);
  assert.deepStrictEqual([seen.body.valueAddedServices.removeSupplierPackaging, seen.body.valueAddedServices.removeSupplierInvoices, seen.body.valueAddedServices.packagingSku], [true, true, 'PKG-KINAN-BOX-S']);
  assert.deepStrictEqual([seen.body.incoterm, seen.body.customs.eori, seen.body.customs.items[0].hsCode, seen.body.recipient.postcode], ['DDP', 'GB123456789000', '691200', 'SW1A 1AA']);
  await withEnv(env, async () => {
    await withFetch(async () => reply({}, 503), () => assert.rejects(AD.sfc.createDdpOrder(DDP), (e) => e.retryable && e.code === 'CARRIER_UNAVAILABLE'));
    await withFetch(async () => { throw new Error('ECONNRESET'); }, () => assert.rejects(AD.sfc.createDdpOrder(DDP), (e) => e.retryable && e.code === 'CARRIER_UNREACHABLE'));
    await withFetch(async () => reply({ message: 'bad postcode' }, 400), () => assert.rejects(AD.sfc.createDdpOrder(DDP), (e) => !e.retryable && e.code === 'CARRIER_REJECTED'));
    await withFetch(async () => reply({ success: false, message: 'duplicate reference' }), () => assert.rejects(AD.sfc.createDdpOrder(DDP), (e) => !e.retryable && /duplicate reference/.test(e.message)));
  });
});

test('4PX live request is signed (MD5 over parameters, body and secret) and maps DDP fields', async () => {
  let seen;
  await withEnv({ CARRIER_MOCK_MODE: 'false', FOURPX_APP_KEY: 'k4', FOURPX_APP_SECRET: 's4' }, () => withFetch(async (url, o) => { seen = { url: new URL(String(url)), body: o.body }; return reply({ result: '1', data: { ds_consignment_no: '4PX-77' } }); }, async () => {
    assert.strictEqual((await AD.fourpx.createDdpOrder(DDP)).reference, '4PX-77');
  }));
  const q = Object.fromEntries(seen.url.searchParams);
  const expect = crypto.createHash('md5').update(`app_keyk4formatjsonmethod${q.method}timestamp${q.timestamp}v1.0${seen.body}s4`).digest('hex');
  assert.deepStrictEqual([q.method, q.app_key, q.sign], ['ds.xms.order.create', 'k4', expect]);
  const b = JSON.parse(seen.body);
  assert.deepStrictEqual([b.duty_type, b.inbound_logistics_no.length, b.value_added_services.remove_invoices, b.customs_info.eori_no], ['P', 2, true, 'GB123456789000']);
});

test('customs identifiers: EORI for GB, IOSS for the EU, none elsewhere; missing or malformed → refused', () => {
  const env = { UK_EORI_NUMBER: 'gb123456789000', EU_IOSS_NUMBER: 'IM2760000001' };
  assert.deepStrictEqual(GW.customsIdsFor('GB', env), { uk_eori_number: 'GB123456789000' });
  assert.deepStrictEqual(GW.customsIdsFor('fr', env), { eu_ioss_number: 'IM2760000001' });
  assert.deepStrictEqual(GW.customsIdsFor('US', env), {});
  assert.deepStrictEqual(GW.customsIdsFor('NO', env), {}); // not in the EU
  assert.throws(() => GW.customsIdsFor('GB', {}), { code: 'CARRIER_CUSTOMS_ID_MISSING' });
  assert.throws(() => GW.customsIdsFor('DE', { EU_IOSS_NUMBER: 'IM12' }), { code: 'CARRIER_CUSTOMS_ID_INVALID' });
});

test('DDP order builder: VAS, every inbound tracking number, HS codes, declared values, recipient', () => {
  const group = { group_code: 'GRP-ABC123', destination_country: 'GB' };
  const orders = [
    { id: 'ord_a1', currency: 'gbp', shipping_address: ADDR, lines: [{ listing_id: 'l1', title: 'Ceramic mug 陶瓷', price: 10, qty: 2 }] },
    { id: 'ord_b2', currency: 'GBP', shipping_address: { ...ADDR, phone: '07700 900123' }, lines: [{ listing_id: 'l2', title: 'Scarf', price: '7.5', qty: 1, hs_code: '6214.30' }] }
  ];
  const table = { home: ['3924.90'], other: ['3926.90'] };
  const listing = { l1: { category: 'home' }, l2: { category: 'women' } };
  const o = GW.buildDdpOrder({ group, parcels: [{ cn_tracking_no: 'YT1' }, { cn_tracking_no: 'YT2' }], orders, serviceCode: 'SFC-EUR-PLUS', packagingSku: 'PKG-KINAN-BAG-M', inserts: ['PKG-KINAN-CARD'],
    customerCode: 'Y7422', customsIds: { uk_eori_number: 'GB123456789000' }, resolveLine: (l) => ({ hs_code: GW.hsCodeOf(l, listing[l.listing_id], table) }), email: 'a@example.test' });
  assert.deepStrictEqual(o.vas, { removeSupplierPackaging: true, removeSupplierInvoices: true, packagingSku: 'PKG-KINAN-BAG-M', inserts: ['PKG-KINAN-CARD'] });
  assert.deepStrictEqual(o.inbound_tracking_numbers, ['YT1', 'YT2']);
  assert.deepStrictEqual([o.incoterm, o.receiver_tag, o.customer_code], ['DDP', 'KINAN-Y7422 #GRP-ABC123', 'Y7422']);
  assert.deepStrictEqual(o.customs.lines.map((l) => [l.description, l.hs_code, l.qty, l.unit_value, l.currency, l.origin_country]), [['Ceramic mug', '392490', 2, '10.00', 'GBP', 'CN'], ['Scarf', '621430', 1, '7.50', 'GBP', 'CN']]);
  assert.deepStrictEqual([o.customs.total_value, o.customs.uk_eori_number, o.recipient.name, o.recipient.email], ['27.50', 'GB123456789000', 'Alice Test', 'a@example.test']);
  assert.strictEqual(GW.summaryOf(o).recipient, undefined); // recipient never stored in carrier_requests
  assert.throws(() => GW.buildDdpOrder({ group, parcels: [{ cn_tracking_no: 'YT1' }], orders: [{ ...orders[0], currency: 'USD' }, orders[1]], resolveLine: () => ({ hs_code: '392690' }) }), { code: 'CARRIER_MIXED_CURRENCY' });
  assert.throws(() => GW.buildDdpOrder({ group, parcels: [{ cn_tracking_no: 'YT1' }], orders: [{ ...orders[0], shipping_address: { ...ADDR, phone: '' } }], resolveLine: () => ({ hs_code: '392690' }) }), { code: 'CARRIER_RECIPIENT_INCOMPLETE' });
  assert.throws(() => GW.buildDdpOrder({ group: { ...group, destination_country: 'FR' }, parcels: [{ cn_tracking_no: 'YT1' }], orders: [orders[0]], resolveLine: () => ({ hs_code: '392690' }) }), { code: 'CARRIER_DESTINATION_MISMATCH' });
  assert.throws(() => GW.hsCodeOf({ hs_code: '12' }, null), { code: 'CARRIER_BAD_HS_CODE' });
});

test('webhook signature: HMAC-SHA256 over timestamp.body, constant-time, 5-minute window', () => {
  const body = '{"event_id":"evt_000001"}';
  const now = 1_800_000_000_000;
  const h = WH.signWarehouseWebhook(body, 's3cret', now / 1000);
  assert.match(h['x-kinan-signature'], /^sha256=[0-9a-f]{64}$/);
  assert.deepStrictEqual(WH.verifyWarehouseSignature(body, h, { secret: 's3cret', now }), { ok: true });
  assert.strictEqual(WH.verifyWarehouseSignature(`${body} `, h, { secret: 's3cret', now }).reason, 'bad_signature');
  assert.strictEqual(WH.verifyWarehouseSignature(body, h, { secret: 'other', now }).reason, 'bad_signature');
  assert.strictEqual(WH.verifyWarehouseSignature(body, h, { secret: 's3cret', now: now + 301e3 }).reason, 'stale_timestamp');
  assert.strictEqual(WH.verifyWarehouseSignature(body, {}, { secret: 's3cret', now }).reason, 'missing_signature');
  assert.strictEqual(WH.verifyWarehouseSignature(body, h, { secret: '', now }).reason, 'not_configured');
  assert.deepStrictEqual(WH.validate({ event_id: 'x', event_type: 'NOPE', carrier: 'DHL' }), ['event_id', 'event_type', 'carrier']);
  assert.deepStrictEqual(WH.validate({ event_id: 'evt_000001', event_type: 'PACKAGE_DISPATCHED', carrier: 'SFC', data: { group_code: 'GRP-ABC123', tracking_no: 'SFC123456', weight_kg: 1, l_cm: 1, w_cm: 1, h_cm: 0 } }), ['data.h_cm']);
});

test('webhook answers 503 while the ERP is disabled (nothing processed)', async () => {
  await withEnv({ ERP_ENABLED: undefined }, async () => {
    const r = await WH.handleWarehouseWebhook('{}', {});
    assert.deepStrictEqual([r.status, r.body.error], [503, 'erp_disabled']);
  });
});

test('shop updates: timeline on arrival, one shipment + shipped status + customer notice per order, idempotent', () => {
  const db = require('../src/db');
  for (const id of ['ord_s00000000000001', 'ord_s00000000000002']) db.orders.insert({ id, buyer_id: 'usr_none', status: 'paid', lines: [], timeline: [], shipping_address: ADDR, total: 10, currency: 'gbp' });
  WH.shopUpdates.parcelArrived('ord_s00000000000001', { cnTrackingNo: 'YT9', groupCode: 'GRP-ABC123' });
  WH.shopUpdates.parcelArrived('ord_s00000000000001', { cnTrackingNo: 'YT9', groupCode: 'GRP-ABC123' });
  assert.strictEqual(db.orders.get('ord_s00000000000001').timeline.filter((t) => t.event === 'arrived_warehouse').length, 1);
  const ids = ['ord_s00000000000001', 'ord_s00000000000002'];
  WH.shopUpdates.shipped(ids, { carrier: 'SFC', trackingNo: 'SFCGB000001', groupCode: 'GRP-ABC123' });
  WH.shopUpdates.shipped(ids, { carrier: 'SFC', trackingNo: 'SFCGB000001', groupCode: 'GRP-ABC123' });
  const ships = db.shipments.all((s) => s.tracking === 'SFCGB000001');
  assert.strictEqual(ships.length, 1);
  assert.deepStrictEqual(ships[0].order_ids, ids);
  for (const id of ids) {
    const o = db.orders.get(id);
    assert.deepStrictEqual([o.status, o.shipment_id, o.timeline.filter((t) => t.event === 'shipped').length], ['shipped', ships[0].id, 1]);
  }
});

// ------------------------------------------------------------------ Part 2: PostgreSQL, mock mode, end to end -----

test('carrier gateway end to end on PostgreSQL (mock mode)', { skip: process.env.KINAN_TEST_PG !== '1' && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_carrier_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 8, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  const L = require('../src/services/money/ledgerService');
  const A = require('../src/services/shipping/autoConsolidationService');
  const W = require('../src/workers/consolidationWorker');
  const G = require('../src/erp/consolidation');
  const prev = process.env.ERP_ENABLED; process.env.ERP_ENABLED = '1'; erp.setPool(pool);
  console.warn = () => {};
  t.after(async () => { console.warn = realWarn; if (prev === undefined) delete process.env.ERP_ENABLED; else process.env.ERP_ENABLED = prev; await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end(); });
  await erp.ensureSchema();
  for (const [carrier, service, base, perKg] of [['SFC', 'SFC-EUR-PLUS', 3.2, 9.5], ['4PX', '4PX-GB-DDP', 3.6, 10.2]]) {
    await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd, repack_fee_per_parcel_usd, consolidation_box_fee_usd)
                      VALUES ($1, $2, 'GB', $3, $4, 0.5, 1.0)`, [carrier, service, base, perKg]);
  }
  for (const [sku, l, w, h, max, cost] of [['PKG-KINAN-BAG-M', 35, 25, 0, 2, 0.15], ['PKG-KINAN-BOX-S', 25, 20, 10, 5, 0.45], ['PKG-KINAN-BOX-L', 40, 30, 20, 15, 0.9],
    ['PKG-KINAN-CARD', 15, 10, 0, 0.01, 0.05], ['PKG-KINAN-STICKER', 5, 5, 0, 0.01, 0.02]]) {
    await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                      VALUES ($1, 'SFC-Y7422', $2, $3, $4, $5, $6, 500, 100)`, [sku, l, w, h, max, cost]);
  }
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const count = async (sql, p) => Number((await one(sql, p)).n);
  const t0 = new Date('2026-12-10T09:00:00Z');
  const at = (h) => new Date(t0.getTime() + h * 3600e3);
  let seq = 0;
  const deliver = (type, carrier, data, { now = at(0), eventId = `evt_${type.toLowerCase()}_${(seq += 1)}`, secret = 'whsec_test_only', extra = {} } = {}) => {
    const raw = JSON.stringify({ event_id: eventId, event_type: type, carrier, occurred_at: now.toISOString(), data });
    return WH.handleWarehouseWebhook(raw, WH.signWarehouseWebhook(raw, secret, Math.floor(now.getTime() / 1000)), { now, shop, notify: async () => {}, ...extra });
  };
  const shopCalls = [];
  const shop = { parcelArrived: (id, x) => shopCalls.push(['arrived', id, x.cnTrackingNo]), shipped: (ids, x) => shopCalls.push(['shipped', ids, x.trackingNo, x.carrier]) };
  const orders = new Map();
  const deps = { getOrder: (id) => orders.get(id), getListing: () => ({ category: 'home' }), getEmail: () => null, categoryTable: () => ({ home: ['3924.90'], other: ['3926.90'] }) };
  const settled = (amount, fee) => ({ source: 'stripe', balance_transaction_id: `txn_${amount}`, gross_pence: BigInt(amount), fee_pence: BigInt(fee), net_pence: BigInt(amount - fee) });
  const ledgerRows = () => count('SELECT count(*) AS n FROM ledger_entries');
  AD.mock.reset();

  const orderA = { id: 'ord_ca00000000000001', buyer_id: 'usr_alice', currency: 'GBP', shipping_address: ADDR, lines: [{ listing_id: 'lst_1', seller_id: 'sel_1', title: 'Ceramic mug', price: 20, qty: 1, weight_kg: 0.4 }] };
  const orderB = { id: 'ord_cb00000000000002', buyer_id: 'usr_alice', currency: 'GBP', shipping_address: { ...ADDR, phone: '07700 900123' }, lines: [{ listing_id: 'lst_2', seller_id: 'sel_2', title: 'Tea towel', price: 7.5, qty: 2, weight_kg: 0.1 }] };
  let grp;

  await t.test('two paid orders join one group; ASNs pre-register both domestic parcels under Y7422 (pinned to SFC)', async () => {
    for (const [o, goods, ship, fee] of [[orderA, '20.00', '8.99', 64], [orderB, '15.00', '3.50', 47]]) {
      orders.set(o.id, o);
      await erp.tx((c) => L.postCustomerOrderPaid(c, { order_id: o.id, payment_intent_id: `pi_${o.id}`, currency: 'GBP', goods_amount: goods, shipping_amount: ship, settlement: settled(Math.round((Number(goods) + Number(ship)) * 100), fee) }));
    }
    grp = await A.assignOrderToConsolidationGroup(orderA, { now: t0 });
    assert.strictEqual((await A.assignOrderToConsolidationGroup(orderB, { now: at(3) })).mode, 'MERGED');
    const a = await GW.submitAdvanceShippingNotice({ orderId: orderA.id, cnTrackingNo: 'YT_CA_0001', supplierPlatform: 'TAOBAO', cogsCnh: 50, items: [{ description: 'Ceramic mug', qty: 1 }] });
    const b = await GW.submitAdvanceShippingNotice({ orderId: orderB.id, cnTrackingNo: 'YT_CB_0001', supplierPlatform: '1688', cogsCnh: 30 });
    assert.deepStrictEqual([a.mode, a.carrier, a.receiver_tag, a.duplicate], ['MOCK', 'SFC', `KINAN-Y7422 #${grp.group_code}`, false]);
    assert.match(a.carrier_reference, /^MOCK-SFC-ASN-[0-9A-F]{12}$/);
    assert.strictEqual(b.carrier, 'SFC');
    const again = await GW.submitAdvanceShippingNotice({ orderId: orderA.id, cnTrackingNo: 'YT_CA_0001', supplierPlatform: 'TAOBAO', cogsCnh: 50 });
    assert.deepStrictEqual([again.duplicate, again.carrier_reference], [true, a.carrier_reference]);
    const asns = AD.mock.calls.filter((c) => c.kind === 'ASN');
    assert.strictEqual(asns.length, 2); // the repeat did not call the carrier
    assert.deepStrictEqual([asns[0].payload.customer_code, asns[0].payload.reference, asns[0].payload.cn_tracking_no], ['Y7422', grp.group_code, 'YT_CA_0001']);
    assert.strictEqual(await count("SELECT count(*) AS n FROM inbound_supplier_parcels WHERE consolidation_group_id = $1 AND status = 'IN_TRANSIT_CN'", [grp.group_id]), 2);
  });

  await t.test('PARCEL_ARRIVED webhooks: bad signature refused, duplicates ignored, customer timeline updated once', async () => {
    const forged = await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CA_0001', weight_kg: 0.45, l_cm: 20, w_cm: 15, h_cm: 8 }, { now: at(5), secret: 'wrong' });
    assert.deepStrictEqual([forged.status, forged.body.error], [401, 'invalid_signature']);
    const first = await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CA_0001', weight_kg: 0.45, l_cm: 20, w_cm: 15, h_cm: 8 }, { now: at(5), eventId: 'evt_arr_A' });
    assert.deepStrictEqual([first.status, first.body.duplicate], [200, false]);
    const dup = await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CA_0001', weight_kg: 0.45, l_cm: 20, w_cm: 15, h_cm: 8 }, { now: at(5), eventId: 'evt_arr_A' });
    assert.deepStrictEqual([dup.status, dup.body.duplicate], [200, true]);
    // The same parcel scanned again under a new event id: counted once, customer not told twice.
    assert.strictEqual((await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CA_0001', weight_kg: 0.45, l_cm: 20, w_cm: 15, h_cm: 8 }, { now: at(6) })).status, 200);
    assert.strictEqual((await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CB_0001', weight_kg: 0.25, l_cm: 15, w_cm: 10, h_cm: 5 }, { now: at(16) })).status, 200);
    const g = await one('SELECT status, arrived_parcel_count FROM consolidation_groups WHERE id = $1', [grp.group_id]);
    assert.deepStrictEqual(g, { status: 'COLLECTING', arrived_parcel_count: 2 });
    assert.deepStrictEqual(shopCalls, [['arrived', orderA.id, 'YT_CA_0001'], ['arrived', orderB.id, 'YT_CB_0001']]);
    const stale = await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CB_0001', weight_kg: 0.25, l_cm: 15, w_cm: 10, h_cm: 5 }, { now: at(16), extra: { now: at(17) } });
    assert.strictEqual(stale.status, 401); // signed for 16:00, delivered an hour later
  });

  await t.test('dispatch refused before release; after release one DDP order: both tracking numbers, VAS, customs, recipient', async () => {
    await assert.rejects(GW.dispatchConsolidatedDdpOrder(grp.group_id, { deps }), { code: 'ERP_GROUP_NOT_READY' });
    await W.runOnce({ now: at(18.25), notify: async () => {} });
    // SFC down: the group is pinned to SFC (parcels are in its warehouse), so no fallback — the request is FAILED and can be retried.
    AD.mock.failNext('SFC');
    await assert.rejects(GW.dispatchConsolidatedDdpOrder(grp.group_id, { deps }), (e) => e.code === 'CARRIER_UNAVAILABLE' && e.details.attempts.length === 1 && e.details.attempts[0].carrier === 'SFC');
    assert.strictEqual((await one('SELECT status FROM carrier_requests WHERE idempotency_key = $1', [`ddp:MOCK:${grp.group_id}`])).status, 'FAILED');
    const r = await GW.dispatchConsolidatedDdpOrder(grp.group_id, { deps });
    assert.deepStrictEqual([r.carrier, r.service_code, r.fell_back, r.duplicate], ['SFC', 'SFC-EUR-PLUS', false, false]);
    assert.match(r.carrier_reference, /^MOCK-SFC-ORD-[0-9A-F]{12}$/);
    const sent = AD.mock.calls.filter((c) => c.kind === 'DDP_ORDER');
    assert.strictEqual(sent.length, 1);
    const o = sent[0].payload;
    assert.deepStrictEqual(o.inbound_tracking_numbers, ['YT_CA_0001', 'YT_CB_0001']);
    assert.deepStrictEqual([o.vas.removeSupplierPackaging, o.vas.removeSupplierInvoices, o.vas.packagingSku, o.vas.inserts], [true, true, 'PKG-KINAN-BOX-S', ['PKG-KINAN-CARD', 'PKG-KINAN-STICKER']]);
    assert.deepStrictEqual([o.incoterm, o.customer_code, o.customs.uk_eori_number, o.customs.eu_ioss_number, o.customs.currency, o.customs.total_value], ['DDP', 'Y7422', 'GB123456789000', undefined, 'GBP', '35.00']);
    assert.deepStrictEqual(o.customs.lines.map((l) => [l.hs_code, l.qty, l.unit_value]), [['392490', 1, '20.00'], ['392490', 2, '7.50']]);
    assert.deepStrictEqual([o.recipient.name, o.recipient.postal_code, o.recipient.country_code], ['Alice Test', 'SW1A 1AA', 'GB']);
    const row = await one('SELECT status, attempts, carrier_code, mode, request_summary FROM carrier_requests WHERE idempotency_key = $1', [`ddp:MOCK:${grp.group_id}`]);
    assert.deepStrictEqual([row.status, row.attempts, row.carrier_code, row.mode], ['ACCEPTED', 2, 'SFC', 'MOCK']);
    assert.strictEqual(JSON.stringify(row.request_summary).includes('High Street'), false); // no recipient stored
    const again = await GW.dispatchConsolidatedDdpOrder(grp.group_id, { deps });
    assert.deepStrictEqual([again.duplicate, again.carrier_reference], [true, r.carrier_reference]);
    assert.strictEqual(AD.mock.calls.filter((c) => c.kind === 'DDP_ORDER').length, 1);
  });

  await t.test('PACKAGE_DISPATCHED: ledger posted once (allocation, margin, logistics), stock consumed, customers told once', async () => {
    const before = await ledgerRows();
    const data = { group_code: grp.group_code, tracking_no: 'SFCGB0000001', carrier_order_id: 'SFC-WH-1', weight_kg: 0.88, l_cm: 25, w_cm: 20, h_cm: 10 };
    const bad = await deliver('PACKAGE_DISPATCHED', '4PX', data, { now: at(30) });
    assert.deepStrictEqual([bad.status, bad.body.error], [409, 'CARRIER_MISMATCH']); // ordered with SFC
    assert.strictEqual(await ledgerRows(), before);
    const first = await deliver('PACKAGE_DISPATCHED', 'SFC', data, { now: at(30), eventId: 'evt_dsp_1' });
    assert.deepStrictEqual([first.status, first.body.duplicate, first.body.group_code], [200, false, grp.group_code]);
    const after = await ledgerRows();
    assert.ok(after > before);
    // Re-delivered event id, then the same dispatch under a new id: nothing more is posted, nobody is told twice.
    assert.deepStrictEqual((await deliver('PACKAGE_DISPATCHED', 'SFC', data, { now: at(31), eventId: 'evt_dsp_1' })).body, { ok: true, duplicate: true });
    assert.strictEqual((await deliver('PACKAGE_DISPATCHED', 'SFC', data, { now: at(31), eventId: 'evt_dsp_1_resent' })).status, 200);
    const [x, y] = await Promise.all([deliver('PACKAGE_DISPATCHED', 'SFC', data, { now: at(32), eventId: 'evt_dsp_race' }), deliver('PACKAGE_DISPATCHED', 'SFC', data, { now: at(32), eventId: 'evt_dsp_race' })]);
    assert.deepStrictEqual([x.status, y.status, [x.body.duplicate, y.body.duplicate].filter(Boolean).length], [200, 200, 1]);
    assert.strictEqual(await ledgerRows(), after);
    assert.deepStrictEqual(shopCalls.filter((c) => c[0] === 'shipped'), [['shipped', [orderA.id, orderB.id], 'SFCGB0000001', 'SFC']]);

    const g = await one('SELECT status FROM consolidation_groups WHERE id = $1', [grp.group_id]);
    const p = await one('SELECT carrier_code, service_code, packaging_sku, carrier_order_id, international_tracking_no, total_logistics_cost_gbp FROM outbound_packages WHERE consolidation_group_id = $1', [grp.group_id]);
    assert.strictEqual(g.status, 'DISPATCHED');
    assert.deepStrictEqual([p.carrier_code, p.service_code, p.packaging_sku, p.carrier_order_id, p.international_tracking_no], ['SFC', 'SFC-EUR-PLUS', 'PKG-KINAN-BOX-S', 'SFC-WH-1', 'SFCGB0000001']);
    const accounts = (await pool.query('SELECT DISTINCT account_code FROM ledger_entries WHERE consolidation_group_id = $1 ORDER BY 1', [grp.group_id])).rows.map((r) => r.account_code);
    for (const acc of ['SHIPPING_COLLECTED', 'SHIPPING_COST_RECOVERY', 'SHIPPING_MARGIN', 'SHIPPING_EXPENSE_DDP', 'CARRIER_PREPAID_USD']) assert.ok(accounts.includes(acc), acc);
    assert.strictEqual((await one(`SELECT SUM(CASE WHEN entry_type = 'DEBIT' THEN amount_gbp ELSE -amount_gbp END)::text AS s FROM ledger_entries`)).s, '0.00');
    const alloc = (await pool.query('SELECT allocated_logistics_cost_gbp::text AS a FROM order_logistics WHERE consolidation_group_id = $1 ORDER BY order_id', [grp.group_id])).rows.map((r) => r.a);
    assert.strictEqual(alloc.reduce((s, v) => s + Math.round(Number(v) * 100), 0), Math.round(Number(p.total_logistics_cost_gbp) * 100));
    const stock = (await pool.query("SELECT sku, stock_qty FROM packaging_materials_inventory WHERE sku IN ('PKG-KINAN-BOX-S', 'PKG-KINAN-CARD') ORDER BY sku")).rows;
    assert.deepStrictEqual(stock.map((s) => s.stock_qty), [499, 499]);
    assert.strictEqual(await count('SELECT count(*) AS n FROM warehouse_webhook_events'), 6);
  });

  await t.test('an unpinned group falls back from SFC to 4PX when SFC is down', async () => {
    const bob = { id: 'ord_cc00000000000003', buyer_id: 'usr_bob', currency: 'GBP', shipping_address: { ...ADDR, name: 'Bob Test', line1: '5 Bob Lane', phone: '+44 7700 900555' }, lines: [{ listing_id: 'lst_3', title: 'Lamp', price: 12, qty: 1, weight_kg: 1 }] };
    orders.set(bob.id, bob);
    const g = await A.assignOrderToConsolidationGroup(bob, { now: t0, shippingPaidGbp: '0' });
    await erp.tx((c) => G.registerParcel(c, { orderId: bob.id, cnTrackingNo: 'YT_CC_0001', supplierPlatform: 'TAOWORLD', cogsCnh: 40 })); // no ASN → not pinned
    assert.strictEqual((await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CC_0001', weight_kg: 1.1, l_cm: 22, w_cm: 18, h_cm: 9 }, { now: at(2) })).status, 200);
    await W.runOnce({ now: at(13), notify: async () => {} });
    AD.mock.failNext('SFC');
    const r = await GW.dispatchConsolidatedDdpOrder(g.group_id, { deps });
    assert.deepStrictEqual([r.carrier, r.service_code, r.fell_back, r.attempts.map((x) => x.carrier)], ['4PX', '4PX-GB-DDP', true, ['SFC']]);
    assert.match(r.carrier_reference, /^MOCK-4PX-ORD-/);
    // A rejection (not an outage) does not fall back.
    const carol = { id: 'ord_cd00000000000004', buyer_id: 'usr_carol', currency: 'GBP', shipping_address: { ...ADDR, name: 'Carol Test', line1: '8 Carol Way', phone: '+44 7700 900888' }, lines: [{ listing_id: 'lst_4', title: 'Cup', price: 6, qty: 1 }] };
    orders.set(carol.id, carol);
    const g2 = await A.assignOrderToConsolidationGroup(carol, { now: t0, shippingPaidGbp: '0' });
    await erp.tx((c) => G.registerParcel(c, { orderId: carol.id, cnTrackingNo: 'YT_CD_0001', supplierPlatform: 'TAOBAO', cogsCnh: 10 }));
    await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CD_0001', weight_kg: 0.3, l_cm: 10, w_cm: 10, h_cm: 5 }, { now: at(2) });
    await W.runOnce({ now: at(13), notify: async () => {} });
    AD.mock.failNext('SFC', { retryable: false });
    await assert.rejects(GW.dispatchConsolidatedDdpOrder(g2.group_id, { deps }), (e) => e.code === 'CARRIER_REJECTED' && e.details.attempts.length === 1);
  });

  await t.test('a mock order never counts in live mode: a live dispatch event for it is refused', async () => {
    const g = await one("SELECT group_code FROM consolidation_groups WHERE customer_id = 'usr_bob'");
    await withEnv({ CARRIER_MOCK_MODE: 'false' }, async () => {
      const r = await deliver('PACKAGE_DISPATCHED', '4PX', { group_code: g.group_code, tracking_no: '4PXGB000001', weight_kg: 1.3, l_cm: 25, w_cm: 20, h_cm: 10 }, { now: at(30) });
      assert.deepStrictEqual([r.status, r.body.error], [409, 'CARRIER_NO_ORDER']);
    });
  });

  await t.test('EU destination without EU_IOSS_NUMBER: nothing is sent', async () => {
    const fr = { id: 'ord_ce00000000000005', buyer_id: 'usr_dora', currency: 'GBP', shipping_address: { ...ADDR, name: 'Dora Test', line1: '2 Rue Test', city: 'Paris', postal_code: '75001', country_code: 'FR', phone: '+33 6 00 00 00 01' }, lines: [{ listing_id: 'lst_5', title: 'Bag', price: 9, qty: 1 }] };
    orders.set(fr.id, fr);
    await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd) VALUES ('SFC', 'SFC-EUR-PLUS', 'FR', 3.5, 9.9)`);
    const g = await A.assignOrderToConsolidationGroup(fr, { now: t0, shippingPaidGbp: '0' });
    await erp.tx((c) => G.registerParcel(c, { orderId: fr.id, cnTrackingNo: 'YT_CE_0001', supplierPlatform: '1688', cogsCnh: 10 }));
    await deliver('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_CE_0001', weight_kg: 0.3, l_cm: 10, w_cm: 10, h_cm: 5 }, { now: at(2) });
    await W.runOnce({ now: at(13), notify: async () => {} });
    const calls = AD.mock.calls.length;
    await withEnv({ EU_IOSS_NUMBER: undefined }, () => assert.rejects(GW.dispatchConsolidatedDdpOrder(g.group_id, { deps }), { code: 'CARRIER_CUSTOMS_ID_MISSING' }));
    assert.strictEqual(AD.mock.calls.length, calls);
    assert.strictEqual(await count('SELECT count(*) AS n FROM carrier_requests WHERE consolidation_group_id = $1', [g.group_id]), 0);
    await withEnv({ EU_IOSS_NUMBER: 'IM2500000001' }, async () => {
      const r = await GW.dispatchConsolidatedDdpOrder(g.group_id, { deps });
      assert.strictEqual(AD.mock.calls.at(-1).payload.customs.eu_ioss_number, 'IM2500000001');
      assert.strictEqual(r.carrier, 'SFC');
    });
  });
});
