// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Camera search inside KINAN: ranking, KINAN cards and prices, the KINAN product page, add to cart through the review
   gate. AliExpress, the AI and the database are faked; no network, no real orders, no payments. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path'); const vm = require('vm');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'visual-'));
process.env.ALIEXPRESS_MIN_GAP_MS = '0';
delete process.env.TELEGRAM_BOT_TOKEN;

const db = require('../src/db');
const visual = require('../src/services/catalog/visual');
const V = require('../src/services/catalog/visualCatalog');
const aes = require('../src/services/suppliers/aliexpress');
const aeSourcing = require('../src/services/suppliers/aeSourcing');
const aeClient = require('../src/aliexpress/client');

const MOTO = {
  query: 'motorcycle brake lever grip kit',
  alternatives: ['motorbike brake levers handlebar grips set', 'motorcycle levers grips'],
  criteria: { kind: 'kit', primary: ['brake lever', 'brake levers'], required: [['motorcycle', 'motorbike'], ['brake lever', 'brake levers'], ['grip', 'grips']], excluded: ['bicycle'] }
};
const ROWS = [
  { id: '1005000000000101', title: 'Motorcycle Brake Lever and Handlebar Grips Kit CNC', image: 'https://ae01.alicdn.com/kit.jpg', orders: 1500 },
  { id: '1005000000000102', title: 'Bicycle Brake Lever and Grips Set MTB', image: 'https://ae01.alicdn.com/bike.jpg', orders: 9000 },
  { id: '1005000000000103', title: 'Motorcycle Brake Lever Covers and Grips Set', image: 'https://ae01.alicdn.com/cover.jpg', orders: 800 },
  { id: '1005000000000104', title: 'Motorcycle Handlebar Grips Universal 22mm', image: 'https://ae01.alicdn.com/grips.jpg', orders: 7000 },
  { id: '1005000000000105', title: 'CNC Motorcycle Brake Clutch Levers Set Adjustable AliExpress Choice', image: null, orders: 300 },
  { id: '1005000000000106', title: 'Motorbike Brake Levers + Grips Set', image: 'https://ae01.alicdn.com/set.jpg', orders: 120 }
];

function product(id, { cost = 10, stock = 50, images = 5, skus = null } = {}) {
  return {
    ae_product_id: id, title: 'Motorcycle Brake Lever Grips Kit — AliExpress Choice store', description: 'Great kit. Visit our store https://aliexpress.com/store/1 item id 1005000000000101',
    images: Array.from({ length: images }, (_, i) => `https://ae01.alicdn.com/p${i}.jpg`),
    skus: skus || [
      { mp_sku_id: 'AE1', ae_sku_id: '1', opts: [{ name: 'Color', value: 'Red' }], props: 'Red', stock, cost_sale: cost, image: 'https://ae01.alicdn.com/red.jpg' },
      { mp_sku_id: 'AE2', ae_sku_id: '2', opts: [{ name: 'Color', value: 'Black' }], props: 'Black', stock, cost_sale: cost + 5, image: 'https://ae01.alicdn.com/black.jpg' }
    ]
  };
}

function fakeAliExpress(t, { freight = { days: 8, min: 5, fee: 2, from: 'CN', method: 'CAINIAO' }, rows = ROWS, imageError = 'Insufficient isv permissions', productOpts = {} } = {}) {
  V._reset(); require('../src/services/catalog/visualSuppliers')._reset();
  const calls = { words: [], image: 0, product: 0, freight: 0 };
  t.mock.method(aes, 'apiReady', () => true);
  t.mock.method(aes, 'token', async () => 'test-token');
  t.mock.method(aeClient, 'call', async (method) => {
    calls.image++;
    if (imageError) throw new aeClient.AliExpressError(imageError, { code: 'isv.permission-denied' });
    return { result: { products: { product: rows.slice(0, 2).map((r) => ({ product_id: r.id, product_title: r.title, product_main_image_url: r.image, lastest_volume: String(r.orders) })) } } };
  });
  t.mock.method(aeSourcing, 'search', async (kw) => { calls.words.push(kw); return kw === MOTO.query ? rows.slice(0, 3) : rows; });
  t.mock.method(aes, 'fetchProduct', async (id) => { calls.product++; return product(id, productOpts); });
  t.mock.method(aeSourcing, 'freight', async () => { calls.freight++; return freight; });
  return calls;
}

test('the photographed kit decides what is exact, what is similar and what is excluded', () => {
  const rank = visual.relevance(visual.constraints(MOTO.criteria));
  assert.equal(rank('Motorcycle Brake Lever and Handlebar Grips Kit').tier, 'exact');
  assert.equal(rank('Motorbike Brake Levers + Grips Set').tier, 'exact');
  assert.equal(rank('CNC Motorcycle Brake Clutch Levers Set Adjustable').tier, 'similar');
  assert.equal(rank('Bicycle Brake Lever and Grips Set'), null, 'bicycle parts are never shown');
  assert.equal(rank('Motorcycle Brake Lever Covers and Grips Set'), null, 'covers are never shown');
  assert.equal(rank('Motorcycle Handlebar Grips Universal'), null, 'a lone grip is not similar to the kit');
  assert.equal(rank('MTB Brake Lever Grips Set'), null);
  // a single item: kit rules do not apply
  const single = visual.relevance(visual.constraints({ kind: 'single', required: [['dog harness']], excluded: [] }));
  assert.equal(single('No Pull Dog Harness').tier, 'exact');
});

test('camera search: AliExpress words search after an image-search refusal, a second phrase, KINAN cards only', async (t) => {
  const calls = fakeAliExpress(t);
  const r = await V.find({ image: 'data:image/jpeg;base64,/9j/4AAQ', recognized: MOTO, country: 'GB' });
  assert.equal(r.status, 'ok');
  assert.equal(calls.image, 1, 'the photo itself is tried once');
  assert.equal(V.capability().image_search.status, 'no_permission');
  assert.deepEqual(calls.words, [MOTO.query, ...MOTO.alternatives], 'more phrases while the first finds too few exact matches');
  const titles = r.items.map((x) => x.title);
  assert.deepEqual(r.items.map((x) => x.match), ['exact', 'exact', 'similar']);
  assert.ok(titles[0].startsWith('Motorcycle Brake Lever and Handlebar Grips Kit'));
  assert.ok(titles.every((x) => !/bicycle|covers|^Motorcycle Handlebar Grips/i.test(x)));
  const json = JSON.stringify(r);
  assert.doesNotMatch(json, /aliexpress|1005000000000\d{3}/i, 'no supplier name, link or id reaches the shopper');
  assert.ok(r.items.every((x) => /^vp_/.test(x.ref) && x.price_status === 'pending' && !x.url));
  // a refusal is remembered: no second image call for 12 hours
  await V.find({ image: 'data:image/jpeg;base64,/9j/4AAQ', recognized: MOTO, country: 'GB' });
  assert.equal(calls.image, 1);
});

test('the photo search itself is used when the account may: its results rank first', async (t) => {
  const calls = fakeAliExpress(t, { imageError: null });
  const r = await V.find({ image: 'data:image/jpeg;base64,/9j/4AAQ', recognized: MOTO, country: 'MT' });
  assert.equal(calls.image, 1);
  assert.equal(V.capability().image_search.status, 'ok');
  assert.ok(r.items[0].title.startsWith('Motorcycle Brake Lever and Handlebar Grips Kit'));
  assert.ok(!r.items.some((x) => /Bicycle/.test(x.title)), 'image results are filtered too');
});

test('no close product: a clear message, never unrelated items', async (t) => {
  fakeAliExpress(t, { rows: [ROWS[1], ROWS[2], ROWS[3]] });
  const r = await V.find({ recognized: MOTO, country: 'GB' });
  assert.equal(r.status, 'none');
  assert.deepEqual(r.items, []);
  assert.equal(r.message, 'We could not find a product close to your photo');
});

test('a product Kinan already sells opens its own KINAN page with its catalogue price (no duplicate)', async (t) => {
  fakeAliExpress(t);
  const kinan = require('../src/services/orders/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: kinan.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '1005000000000101', title: 'Kinan moto kit', images: ['https://ae01.alicdn.com/k.jpg'], currency: 'usd', review: { state: 'approved' }, skus: [{ mp_sku_id: 'AE1', ae_sku_id: '1', props: '', price: 19.99, cost_sale: 8, stock: 40 }] });
  const r = await V.find({ recognized: MOTO, country: 'GB' });
  const card = r.items.find((x) => x.listing_id === l.id);
  assert.ok(card, 'linked by the supplier id');
  assert.equal(card.price_status, 'ready');
  assert.ok(card.price > 0);
  assert.equal((await V.preview(card.ref, 'GB')).listing_id, l.id);
  db.listings.remove(l.id);
});

test('an exact live catalogue match skips both supplier APIs and keeps similar products', async (t) => {
  const calls = fakeAliExpress(t);
  const cjClient = require('../src/cj/client');
  const cj = require('../src/services/suppliers/cj');
  t.mock.method(cjClient, 'enabled', () => true);
  const cjSearch = t.mock.method(cj, 'search', async () => ({ items: [] }));
  const seller = require('../src/services/orders/buyforme').systemSeller();
  const base = { seller_id: seller.id, source: 'manual', status: 'active', currency: 'usd', images: [], skus: [{ price: 20, stock: 5 }] };
  const exact = db.listings.insert({ ...base, title: 'Motorcycle Brake Lever and Grips Kit' });
  const similar = db.listings.insert({ ...base, title: 'Motorcycle Brake Clutch Levers Set' });
  const draft = db.listings.insert({ ...base, status: 'pending_review', title: 'Motorcycle Brake Lever Grips Kit' });
  t.after(() => [exact, similar, draft].forEach((item) => db.listings.remove(item.id)));
  const result = await V.find({ recognized: MOTO, country: 'GB' });
  assert.deepEqual(result.items.map((row) => [row.listing_id, row.match]), [[exact.id, 'exact'], [similar.id, 'similar']]);
  assert.equal(calls.words.length, 0);
  assert.equal(cjSearch.mock.callCount(), 0);
});

test('both suppliers contribute when no catalogue match exists, and a CJ result opens a KINAN preview', async (t) => {
  fakeAliExpress(t);
  const cjClient = require('../src/cj/client');
  const cj = require('../src/services/suppliers/cj');
  const pid = '1234567890123456789';
  const image = 'https://cf.cjdropshipping.com/kit.jpg';
  t.mock.method(cjClient, 'enabled', () => true);
  const search = t.mock.method(cj, 'search', async () => ({ items: [
    { pid, title: 'Motorcycle Brake Lever Grips Kit CJdropshipping', image },
    { pid: 'bicycle-kit-1', title: 'Bicycle Brake Lever Grips Kit', image }
  ] }));
  t.mock.method(cj, 'fetchProduct', async ({ pid: value }) => {
    assert.equal(value, pid);
    return { title: 'Brake Lever Grips Kit CJdropshipping', description: 'Details https://cjdropshipping.com/item', images: [image], skus: [{ props: 'Red', image, cj_vid: 'private-id', cost_sale: 4 }] };
  });
  const result = await V.find({ recognized: MOTO, country: 'GB' });
  assert.equal(search.mock.callCount(), 1);
  assert.equal(search.mock.calls[0].arguments[0].country, 'GB');
  const card = result.items.find((item) => item.price_status === 'review');
  assert.ok(result.items.some((item) => item.price_status === 'pending'));
  assert.ok(card);
  assert.equal(result.items.some((item) => /bicycle/i.test(item.title)), false);
  const preview = await V.preview(card.ref, 'GB');
  assert.equal(preview.shop.name, 'Kinan');
  assert.equal(preview.skus[0].props, 'Red');
  assert.equal(preview.purchasable, false);
  assert.doesNotMatch(JSON.stringify(preview), /private-id|https:\/\/cjdropshipping.com|cost_sale/i);
  await assert.rejects(V.adopt(card.ref, 'o_0', 'GB', { role: 'buyer' }), /verification/);
  t.mock.method(aes, 'apiReady', () => false);
  assert.equal((await V.find({ recognized: MOTO, country: 'GB' })).items.length, 1, 'CJ works independently');
  t.mock.method(cj, 'search', async () => { throw new Error('Supplier timeout'); });
  t.mock.method(aes, 'apiReady', () => true);
  assert.ok((await V.find({ recognized: MOTO, country: 'GB' })).items.length, 'AliExpress works independently');
});

test('card prices: KINAN rules for the shopper’s country; unreliable or undeliverable → price unavailable', async (t) => {
  const calls = fakeAliExpress(t);
  const ref = V.seal('1005000000000101', 1500);
  // UK: $10 + $2 shipping + 20% VAT (no duty under £135), 5% net after card fees → 16.99 (landed.js), charm-priced
  const [gb] = (await V.quotes([ref], 'GB')).quotes;
  assert.deepEqual({ status: gb.price_status, price: gb.price, ok: gb.purchasable }, { status: 'ready', price: 16.99, ok: true });
  await V.quotes([ref], 'GB');
  assert.equal(calls.product, 1, 'quotes are cached');
  // a country whose shipping rule would not cover the real fee: no price, not for sale
  t.mock.method(aeSourcing, 'freight', async () => ({ days: 9, fee: 7.5, from: 'CN' }));
  const [us] = (await V.quotes([ref], 'US')).quotes;
  assert.deepEqual({ status: us.price_status, ok: us.purchasable }, { status: 'unavailable', ok: false });
  // no delivery to the country
  t.mock.method(aeSourcing, 'freight', async () => null);
  const [ca] = (await V.quotes([ref], 'CA')).quotes;
  assert.equal(ca.price_status, 'unavailable');
  assert.equal(ca.reason, 'Cannot be delivered to your country');
  // supplier cannot confirm the product
  t.mock.method(aes, 'fetchProduct', async () => { throw new Error('timeout'); });
  const [de] = (await V.quotes([ref], 'DE')).quotes;
  assert.equal(de.price_status, 'unavailable');
  await assert.rejects(V.quotes(['vp_forged'], 'GB'), /Invalid product reference/);
  await assert.rejects(V.quotes([ref, ref, ref, ref], 'GB'), /1 to 3/);
});

test('KINAN product page: photos, options with their own price, no supplier identity; rules decide if it can be bought', async (t) => {
  fakeAliExpress(t);
  const p = await V.preview(V.seal('1005000000000101', 1500), 'GB');
  assert.equal(p.shop.name, 'Kinan');
  assert.equal(p.images.length, 5);
  assert.deepEqual(p.option_groups.map((g) => g.name), ['Color']);
  assert.deepEqual(p.skus.map((s) => [s.props, s.price, s.purchasable]), [['Red', 16.99, true], ['Black', 23.99, true]]);
  assert.ok(p.skus.every((s) => /^o_/.test(s.id)));
  assert.equal(p.purchasable, true);
  assert.deepEqual(p.delivery, { min_days: 5, max_days: 8 });
  assert.equal((await V.preview(V.seal('1005000000000101', 1500), 'MT')).taxes_included, true, 'EU prices include import duty and VAT');
  const json = JSON.stringify(p);
  assert.doesNotMatch(json, /aliexpress|choice store|our store|1005000000000101|"AE1"|"1"/i);
  // unverified demand (no order count): shown, not for sale
  const unverified = await V.preview(V.seal('1005000000000105', null), 'GB');
  assert.equal(unverified.purchasable, false);
  assert.equal(unverified.reason, 'Not yet verified for sale on Kinan');
});

test('add to cart: rechecks, imports through the review gate, then returns the KINAN cart line', async (t) => {
  fakeAliExpress(t);
  const kinan = require('../src/services/orders/buyforme').systemSeller();
  const buyer = { id: 'usr_photo_buyer', role: 'buyer' };
  const ref = V.seal('1005000000000106', 2400);
  await assert.rejects(V.adopt(ref, null, 'GB', null), /Sign in/);
  t.mock.method(aes, 'publish', async (seller, { link }) => db.listings.insert({ seller_id: seller.id, source: 'aliexpress', fulfillment: 'direct', ae_product_id: link, title: 'Imported kit', description: '', images: product(link).images, currency: 'usd', status: 'pending_review', review: { state: 'pending' }, skus: product(link).skus.map((s) => ({ ...s, price: 1 })) }));
  const src = require('../src/services/suppliers/sourcing');
  // 1. the AI cannot decide: the product waits in the admin review queue, nothing can be bought
  t.mock.method(src, 'curate', async () => null);
  const page = await V.preview(ref, 'GB');
  const waiting = await V.adopt(ref, page.skus[1].id, 'GB', buyer);
  assert.equal(waiting.state, 'pending_review');
  const pending = db.listings.find((l) => l.ae_product_id === '1005000000000106');
  assert.equal(pending.status, 'pending_review');
  assert.equal(pending.seller_id, kinan.id);
  assert.equal((await V.adopt(ref, null, 'GB', buyer)).state, 'pending_review', 'no second import while it waits');
  db.listings.remove(pending.id);
  // 2. the AI approves: an active Kinan listing and the chosen option's cart line at Kinan's price
  t.mock.method(src, 'curate', async () => ({ keep: true, photos_ok: true, quality: 9, department: Object.keys(src.DEPARTMENTS)[0], keywords: ['motorcycle lever'] }));
  t.mock.method(src, 'reviewRejection', () => null);
  const out = await V.adopt(ref, page.skus[1].id, 'GB', buyer);
  assert.equal(out.state, 'active');
  const l = db.listings.get(out.listing_id);
  assert.equal(l.status, 'active');
  assert.equal(l.review.state, 'approved');
  assert.equal(l.sourcing.via, 'photo_search');
  assert.doesNotMatch(l.title + l.description, /aliexpress|choice store|our store/i, 'the KINAN listing carries no supplier branding');
  assert.equal(out.item.listing_id, l.id);
  assert.match(out.item.mp_sku_id, /^v_/, 'public option id only');
  assert.ok(out.item.price >= 23.99 - 0.01, 'Kinan’s all-inclusive price for the chosen option');
  // a later search for the same product links to this listing instead of importing it again
  assert.equal((await V.preview(ref, 'GB')).listing_id, l.id);
  // 3. rejected by the review: removed, never sold
  t.mock.method(src, 'reviewRejection', () => 'AI: not a good product');
  const out3 = await V.adopt(V.seal('1005000000000101', 1500), null, 'GB', buyer);
  assert.equal(out3.state, 'rejected');
  assert.equal(db.listings.find((x) => x.ae_product_id === '1005000000000101'), undefined);
});

test('add to cart refuses products that break the publishing rules or cannot ship', async (t) => {
  fakeAliExpress(t, { productOpts: { images: 2 } });
  const buyer = { id: 'usr_photo_buyer2', role: 'buyer' };
  await assert.rejects(V.adopt(V.seal('1005000000000201', 2000), null, 'GB', buyer), /Not enough product photos/);
  fakeAliExpress(t, { freight: { days: 40, fee: 1, from: 'CN' } });
  await assert.rejects(V.adopt(V.seal('1005000000000202', 2000), null, 'GB', buyer), /takes too long/);
  fakeAliExpress(t, { productOpts: { stock: 2 } });
  await assert.rejects(V.adopt(V.seal('1005000000000203', 2000), null, 'GB', buyer), /stock/);
});

test('fast camera search returns an exact result before background import review finishes', async (t) => {
  const match = { ...ROWS[0], id: '1005000000000401' };
  const calls = fakeAliExpress(t, { rows: [match], imageError: null });
  const cj = require('../src/services/suppliers/cj');
  const cjSearch = t.mock.method(cj, 'search', async () => ({ items: [] }));
  t.mock.method(aes, 'publish', async (seller, { link }) => db.listings.insert({ seller_id: seller.id, source: 'aliexpress', fulfillment: 'direct', ae_product_id: link, title: 'Imported kit', images: product(link).images, currency: 'usd', status: 'pending_review', skus: product(link).skus }));
  const src = require('../src/services/suppliers/sourcing');
  let release;
  let reached;
  const waiting = new Promise((resolve) => { reached = resolve; });
  t.mock.method(src, 'curate', () => { reached(); return new Promise((resolve) => { release = resolve; }); });
  const args = { image: 'data:image/jpeg;base64,/9j/4AAQ', recognized: MOTO, country: 'GB', aliOnly: true };
  const guest = await V.find(args);
  assert.equal(guest.items[0].importing, undefined);
  const result = await V.find({ ...args, buyer: { role: 'buyer', id: 'usr_fast_camera' } });
  assert.equal(result.items[0].importing, true);
  assert.equal(calls.words.length, 0);
  assert.equal(cjSearch.mock.callCount(), 0);
  await waiting;
  const pending = db.listings.find((l) => l.ae_product_id === match.id);
  assert.equal(pending.status, 'pending_review');
  assert.deepEqual(pending.skus.map((sku) => sku.ae_sku_id), ['1']);
  const status = await V.quotes([result.items[0].ref], 'GB', true);
  assert.equal(status.quotes[0].price_status, 'review');
  release(null);
  await new Promise((resolve) => setImmediate(resolve));
  db.listings.remove(pending.id);
});

test('shop page: the photo search starts at once, sends the photo to KINAN search and fills prices card by card', async () => {
  const html = require('./shop-source')();
  assert.doesNotMatch(html.slice(html.indexOf('// ---------- search by photo'), html.indexOf('async function walletPage(')), /AliExpress|aliexpress\.com/);
  const code = html.slice(html.indexOf('async function searchPhoto('), html.indexOf('function photoCard('));
  const calls = [];
  const context = {
    photoSearchVersion: 0, aiConsent: async () => true, photoResult: null, window: { KinanCountry: 'MT' }, location: { hash: '#/photo' },
    shrinkPhoto: async (f, max) => (max ? 'data:image/jpeg;base64,' + 'A'.repeat(max === 640 ? 200000 : 4000) : 'image-bytes'), photoPage() {}, paintPhotoCards() {}, toast() {},
    api: async (url, method, body) => {
      calls.push({ url, body });
      if (url === '/api/search/image') return { query: 'dog harness', alternatives: ['pet harness'], criteria: { required: [['harness']] } };
      if (url === '/api/search/image/products') return { status: 'ok', items: [{ ref: 'vp_a', match: 'exact', price_status: 'pending' }, { ref: 'vp_b', match: 'similar', price_status: 'pending' }] };
      return { quotes: body.refs.map((ref) => ({ ref, price_status: 'ready', price: 9.99, currency: 'usd' })) };
    }
  };
  await vm.runInNewContext(code + '\nsearchByPhoto({ name: "photo" });', context);
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(JSON.parse(JSON.stringify(calls.map((c) => c.url))), ['/api/search/image', '/api/search/image/products', '/api/search/image/quotes']);
  assert.equal(calls[0].body.include_catalog, true);
  assert.match(html, /capture="environment" id="scamcapture"/);
  assert.match(html, /data-picker="scamfile"/);
  assert.equal(calls[1].body.image, undefined, 'the full photo is not sent twice');
  assert.equal(calls[1].body.search_image, 'data:image/jpeg;base64,' + 'A'.repeat(4000), 'a copy under 100 KB for the supplier image search');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[2].body)), { refs: ['vp_a', 'vp_b'] });
  assert.deepEqual(context.photoResult.items.map((x) => x.price), [9.99, 9.99]);
  assert.ok(html.includes("[/^#\\/photo\\/item\\/([\\w-]+)$/, photoItemPage]"), 'the KINAN product page route exists');
  calls.length = 0;
  context.api = async (url) => {
    calls.push({ url });
    return { query: 'dog harness', items: [{ listing_id: 'lst_dog', match: 'exact', price_status: 'ready' }] };
  };
  await vm.runInNewContext('searchByPhoto({ name: "photo" });', context);
  assert.deepEqual(calls.map((call) => call.url), ['/api/search/image']);
  assert.equal(context.photoResult.items[0].listing_id, 'lst_dog');
});

test('image search: flat documented parameters, the older method name as fallback, 100 KB limit, back-off', async (t) => {
  fakeAliExpress(t, { imageError: null });
  const seen = [];
  t.mock.method(aeClient, 'call', async (method, params) => {
    seen.push({ method, params });
    if (method === 'aliexpress.ds.image.searchV2') throw new aeClient.AliExpressError('Invalid method', { code: 'InvalidApi' });
    return { result: { data: { products: { product: [{ product_id: ROWS[0].id, product_title: ROWS[0].title, product_main_image_url: ROWS[0].image, lastest_volume: '1500' }] } } } };
  });
  const small = 'data:image/jpeg;base64,/9j/4AAQ';
  const r = await V.find({ image: small, recognized: MOTO, country: 'GB' });
  assert.deepEqual(seen.map((x) => x.method), ['aliexpress.ds.image.searchV2', 'aliexpress.ds.image.search']);
  assert.deepEqual(Object.keys(seen[1].params).sort(), ['image_file_bytes', 'product_cnt', 'shpt_to', 'sort', 'target_currency', 'target_language']);
  assert.equal(seen[1].params.image_file_bytes, '/9j/4AAQ', 'raw base64, no data: prefix and no param0 wrapper');
  assert.equal(seen[1].params.shpt_to, 'GB');
  assert.equal(V.capability().image_search.method, 'aliexpress.ds.image.search');
  assert.equal(r.items[0].title, 'Motorcycle Brake Lever and Handlebar Grips Kit CNC');
  await V.find({ image: small, recognized: MOTO, country: 'GB' });
  assert.deepEqual(seen.slice(2).map((x) => x.method), ['aliexpress.ds.image.search'], 'the method that answered is remembered');
  // over 100 KB: not sent to AliExpress at all
  seen.length = 0;
  await V.find({ image: 'data:image/jpeg;base64,' + 'A'.repeat(140 * 1024), recognized: MOTO, country: 'GB' });
  assert.equal(seen.length, 0);
  // any other failure: one hour without image search, shoppers do not wait for it
  t.mock.method(aeClient, 'call', async (method) => { seen.push({ method }); throw new Error('System Error'); });
  await V.find({ image: small, recognized: MOTO, country: 'GB' });
  await V.find({ image: small, recognized: MOTO, country: 'GB' });
  assert.equal(seen.length, 1);
  assert.equal(V.capability().image_search.status, 'error');
  assert.ok(V.capability().image_search.off_until > Date.now() + 50 * 60e3);
});
