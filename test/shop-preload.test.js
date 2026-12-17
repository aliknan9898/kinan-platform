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
  const seller = require('../src/services/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '77', title: 'Preload lamp', currency: 'usd',
    ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['https://ae01.alicdn.com/kf/lamp.jpg'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 5, stock: 5 }] });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const html = await (await fetch(`http://127.0.0.1:${server.address().port}/p/${l.id}`)).text();
    assert.match(html, /<link rel="preload" as="image" href="https:\/\/ae01\.alicdn\.com\/kf\/lamp\.jpg_640x640q75\.jpg_\.webp" fetchpriority="high" referrerpolicy="no-referrer">/);
    assert.match(html, /<link rel="modulepreload" href="\/assets\/route-pdp\.js\?v=\w+">/);
  } finally { server.close(); }
});
