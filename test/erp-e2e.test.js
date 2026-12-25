// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* End-to-end ERP simulation through the real HTTP server (KINAN_TEST_PG=1):
     customer checkout (2 separate orders) → Stripe webhook (ERP hook, Stripe API mocked) → WorldFirst CNH funding and
     supplier purchases → SFC Y7422 ASN + parcel arrival webhooks → auto-consolidation + KINAN branded repack →
     DDP dispatch → dispatch / delivery webhooks → profitability → RMA (store credit, damaged item) → admin dashboard.
   Payments run in the shop's demo mode, carriers in CARRIER_MOCK_MODE, Stripe is never called. Fake data only. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const os = require('os');
const fs = require('fs');
const path = require('path');

const PG = process.env.KINAN_TEST_PG === '1';
if (PG) {
  process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'erp-e2e-'));
  for (const k of ['STRIPE_SECRET_KEY', 'CARRIER_MOCK_MODE', 'ERP_RMA_CARD_REFUNDS', 'DATABASE_URL']) delete process.env[k];
  Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', SALE_CURRENCY: 'gbp',
    WAREHOUSE_WEBHOOK_SECRET: 'whsec_e2e_only', UK_EORI_NUMBER: 'GB123456789000', ERP_FX_USD_GBP: '0.79', SFC_CUSTOMER_CODE: 'Y7422' });
}

test('ERP end to end: checkout → Stripe → WorldFirst → SFC → consolidation → DDP → profit → RMA', { skip: !PG && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const { Pool } = require('pg');
  const schema = `erp_e2e_${crypto.randomBytes(4).toString('hex')}`;
  const conn = { user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' };
  const admin = new Pool({ ...conn, max: 1 });
  await admin.query(`CREATE SCHEMA ${schema}`);
  const pool = new Pool({ ...conn, max: 8, options: `-c search_path=${schema}` });
  const erp = require('../src/erp/pg');
  process.env.ERP_ENABLED = '1'; erp.setPool(pool);
  const quiet = { warn() {}, log() {}, error() {} };
  for (const m of ['../src/services/money/ledgerService', '../src/services/shipping/repackAndVolumetricEngine', '../src/services/shipping/carriers/warehouseWebhook', '../src/services/orders/rmaService', '../src/workers/consolidationWorker']) require(m).setLogger(quiet);
  const auth = require('../src/auth');
  const db = require('../src/db');
  const { server } = require('../src/server');
  const L = require('../src/services/money/ledgerService');
  const GW = require('../src/services/shipping/carriers/carrierGateway');
  const WH = require('../src/services/shipping/carriers/warehouseWebhook');
  const W = require('../src/workers/consolidationWorker');
  const hooks = require('../src/services/orders/erpOrderHooks');
  auth.bootstrapAdmin();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const realWarn = console.warn; const realLog = console.log; console.warn = () => {}; console.log = () => {};
  t.after(async () => { console.warn = realWarn; console.log = realLog; server.close(); await pool.end(); await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {}); await admin.end(); });

  const api = async (method, p, body, token, headers = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined || body === null ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
    const text = await res.text(); let j; try { j = JSON.parse(text); } catch { j = text; } return { status: res.status, body: j };
  };
  const login = async (e, p) => (await api('POST', '/api/auth/login', { email: e, password: p })).body.token;
  const hook = (type, carrier, data, eventId) => {
    const raw = JSON.stringify({ event_id: eventId, event_type: type, carrier, occurred_at: new Date().toISOString(), data });
    return api('POST', '/webhooks/warehouse', raw, null, WH.signWarehouseWebhook(raw, process.env.WAREHOUSE_WEBHOOK_SECRET));
  };
  const one = async (sql, p) => (await pool.query(sql, p)).rows[0];
  const PNG = `data:image/png;base64,${fs.readFileSync(path.join(__dirname, '../public/assets/icon-192.png')).toString('base64')}`;

  await erp.ensureSchema();
  await pool.query(`INSERT INTO shipping_rate_cards (carrier_code, service_code, destination_country, base_fee_usd, per_kg_rate_usd, repack_fee_per_parcel_usd, consolidation_box_fee_usd)
                    VALUES ('SFC', 'SFC-EUR-PLUS', 'GB', 3.2, 9.5, 0.5, 1.0), ('4PX', '4PX-GB-DDP', 'GB', 3.6, 10.2, 0.5, 1.0)`);
  for (const [sku, l, w, h, max, cost] of [['PKG-KINAN-BAG-M', 35, 25, 0, 2, 0.15], ['PKG-KINAN-BOX-S', 25, 20, 10, 5, 0.45], ['PKG-KINAN-BOX-L', 40, 30, 20, 15, 0.9],
    ['PKG-KINAN-CARD', 15, 10, 0, 0.01, 0.05], ['PKG-KINAN-STICKER', 5, 5, 0, 0.01, 0.02]]) {
    await pool.query(`INSERT INTO packaging_materials_inventory (sku, warehouse_code, l_cm, w_cm, h_cm, max_weight_kg, unit_cost_usd, stock_qty, low_stock_threshold)
                      VALUES ($1, 'SFC-Y7422', $2, $3, $4, $5, $6, 300, 100)`, [sku, l, w, h, max, cost]);
  }

  const boss = await login('boss@x.com', 'adminpass1');
  let buyer; let orderA; let orderB; let group;
  const t0 = new Date(Date.now() - 20 * 3600e3); // checkouts 20 h ago: merge windows (12 h, +6 h) are over now

  await t.test('1. customer checkout: two separate orders, paid', async () => {
    const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'S' })).body;
    await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
    const st = await login('s@x.com', 'sellerpass');
    const p = (await api('POST', '/api/seller/products/manual', { title: 'Ceramic mug', category: 'home', weight_kg: 0.3, images: [PNG], variants: [{ name: 'White', price: 15, stock: 20, cost_cny: 40 }] }, st)).body;
    await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss);
    await api('POST', '/api/auth/register', { role: 'buyer', email: 'c@x.com', password: 'buyerpass1', name: 'Sara' });
    buyer = await login('c@x.com', 'buyerpass1');
    const address = { name: 'Sara Test', phone: '+44 7700 900000', country_code: 'GB', city: 'London', line1: '10 High St', postal_code: 'E1 6AN' };
    const orders = [];
    for (const qty of [1, 2]) {
      const o = (await api('POST', '/api/buyer/checkout', { items: [{ listing_id: p.id, mp_sku_id: p.skus[0].mp_sku_id, qty }], shipping_address: address }, buyer)).body;
      assert.ok(o.id, JSON.stringify(o).slice(0, 200));
      assert.strictEqual((await api('POST', `/api/buyer/orders/${o.id}/demo-pay`, null, buyer)).status, 200);
      orders.push(db.orders.get(o.id));
    }
    [orderA, orderB] = orders;
    assert.strictEqual(String(orderA.currency).toUpperCase(), 'GBP');
    assert.notStrictEqual(orderA.id, orderB.id);
  });

  await t.test('2. Stripe webhook → ERP: payment booked with the real Stripe fee, orders merged into one group, auto-pay checked', async () => {
    let n = 0;
    for (const [o, at] of [[orderA, t0], [orderB, new Date(t0.getTime() + 3600e3)]]) {
      n += 1;
      const pence = Math.round(Number(o.total) * 100);
      const stripeApi = { retrieveBalanceTransaction: async (pi) => ({ id: `txn_e2e_${n}`, amount: pence, fee: Math.round(pence * 0.015) + 20, net: pence - (Math.round(pence * 0.015) + 20), currency: 'gbp', source: pi }) };
      const paid = { ...o, payment: { ...(o.payment || {}), provider: 'stripe', intent_id: `pi_e2e_${n}` } };
      const r = await hooks.onOrderPaid(paid, { stripeApi, now: at });
      assert.strictEqual(r.settlement_source, 'stripe');
      assert.strictEqual(r.autopay.status, 'AUTO_APPROVED');
      if (n === 1) { assert.strictEqual(r.group.mode, 'NEW_GROUP'); group = r.group; } else { assert.deepStrictEqual([r.group.mode, r.group.group_code, r.group.expected_parcel_count], ['MERGED', group.group_code, 2]); }
      const again = await hooks.onOrderPaid(paid, { stripeApi, now: at }); // webhook re-delivered
      assert.deepStrictEqual([again.posting.duplicate, again.group.mode], [true, 'ALREADY_ASSIGNED']);
    }
    assert.match(group.receiver_tag, /^KINAN-Y7422 #GRP-[0-9A-Z]{6}$/);
  });

  await t.test('3. WorldFirst UK CNH funded from Wise, supplier purchases booked against it', async () => {
    await erp.tx((c) => L.postTreasuryTransfer(c, { transfer_id: 'wise_e2e_1', route: 'WISE_TO_WORLDFIRST', source_currency: 'GBP', source_amount: '50.00', source_fx_to_gbp: '1', fee_amount: '0.40', target_amount: '450.00', target_fx_to_gbp: '0.1100' }));
    for (const [o, ref, cnh, platform] of [[orderA, 'TB-E2E-1', '40', 'TAOBAO'], [orderB, '1688-E2E-2', '80', '1688']]) {
      await erp.tx((c) => L.postChinaProcurement(c, { order_id: o.id, supplier_platform: platform, supplier_order_ref: ref, amount_cnh: cnh, fx_cnh_to_gbp: '0.1100' }));
    }
    const cnh = await one("SELECT SUM(CASE WHEN entry_type = 'DEBIT' THEN original_amount ELSE -original_amount END)::text AS s FROM ledger_entries WHERE account_code = 'WORLDFIRST_CNH_WALLET'");
    assert.strictEqual(cnh.s, '330.0000'); // 450 − 40 − 80
  });

  await t.test('4. SFC Y7422: ASNs, parcel arrival webhooks; the group auto-releases once all parcels are in', async () => {
    for (const [o, tr, platform] of [[orderA, 'YT_E2E_A1', 'TAOBAO'], [orderB, 'YT_E2E_B1', '1688']]) {
      const asn = await GW.submitAdvanceShippingNotice({ orderId: o.id, cnTrackingNo: tr, supplierPlatform: platform, cogsCnh: 40, items: [{ description: 'Ceramic mug', qty: 1 }] });
      assert.deepStrictEqual([asn.carrier, asn.mode, asn.receiver_tag], ['SFC', 'MOCK', group.receiver_tag]);
    }
    assert.strictEqual((await hook('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_E2E_A1', weight_kg: 0.42, l_cm: 14, w_cm: 12, h_cm: 11 }, 'evt_e2e_arr_1')).status, 200);
    let g = (await api('GET', '/api/admin/consolidation', null, boss)).body.find((x) => x.group_code === group.group_code);
    assert.deepStrictEqual([g.arrived_parcels, g.expected_parcels, g.progress_pct, g.carrier_locked], [1, 2, 50, false]);
    assert.strictEqual((await hook('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_E2E_B1', weight_kg: 0.78, l_cm: 20, w_cm: 14, h_cm: 12 }, 'evt_e2e_arr_2')).status, 200);
    assert.strictEqual((await hook('PARCEL_ARRIVED', 'SFC', { cn_tracking_no: 'YT_E2E_B1', weight_kg: 0.78, l_cm: 20, w_cm: 14, h_cm: 12 }, 'evt_e2e_arr_2')).body.duplicate, true);
    await W.runOnce({ notify: async () => {} });
    g = (await api('GET', '/api/admin/consolidation', null, boss)).body.find((x) => x.group_code === group.group_code);
    assert.deepStrictEqual([g.status, g.carrier_locked, g.progress_pct], ['READY_FOR_REPACK', true, 100]);
  });

  await t.test('5. DDP order (mock SFC) with KINAN branded repack, then the dispatch webhook books cost and margin', async () => {
    const d = await GW.dispatchConsolidatedDdpOrder(group.group_id);
    assert.deepStrictEqual([d.carrier, d.service_code, d.inbound_tracking_numbers], ['SFC', 'SFC-EUR-PLUS', ['YT_E2E_A1', 'YT_E2E_B1']]);
    assert.match(d.packaging_sku, /^PKG-KINAN-(BAG-M|BOX-S|BOX-L)$/);
    assert.deepStrictEqual(d.inserts, ['PKG-KINAN-CARD', 'PKG-KINAN-STICKER']);
    const dims = { 'PKG-KINAN-BAG-M': [35, 25, 3], 'PKG-KINAN-BOX-S': [25, 20, 10], 'PKG-KINAN-BOX-L': [40, 30, 20] }[d.packaging_sku];
    const r = await hook('PACKAGE_DISPATCHED', 'SFC', { group_code: group.group_code, tracking_no: 'SFCGBE2E0001', carrier_order_id: d.carrier_reference, weight_kg: 1.38, l_cm: dims[0], w_cm: dims[1], h_cm: dims[2] }, 'evt_e2e_dsp_1');
    assert.deepStrictEqual([r.status, r.body.duplicate], [200, false], JSON.stringify(r.body));
    assert.strictEqual((await hook('PACKAGE_DISPATCHED', 'SFC', { group_code: group.group_code, tracking_no: 'SFCGBE2E0001', weight_kg: 1.38, l_cm: dims[0], w_cm: dims[1], h_cm: dims[2] }, 'evt_e2e_dsp_1')).body.duplicate, true);
    for (const o of [orderA, orderB]) {
      const doc = db.orders.get(o.id);
      assert.strictEqual(doc.status, 'shipped');
      assert.ok(doc.timeline.some((x) => x.event === 'shipped' && x.tracking === 'SFCGBE2E0001'));
    }
    const g = (await api('GET', '/api/admin/consolidation', null, boss)).body.find((x) => x.group_code === group.group_code);
    assert.deepStrictEqual([g.status, g.weight.basis, g.package.packaging_sku], ['DISPATCHED', 'PACKED_BOX', d.packaging_sku]);
    assert.ok(Number(g.weight.chargeable_kg) >= Number(g.weight.actual_kg));
    assert.strictEqual(g.net_shipping_margin_gbp, (Number(g.shipping_paid_gbp) - Number(g.logistics_cost_gbp)).toFixed(2));
  });

  await t.test('6. delivered (tracking webhook) and profitability per order; ledger balanced', async () => {
    assert.strictEqual((await hook('TRACKING_UPDATE', 'SFC', { tracking_no: 'SFCGBE2E0001', status: 'DELIVERED' }, 'evt_e2e_trk_1')).status, 200);
    for (const o of [orderA, orderB]) assert.strictEqual(db.orders.get(o.id).status, 'delivered');
    const s = (await api('GET', '/api/admin/ledger', null, boss)).body;
    assert.strictEqual(s.totals.balanced, true);
    const rows = s.profitability.filter((p) => [orderA.id, orderB.id].includes(p.order_id));
    assert.strictEqual(rows.length, 2);
    for (const p of rows) {
      assert.strictEqual(p.logistics_pending, false);
      const expect = Number(p.revenue_gbp) - Number(p.stripe_fees_gbp) - Number(p.cogs_gbp) - Number(p.logistics_gbp) - Number(p.returns_gbp);
      assert.strictEqual(Number(p.net_profit_gbp).toFixed(2), expect.toFixed(2));
      assert.ok(Number(p.cogs_gbp) > 0 && Number(p.logistics_gbp) > 0);
    }
  });

  await t.test('7. RMA: change of mind ≤ £45 → 110% store credit in the wallet; damaged → card refund refused (off), free replacement', async () => {
    const open = await api('POST', '/api/rma', { order_id: orderA.id, type: 'CHANGE_OF_MIND' }, buyer);
    assert.strictEqual(open.status, 200, JSON.stringify(open.body));
    assert.strictEqual(open.body.status, 'OFFERED');
    const credit = open.body.offers.find((x) => x.option === 'STORE_CREDIT');
    const before = db.wallet.all((w) => w.user_id === orderA.buyer_id).reduce((a, w) => a + w.amount, 0);
    const chosen = await api('POST', `/api/rma/${open.body.id}/choose`, { option: 'STORE_CREDIT' }, buyer);
    assert.deepStrictEqual([chosen.status, chosen.body.status, chosen.body.resolution], [200, 'RESOLVED', 'STORE_CREDIT']);
    const after = db.wallet.all((w) => w.user_id === orderA.buyer_id).reduce((a, w) => a + w.amount, 0);
    assert.strictEqual((after - before).toFixed(2), Number(credit.amount_order).toFixed(2));

    const bad = await api('POST', '/api/rma', { order_id: orderB.id, type: 'DAMAGED_DEFECTIVE', evidence_urls: ['https://cdn.example.test/cracked-mug.jpg'] }, buyer);
    assert.deepStrictEqual([bad.status, bad.body.status], [200, 'UNDER_REVIEW']);
    const queue = (await api('GET', '/api/admin/rma', null, boss)).body;
    assert.ok(queue.some((r) => r.id === bad.body.id));
    const refused = await api('POST', `/api/admin/rma/${bad.body.id}/decide`, { action: 'refund' }, boss);
    assert.deepStrictEqual([refused.status, refused.body.code], [409, 'RMA_CARD_REFUNDS_DISABLED']);
    const rep = await api('POST', `/api/admin/rma/${bad.body.id}/decide`, { action: 'replacement' }, boss);
    assert.deepStrictEqual([rep.status, rep.body.status, rep.body.resolution_path, rep.body.supplier_dispute_status], [200, 'RESOLVED', 'REPLACEMENT', 'PENDING']);
    const replacement = db.orders.get(rep.body.replacement_order_id);
    assert.deepStrictEqual([replacement.total, replacement.replacement_of, replacement.payment.provider], [0, orderB.id, 'replacement']);
    assert.ok(Array.isArray(replacement.sub_orders) && replacement.sub_orders.length >= 1, JSON.stringify(replacement.sub_orders)); // handed to procurement
    assert.strictEqual(replacement.lines[0].price, 0);
    const dispute = await one('SELECT supplier_platform, status FROM supplier_disputes WHERE rma_id = $1', [bad.body.id]);
    assert.deepStrictEqual(dispute, { supplier_platform: '1688', status: 'OPEN' });
    const mine = (await api('GET', '/api/rma', null, buyer)).body;
    assert.strictEqual(mine.length, 2);
    assert.strictEqual(JSON.stringify(mine).includes('claim_amount_cnh'), false); // customers never see supplier claims
    const s = (await api('GET', '/api/admin/ledger', null, boss)).body;
    assert.strictEqual(s.totals.balanced, true);
    assert.ok(s.profitability.find((p) => p.order_id === orderA.id).returns_gbp > 0);
  });

  await t.test('8. security: dashboard and admin API for admins only; webhook needs a valid signature', async () => {
    assert.strictEqual((await api('GET', '/admin/erp-dashboard', null, boss)).status, 200);
    assert.strictEqual((await api('GET', '/admin/erp-dashboard')).status, 401);
    for (const [m, p] of [['GET', '/api/admin/consolidation'], ['GET', '/api/admin/ledger'], ['GET', '/api/admin/rma'], ['POST', `/api/admin/consolidation/${group.group_id}/release`]]) {
      assert.strictEqual((await api(m, p, m === 'POST' ? {} : undefined, buyer)).status, 403, p);
      assert.strictEqual((await api(m, p, m === 'POST' ? {} : undefined)).status, 401, p);
    }
    const raw = JSON.stringify({ event_id: 'evt_forged_01', event_type: 'PACKAGE_DISPATCHED', carrier: 'SFC', data: {} });
    assert.strictEqual((await api('POST', '/webhooks/warehouse', raw, null, WH.signWarehouseWebhook(raw, 'not-the-secret'))).status, 401);
    const html = (await api('GET', '/admin/erp-dashboard', null, boss)).body;
    assert.match(html, /Force Release Now/);
    assert.match(html, /Split Missing Parcels/);
    assert.doesNotMatch(html, /innerHTML/); // rendered with textContent only
  });
});
