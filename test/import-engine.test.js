'use strict';
/* Import engine: parallel workers, memory guard, adaptive pacing, category feeds, live stream, category shops.
   AliExpress and the AI are faked; no network. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'import-engine-'));
Object.assign(process.env, { ADMIN_EMAIL: 'owner@x.com', ADMIN_PASSWORD: 'adminpass1', AI_AUTO_REVIEW: 'off' });
delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.DATABASE_URL;
const { config } = require('../src/config');
const db = require('../src/db');
const auth = require('../src/auth');
const aeClient = require('../src/aliexpress/client');
const realCall = aeClient.call; // before any test replaces it
const aes = require('../src/services/suppliers/aliexpress');
const ai = require('../src/services/ai/ai');
const A = require('../src/services/suppliers/aeSourcing');
const live = require('../src/services/suppliers/importEvents');
const guard = require('../src/services/suppliers/importGuard');
const { server } = require('../src/server');
const kinan = () => require('../src/services/orders/buyforme').systemSeller();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const productOf = (id) => ({ ae_product_id: id, title: `Motorcycle brake lever ${id.slice(-3)}`, description: 'x', images: [1, 2, 3, 4].map((i) => `https://img.example/${id}/${i}.jpg`),
  skus: [{ mp_sku_id: `AE${id}`, ae_sku_id: `S${id}`, props: '', stock: 50, cost_sale: 5 }] });
const idOf = (n) => String(1005000000100000 + n);

/** A fake AliExpress: `pool` products in its best-seller feed, 50 a page. */
function supplier(t, { pool = 200, ms = 2, categories = [], decide = () => ({}) } = {}) {
  const seen = { calls: 0, open: 0, most: 0, feeds: [], details: 0 };
  t.mock.method(aes, 'status', () => ({ connected: true }));
  t.mock.method(aes, 'token', async () => 'tok');
  t.mock.method(aes, 'fetchProduct', async (id) => { seen.details++; await pause(ms); return productOf(id); });
  t.mock.method(aeClient, 'call', async (method, params) => {
    seen.calls++; seen.open++; seen.most = Math.max(seen.most, seen.open);
    try {
      await pause(ms);
      if (method === 'aliexpress.ds.feedname.get') return { promos: [{ promo_name: 'DS_bestseller', product_num: 5000, promo_desc: 'best sellers' }] };
      if (method === 'aliexpress.ds.category.get') return { categories };
      if (method === 'aliexpress.ds.recommend.feed.get') {
        seen.feeds.push(params);
        const from = (params.page_no - 1) * 50 + (params.category_id ? 10000 : 0);
        return { products: Array.from({ length: Math.max(0, Math.min(50, pool - (params.page_no - 1) * 50)) }, (_, i) => ({ product_id: idOf(from + i), product_title: `Motorcycle brake lever ${from + i}`, lastest_volume: 900 })) };
      }
      if (method === 'aliexpress.ds.freight.query') return { options: [{ code: 'STD', max_delivery_days: 9, shipping_fee_cent: '1.99', ship_from_country: 'CN' }] };
      if (method === 'aliexpress.ds.text.search') return { items: [] };
      throw new Error(`unmocked ${method}`);
    } finally { seen.open--; }
  });
  t.mock.method(ai, 'enabled', () => true);
  t.mock.method(ai, 'structured', async (request) => { await pause(ms * 4); return { keep: true, reason: 'ok', quality: 8, photos_ok: true, clean_photos: [1, 2, 3], main_photo: 1, department: 'motorcycle', section: 'motorcycle:parts', ebay_ok: true, ebay_title: 'Brake lever', keywords: ['brake lever'], ...decide(request) }; });
  t.mock.method(require('../src/services/ai/translate'), 'translateListing', async () => {});
  return seen;
}
function reset() {
  for (const id of ['ae_sourcing', 'ae_sourcing_tried', 'ae_categories']) if (db.settings.get(id)) db.settings.remove(id);
  for (const l of db.listings.all()) db.listings.remove(l.id);
  live._reset();
}
const withWorkers = (t, n) => { process.env.AE_IMPORT_WORKERS = String(n); t.after(() => { delete process.env.AE_IMPORT_WORKERS; }); };

test('several workers add products together, never more than the target and never one twice', async (t) => {
  reset(); withWorkers(t, 5);
  const seen = supplier(t);
  const st = await A.run({ count: 23 }, 'test');
  assert.equal(st.workers, 5);
  assert.equal(st.added, 23, JSON.stringify(st));
  const ids = db.listings.all((l) => l.source === 'aliexpress').map((l) => l.ae_product_id);
  assert.equal(ids.length, 23); assert.equal(new Set(ids).size, 23);
  assert.equal(seen.details, 23, 'details are read once per product, not again at import');
  assert.ok(seen.most > 5, `calls overlap (${seen.most})`);
  assert.equal(A.status().today, 23);
  const l = db.listings.find((x) => x.source === 'aliexpress');
  assert.deepEqual([l.status, l.sourcing.dept, l.collection_group, l.category], ['active', 'motorcycle', 'parts', 'car']);
  assert.equal(Object.keys(l.sourcing.delivery_by_country).length, 11);
});

test('one failing worker or product does not stop the others', async (t) => {
  reset(); withWorkers(t, 4); supplier(t, { pool: 30 });
  const ok = aes.fetchProduct; let n = 0;
  t.mock.method(aes, 'fetchProduct', async (id) => { if (++n % 3 === 0) throw new Error('gone'); return ok(id); });
  const st = await A.run({ count: 10 }, 'test');
  assert.equal(st.added, 10); assert.ok(st.reasons['product details not available'] >= 3);
});

test('stop ends every worker, and the next run continues after the products already seen', async (t) => {
  reset(); withWorkers(t, 4); supplier(t, { ms: 4 });
  const running = A.run({ count: 100 }, 'test');
  await pause(80); A.stop();
  const st = await running;
  assert.ok(st.added < 100); assert.equal(A._running(), false);
  const next = await A.run({ count: 5 }, 'test');
  assert.equal(next.added, 5);
});

test('best sellers are read category by category, emptiest departments first, and later pages next time', async (t) => {
  reset();
  const C = require('../src/services/suppliers/aeCategories');
  const seen = supplier(t, { pool: 0, categories: [
    { category_id: 34, category_name: 'Automobiles, Parts & Accessories' }, { category_id: 340, category_name: 'Motorcycle Brakes', parent_category_id: 34 },
    { category_id: 341, category_name: 'Interior Accessories', parent_category_id: 34 }, { category_id: 9, category_name: 'Sexy Lingerie' }, { category_id: 77, category_name: 'Dog Toys' }] });
  await A.run({ count: 5 }, 'test');
  assert.deepEqual(seen.feeds.filter((f) => f.category_id).map((f) => f.category_id).sort(), ['340', '341', '77'], 'leaf categories only, nothing unsuitable');
  assert.deepEqual(C.place('Motorcycle Brakes', 'Automobiles'), { dept: 'motorcycle', group: 'parts' });
  assert.equal(C.place('Hunting Knives', 'Sports & Entertainment'), null);
  const list = [{ id: 'a', dept: 'pets' }, { id: 'b', dept: 'car' }, { id: 'c', dept: 'pets' }];
  assert.deepEqual(C.order(list, { pets: 90, car: 2 }).map((x) => x.id), ['b', 'a', 'c']);
  // every department and section a rule names exists
  const D = require('../src/services/suppliers/sourcing').DEPARTMENTS;
  for (const name of ['Motorcycle', 'Bicycle Parts', 'Fishing', 'Guitar', 'Car Interior', 'Brake Pads auto parts', 'Vehicle', 'Alarm', 'Gaming', 'Pet Products', 'Baby', 'Toys', 'Phones', 'Home Appliances', 'Electrical', 'Lamps', 'Tools', 'Garden', 'Kitchen', 'Wedding', 'Office', 'Luggage', 'Massage', 'Makeup', 'Yoga', 'Jewelry', 'Bags', "Men's shirts", 'Women', 'Furniture', 'Laptop', 'Headphone', 'Electronics']) {
    const at = C.place(name); assert.ok(at && D[at.dept]?.groups[at.group], `${name} → ${JSON.stringify(at)}`);
  }
});

test('an unsuitable or too expensive product costs no supplier call', async (t) => {
  reset(); const seen = supplier(t, { pool: 0 });
  const feed = aeClient.call;
  t.mock.method(aeClient, 'call', (method, params) => method === 'aliexpress.ds.recommend.feed.get'
    ? Promise.resolve({ products: params.page_no === 1 ? [{ product_id: idOf(1), product_title: 'Hunting knife', lastest_volume: 900 }, { product_id: idOf(2), product_title: 'Gold lamp', lastest_volume: 900, target_sale_price: '900' }] : [] }) : feed(method, params));
  const st = await A.run({ count: 3 }, 'test');
  assert.deepEqual(st.reasons, { 'not suitable': 1, 'price outside range': 1 });
  assert.equal(seen.details, 0); assert.equal(st.queries.freight, 0);
});

test('imports pause when the memory is almost full, and say so', async (t) => {
  reset(); supplier(t);
  const G = 1024 ** 2;
  assert.equal(guard.evaluate({ rss: 400 * G, heapUsed: 100 * G, limit: 512 * G, heapLimit: 280 * G }, 85).ok, true);
  assert.equal(guard.evaluate({ rss: 440 * G, heapUsed: 100 * G, limit: 512 * G, heapLimit: 280 * G }, 85).ok, false);
  assert.deepEqual((({ ok, by }) => ({ ok, by }))(guard.evaluate({ rss: 300 * G, heapUsed: 250 * G, limit: 512 * G, heapLimit: 280 * G }, 85)), { ok: false, by: 'heap' });
  let after = 6; // full after a few products
  t.mock.method(guard, 'check', () => ({ ok: --after > 0, used_pct: 90, max_pct: 85 }));
  const st = await A.run({ count: 50 }, 'test');
  assert.ok(st.added > 0 && st.added < 50); assert.match(st.error, /memory/);
  assert.ok(live.snapshot().events.some((e) => e.type === 'paused'));
  assert.deepEqual(await A.run({ count: 5 }, 'test'), { skipped: 'memory almost full' });
});

test('a seller cannot send product details of their own: costs always come from AliExpress', async (t) => {
  t.mock.method(aes, 'status', () => ({ mode: 'manual', connected: false }));
  await assert.rejects(aes.publish({ id: 'sel_x', status: 'active' }, { link: idOf(5), product: { ...productOf(idOf(5)), skus: [{ mp_sku_id: 'x', cost_sale: 0.01, stock: 9 }] } }), /not switched on/);
});

test('AliExpress pacing: calls overlap, people go first, and a refusal slows the calls down', async (t) => {
  const old = { key: config.aliexpress.appKey, secret: config.aliexpress.appSecret };
  Object.assign(config.aliexpress, { appKey: 'k', appSecret: 's' }); process.env.ALIEXPRESS_MIN_GAP_MS = '20'; process.env.ALIEXPRESS_FAST_GAP_MS = '5';
  aeClient._resetPace();
  t.after(() => { Object.assign(config.aliexpress, { appKey: old.key, appSecret: old.secret }); delete process.env.ALIEXPRESS_MIN_GAP_MS; delete process.env.ALIEXPRESS_FAST_GAP_MS; aeClient._resetPace(); });
  const order = []; let open = 0; let most = 0; let refuse = false;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const name = init.body.get('n'); order.push(name); open++; most = Math.max(most, open);
    await pause(100); open--;
    const body = refuse ? { error_response: { code: 'ApiCallLimit', msg: 'Api access frequency exceeds the limit' } } : { x_response: { result: { ok: 1 } } };
    refuse = false;
    return new Response(JSON.stringify(body));
  });
  const { background } = require('../src/cj/client');
  const jobs = Array.from({ length: 12 }, (_, i) => background(() => realCall('m', { n: `b${i}` })));
  await pause(5); jobs.push(realCall('m', { n: 'person' }));
  await Promise.all(jobs);
  assert.ok(most > 1 && most <= 6, `open together: ${most}`);
  assert.ok(order.indexOf('person') <= 2, order.join());
  const before = aeClient.pace().gap_ms; refuse = true;
  await realCall('m', { n: 'again' });
  assert.ok(aeClient.pace().gap_ms >= before * 2);
});

test('catalogue jobs can run without the other scheduled jobs', () => {
  const { mode } = require('../src/jobOwner');
  assert.equal(mode({ RUN_JOBS: '0' }), 'off'); assert.equal(mode({ RUN_JOBS: '0', IMPORT_JOBS: '1' }), 'imports'); assert.equal(mode({ RUN_JOBS: '1', IMPORT_JOBS: '1' }), 'all');
  assert.equal(mode({ RENDER_SERVICE_NAME: 'other', IMPORT_JOBS: '1' }), 'off');
  const source = require('./support/server-source').serverSource();
  const body = source.slice(source.indexOf('function startCatalogueJobs()'), source.indexOf('function startJobs()'));
  assert.ok(!/orders\.|payout|growth\.|processInbox|syncOpen|cleanup/i.test(body), 'nothing about orders, money or customers');
});

test('live feed: fixed size, one row a minute, staff only, streamed as it happens', async (t) => {
  live._reset();
  for (let i = 0; i < 500; i++) live.emit('AliExpress', i % 2 ? 'checked' : 'added', { title: `p${i}` });
  const snap = live.snapshot();
  assert.equal(snap.events.length, live.MAX_EVENTS); assert.equal(snap.events[0].title, 'p499');
  assert.equal(snap.timeline.length, 60); assert.equal(snap.timeline.reduce((n, m) => n + m.added, 0), 250);

  auth.bootstrapAdmin();
  await new Promise((r) => server.listen(0, r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const p of ['live', 'stream']) assert.equal((await fetch(`${base}/api/admin/imports/${p}`)).status, 401);
  const login = await (await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'owner@x.com', password: 'adminpass1' }) })).json();
  const headers = { Authorization: `Bearer ${login.token}` };
  const now = await (await fetch(`${base}/api/admin/imports/live`, { headers })).json();
  assert.equal(now.status.shops.shops.length, require('../src/services/catalog/brandShops').SHOPS.length);
  const abort = new AbortController();
  const res = await fetch(`${base}/api/admin/imports/stream`, { headers, signal: abort.signal });
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const reader = res.body.getReader(); const decoder = new TextDecoder(); let text = '';
  const until = async (re) => { while (!re.test(text)) { const { value, done } = await reader.read(); if (done) break; text += decoder.decode(value, { stream: true }); } };
  await until(/event: snapshot\ndata: .*\n\n/);
  live.emit('AliExpress', 'added', { title: 'Fresh lever', id: 'lst_1' });
  await until(/event: import\ndata: .*Fresh lever/);
  assert.equal(live._listeners(), 1);
  abort.abort(); await pause(50);
  assert.equal(live._listeners(), 0, 'a closed screen leaves nothing behind');
});

test('a category shop opens by itself with its logo once its department has enough products', async () => {
  reset();
  const B = require('../src/services/catalog/brandShops');
  const add = (n, dept) => { for (let i = 0; i < n; i++) db.listings.insert({ seller_id: kinan().id, status: 'active', source: 'aliexpress', collections: [dept], title: `${dept} ${i}`, currency: 'USD', images: ['a', 'b', 'c'], skus: [{ mp_sku_id: `${dept}${i}`, price: 20, cost_sale: 5, stock: 9 }] }); };
  add(B.MIN_PRODUCTS, 'motorcycle'); add(B.MIN_PRODUCTS - 1, 'fishing');
  assert.deepEqual(B.openReady(), [], 'not before the owner has created the first shops');
  B.create({ slugs: ['casanova'], owner: 'owner' });
  B.setAuto(false); assert.deepEqual(B.openReady(), []); B.setAuto(true);
  const { opened, filled } = await B.tick();
  assert.deepEqual(opened, ['motoforge']); assert.equal(filled.motoforge, B.MIN_PRODUCTS);
  const shop = db.sellers.find((s) => s.brand_slug === 'motoforge');
  assert.equal(shop.logo, '/assets/shop-motoforge-logo.png'); assert.equal(shop.status, 'active');
  assert.equal(db.users.get(shop.user_id).must_change_password, true);
  // a shop the owner paused stays paused
  db.sellers.update(shop.id, { status: 'paused' });
  assert.deepEqual((await B.tick()).opened, []); assert.equal(db.sellers.get(shop.id).status, 'paused');
  // a new password for one shop leaves the others alone
  const other = db.users.find((u) => u.email === 'casanova@kinan.shop').pass;
  assert.equal(B.create({ reset: true, slugs: ['motoforge'] }).length, 1);
  assert.equal(db.users.find((u) => u.email === 'casanova@kinan.shop').pass, other);
  assert.throws(() => B.create({ slugs: ['nope'] }), /Unknown company shop/);
  // every department has exactly one shop
  const depts = B.SHOPS.flatMap((s) => s.depts);
  assert.deepEqual([...depts].sort(), Object.keys(require('../src/services/suppliers/sourcing').DEPARTMENTS).sort());
});
