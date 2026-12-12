// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Live AliExpress catalogue: on-demand search/product, bounded cache, opaque ids, materialise on add-to-cart. AliExpress is faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'aelive-'));
delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.SMART_IMPORT_V2_ENABLED;

const db = require('../src/db');
const aeClient = require('../src/aliexpress/client');
const aes = require('../src/services/aliexpress');
const A = require('../src/services/aeSourcing');
const L = require('../src/services/aeLive');
const { TtlCache } = require('../src/services/ttlCache');

const PID = '1005000000000101';
const PID2 = '1005000000000102';
const calls = { search: 0, product: 0, freight: 0 };
let stock = 40; let cost = 5;
aeClient.call = async (method, params) => {
  if (method === 'aliexpress.ds.text.search') {
    calls.search++;
    return { data: { products: { selection_search_product: [
      { itemId: PID, title: 'Desk lamp LED', targetSalePrice: '5.00', itemMainPic: '//ae01.alicdn.com/kf/a.jpg' },
      { itemId: PID2, title: 'Rejected lamp', targetSalePrice: '4.00' },
      { itemId: 'bad', title: 'No id' }
    ] } } };
  }
  if (method === 'aliexpress.ds.freight.query') { calls.freight++; return { delivery_options: { delivery_option_d_t_o: [{ code: 'CAINIAO', max_delivery_days: 9, min_delivery_days: 6, shipping_fee_cent: '0', ship_from_country: 'ES' }] } }; }
  throw new Error(`unmocked ${method}`);
};
aes.status = () => ({ connected: true, mode: 'api' });
aes.token = async () => 'tok';
aes.fetchProduct = async (id) => {
  calls.product++;
  return { ae_product_id: id, title: 'Desk lamp LED', description: 'A lamp', images: [1, 2, 3, 4].map((i) => `https://ae01.alicdn.com/kf/img${i}.jpg`),
    skus: [{ mp_sku_id: `AE${id}1`, ae_sku_id: 'S1', props: 'White', stock, cost_sale: cost }, { mp_sku_id: `AE${id}2`, ae_sku_id: 'S2', props: 'Black', stock: 0, cost_sale: 4 }] };
};

test('TtlCache: expiry, size limit, least-recently-used eviction, shared in-flight calls', async () => {
  const c = new TtlCache({ ttlMs: 1000, maxEntries: 2, maxBytes: 1e6 });
  c.set('a', 1); c.set('b', 2); c.get('a'); c.set('c', 3);
  assert.strictEqual(c.get('b'), undefined, 'least recently used went first');
  assert.strictEqual(c.get('a'), 1);
  c.set('x', 9, -1); assert.strictEqual(c.get('x'), undefined, 'expired');
  const small = new TtlCache({ maxBytes: 50 });
  small.set('big', 'x'.repeat(100)); assert.strictEqual(small.get('big'), undefined, 'value larger than the budget is not kept');
  small.set('p', 'x'.repeat(20)); small.set('q', 'y'.repeat(20)); small.set('r', 'z'.repeat(20));
  assert.ok(small.bytes <= 50, 'byte budget respected');
  let n = 0; const fn = async () => { n++; await new Promise((r) => setTimeout(r, 5)); return 'v'; };
  const [x, y] = await Promise.all([c.wrap('k', fn), c.wrap('k', fn)]);
  assert.strictEqual(x, 'v'); assert.strictEqual(y, 'v'); assert.strictEqual(n, 1, 'one call for concurrent callers');
  await assert.rejects(c.wrap('e', async () => { throw new Error('boom'); }));
  assert.strictEqual(c.get('e'), undefined, 'failures are not cached');
});

test('off by default: live routes answer 404 and the bulk importer is untouched', async () => {
  assert.strictEqual(L.settings().enabled, false);
  await assert.rejects(L.search({ q: 'lamp' }), (e) => e.status === 404);
  await assert.rejects(L.product(L.encodeId(PID)), (e) => e.status === 404);
  assert.strictEqual(calls.search + calls.product, 0, 'no AliExpress call while off');
});

test('opaque ids: reversible on the server only, tamper-evident, no supplier id visible', () => {
  const id = L.encodeId(PID);
  assert.ok(id.startsWith('lv_') && !id.includes(PID));
  assert.ok(id.length <= 80 && /^[A-Za-z0-9_-]+$/.test(id), 'fits the router id pattern');
  assert.strictEqual(L.decodeId(id), PID);
  assert.strictEqual(L.encodeId(PID), id, 'stable');
  const t = id.slice(0, -2) + (id.endsWith('AA') ? 'BB' : 'AA');
  assert.strictEqual(L.decodeId(t), null, 'tampered id refused');
  assert.strictEqual(L.decodeId('lst_123'), null);
});

test('search and product pages are served live and cached in memory, not stored', async () => {
  L.saveSettings({ enabled: true, markup_pct: 50 });
  const before = db.listings.all().length;
  const r1 = await L.search({ q: 'lamp', country: 'GB' });
  assert.strictEqual(r1.items.length, 2, 'invalid ids dropped');
  const card = r1.items[0];
  assert.ok(card.live && card.id.startsWith('lv_'));
  assert.strictEqual(card.min_price, 7.5, 'markup applied to supplier cost');
  assert.strictEqual(card.image, 'https://ae01.alicdn.com/kf/a.jpg');
  assert.ok(!JSON.stringify(r1).includes(PID), 'supplier product id never sent');
  await L.search({ q: 'Lamp ', country: 'GB' });
  assert.strictEqual(calls.search, 1, 'second identical search served from cache');

  const p = await L.product(card.id, { country: 'GB' });
  assert.strictEqual(p.skus.length, 1, 'out-of-stock option hidden');
  assert.strictEqual(p.skus[0].price, 7.5);
  const body = JSON.stringify(p);
  for (const leak of [PID, 'cost_sale', 'ae_sku_id', '"S1"', '"stock":']) assert.ok(!body.includes(leak), `no ${leak} in the buyer view`);
  await L.product(card.id, { country: 'GB' });
  assert.strictEqual(calls.product, 1, 'product page cached');
  assert.strictEqual(db.listings.all().length, before, 'browsing stores nothing');
  assert.ok(L.status().cache.entries >= 2);

  const d = await L.delivery(card.id, { country: 'GB' });
  assert.deepStrictEqual([d.available, d.max_days, d.min_days], [true, 9, 6]);
});

test('add to cart materialises one listing with fresh price, delivery record and public variant id', async () => {
  const id = L.encodeId(PID);
  cost = 6; // price changed since the page was cached: the cart must use the fresh one
  const productCalls = calls.product;
  const [a, b] = await Promise.all([L.materialize(id, { country: 'GB' }), L.materialize(id, { country: 'GB' })]);
  assert.strictEqual(a.listing_id, b.listing_id, 'concurrent adds make one listing');
  assert.ok(calls.product > productCalls, 'fresh read, not the cache');
  const l = db.listings.get(a.listing_id);
  assert.strictEqual(db.listings.all().filter((x) => x.ae_product_id === PID).length, 1);
  assert.deepStrictEqual([l.source, l.fulfillment, l.status, l.ae_live, l.seller_id], ['aliexpress', 'direct', 'active', true, require('../src/services/buyforme').systemSeller().id]);
  assert.strictEqual(l.skus.length, 1, 'only buyable options stored');
  assert.strictEqual(l.skus[0].price, 9, 'fresh cost 6 + 50%');
  assert.strictEqual(a.price, 9);
  assert.ok(a.mp_sku_id.startsWith('v_'), 'cart gets the public variant id');
  assert.strictEqual(require('../src/services/publicIds').skuIn(l, a.mp_sku_id), l.skus[0].mp_sku_id);
  const rec = require('../src/services/eligibility').recordOf(l.id, 'GB', l.skus[0].mp_sku_id, 'ae_direct');
  assert.strictEqual(rec.state, 'eligible'); assert.strictEqual(rec.max_days, 9);

  // once it is a real listing, search and the live page point at it
  L._resetCache();
  const r = await L.search({ q: 'lamp', country: 'GB' });
  assert.strictEqual(r.items.find((x) => x.id === l.id)?.live, false);
  assert.deepStrictEqual(await L.product(id), { id: l.id, live: false, redirect: `/p/${l.id}` });
});

test('rejected products never come back; out-of-stock and out-of-range products are refused', async () => {
  const kinan = require('../src/services/buyforme').systemSeller();
  db.listings.insert({ seller_id: kinan.id, source: 'aliexpress', ae_product_id: PID2, title: 'Rejected lamp', skus: [], status: 'rejected', review: { state: 'rejected' } });
  L._resetCache();
  const r = await L.search({ q: 'lamp', country: 'GB' });
  assert.ok(!r.items.some((x) => x.title === 'Rejected lamp'), 'rejected product hidden from search');
  await assert.rejects(L.materialize(L.encodeId(PID2), { country: 'GB' }), (e) => e.status === 404);

  const P3 = '1005000000000103';
  stock = 0; await assert.rejects(L.materialize(L.encodeId(P3), {}), (e) => e.status === 409);
  stock = 40; cost = 500; await assert.rejects(L.materialize(L.encodeId(P3), {}), (e) => e.status === 422, 'above the importer max cost');
  cost = 5;
  assert.ok(!db.listings.find((x) => x.ae_product_id === P3), 'nothing stored for refused products');
  await assert.rejects(L.materialize('lv_garbage', {}), (e) => e.status === 404);
});

test('the publication gate still applies (Smart Import V2)', async () => {
  process.env.SMART_IMPORT_V2_ENABLED = '1';
  try {
    await assert.rejects(L.materialize(L.encodeId('1005000000000104'), {}), (e) => e.status === 409);
    assert.strictEqual(db.listings.find((x) => x.ae_product_id === '1005000000000104').status, 'pending_review');
  } finally { delete process.env.SMART_IMPORT_V2_ENABLED; }
});

test('back-pressure: past the pending-call limit shoppers get 503 at once', async () => {
  L.saveSettings({ max_pending_calls: 1 });
  L._resetCache();
  let release; const gate = new Promise((r) => { release = r; });
  const orig = aes.fetchProduct; aes.fetchProduct = async (id) => { await gate; return orig(id); };
  try {
    const first = L.product(L.encodeId('1005000000000105'));
    await assert.rejects(L.product(L.encodeId('1005000000000106')), (e) => e.status === 503);
    release(); await first;
  } finally { aes.fetchProduct = orig; L.saveSettings({ max_pending_calls: 12 }); }
});

test('bulk importer pauses while the live catalogue is on (unless the owner keeps both)', async () => {
  const r = await A.tick();
  assert.deepStrictEqual(r, { skipped: 'live catalogue on — bulk import paused' });
  L.saveSettings({ enabled: false });
  assert.notDeepStrictEqual(await A.tick().catch(() => null), { skipped: 'live catalogue on — bulk import paused' });
});

test('settings are validated and the storage report is read-only', () => {
  const s = L.saveSettings({ markup_pct: 9999, max_cache_mb: 1, enabled: 'yes' }).settings;
  assert.strictEqual(s.markup_pct, 400); assert.strictEqual(s.max_cache_mb, 4); assert.strictEqual(s.enabled, false, 'non-boolean ignored');
  assert.throws(() => L.saveSettings({ page_size: 'abc' }), (e) => e.status === 400);
  const n = db.listings.all().length;
  const rep = L.storageReport({ days: 1 });
  assert.ok(rep.aliexpress_listings >= 2 && rep.materialised_live >= 1 && rep.eligibility_docs >= 1);
  assert.strictEqual(rep.idle_after_days, 7, 'minimum window');
  assert.strictEqual(db.listings.all().length, n, 'report removes nothing');
});

test('shop page: live results and live product page are wired, and only shown when the server says so', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'shop.html'), 'utf8');
  assert.ok(html.includes("[/^#\\/lv\\/([\\w-]+)$/, livePage]"), 'route for live product pages');
  assert.ok(html.includes("q && cfg.live_catalog ? '<div id=\"liveres\"></div>'"), 'live results only when switched on');
  assert.ok(html.includes('if (q && cfg.live_catalog) void liveResults(v, q);'));
  assert.ok(/\/api\/live\/\$\{encodeURIComponent\(id\)\}\/cart`, 'POST'/.test(html), 'add to cart goes through the server');
  assert.ok(/requireBuyer\(`\/lv\/\$\{id\}`\)/.test(html), 'sign-in before materialising');
  const server = fs.readFileSync(path.join(__dirname, '..', 'src', 'server.js'), 'utf8');
  assert.ok(server.includes("live_catalog: require('./services/aeLive').ready()"), 'public config flag');
  assert.strictEqual(L.ready(), false, 'flag is false while switched off');
});
