'use strict';
/* Product pages preload the main photo at the exact URL the page renders (server and browser resize rules match). */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'preload-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';
const { sizedImage } = require('../src/server');

const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'common.js'), 'utf8');
const body = src.match(/function sized\(u, w = 350\) \{[\s\S]*?\n {4}return u;\n {2}\}/)[0];
const sized = new Function(`${body}; return sized;`)();

test('server resize rule matches the browser one', () => {
  for (const u of ['https://ae01.alicdn.com/kf/abc.jpg', 'https://ae-pic-a1.aliexpress-media.com/kf/x.png', 'https://cf.cjdropshipping.com/a/b.jpg',
    'https://cf.cjdropshipping.com/a/b.jpg?x=1', 'https://img.example/a.jpg', '/assets/icon-512.png', 'http://ae01.alicdn.com/kf/abc.jpg', 'not a url']) {
    assert.strictEqual(sizedImage(u, 640), sized(u, 640), u);
  }
});

test('a product page head preloads the resized main photo and the product module', async () => {
  const { server } = require('../src/server');
  const db = require('../src/db');
  const seller = require('../src/services/orders/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '77', title: 'Preload lamp', currency: 'usd',
    ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['https://ae01.alicdn.com/kf/lamp.jpg'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 5, stock: 5 }] });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/p/${l.id}`)).text();
    assert.match(html, /<link rel="preload" as="image" href="https:\/\/ae01\.alicdn\.com\/kf\/lamp\.jpg_640x640q75\.jpg_\.webp" fetchpriority="high" referrerpolicy="no-referrer">/);
    assert.match(html, /<link rel="modulepreload" href="\/assets\/route-pdp\.js\?v=\w+">/);
  } finally { server.close(); }
});

test('product data is embedded only for a known delivery country, identical to the API answer', async () => {
  const { server } = require('../src/server');
  const db = require('../src/db');
  const seller = require('../src/services/orders/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '78', title: 'Lamp </script><script>alert(1)</script>', currency: 'usd',
    ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['https://ae01.alicdn.com/kf/l2.jpg'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 7, stock: 5 }] });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = async (cookie) => (await fetch(`${base}/p/${l.id}`, { headers: cookie ? { cookie } : {} })).text();
  try {
    const html = await page('other=1; kn_cc=DE');
    const m = html.match(/<script type="application\/json" id="kn-pdp" data-cc="DE">([\s\S]*?)<\/script>/);
    assert.ok(m, 'embedded for DE');
    assert.doesNotMatch(m[1], /<\/script>|<script/i, 'cannot break out of its tag');
    const api = await (await fetch(`${base}/api/catalog/${l.id}?prefetch=1`, { headers: { 'X-Kinan-Country': 'DE' } })).json();
    const embedded = JSON.parse(m[1]);
    assert.deepStrictEqual([embedded.min_price, embedded.currency, embedded.skus], [api.min_price, api.currency, api.skus], 'same prices as the API for that country');
    for (const c of ['', 'kn_cc=ZZ', 'kn_cc=de', 'kn_cc=DE<x']) assert.doesNotMatch(await page(c), /id="kn-pdp"/, `nothing for "${c}"`);
  } finally { server.close(); }
});

test('the shop uses embedded data only for the same country, once', () => {
  const core = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'core.js'), 'utf8');
  assert.match(core, /el\.dataset\.cc !== \(window\.KinanCountry \|\| ''\)/);
  assert.match(core, /el\.remove\(\)/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'route-pdp.js'), 'utf8'), /let p = Pdp\.fresh\(id\) \|\| Pdp\.embedded\(id\);\n[\s\S]{0,400}Pdp\.revalidate\(id, p\)/);
});
