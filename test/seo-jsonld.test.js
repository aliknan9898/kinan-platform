'use strict';
/* Product JSON-LD and robots/sitemap guards: safe escaping, no zero or fake ratings, breadcrumb, private areas closed. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-ld-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';
const db = require('../src/db');
const seo = require('../src/seo');

const seller = db.sellers.insert({ status: 'active', shop_name: 'Atlas </script><script>alert(1)</script>' });
const l = db.listings.insert({ seller_id: seller.id, status: 'active', title: 'Lamp </script><img src=x onerror=alert(1)>', category: 'home', description: '<p>Bright</p>', images: ['https://img.example/a.jpg'],
  skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 12.5, stock: 3 }] });
const blocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('JSON-LD cannot close its script tag, whatever the title or shop name', () => {
  const html = seo.productJsonLd(l, seller);
  assert.strictEqual((html.match(/<\/script>/g) || []).length, blocks(html).length, 'only the closing tags we wrote');
  assert.doesNotMatch(html, /<img|<script>alert/);
  const [product] = blocks(html);
  assert.strictEqual(product.name, l.title, 'the text survives intact after decoding');
});

test('no aggregateRating without real reviews', () => {
  const [product] = blocks(seo.productJsonLd(l, seller));
  assert.strictEqual(product['@type'], 'Product');
  assert.ok(!('aggregateRating' in product));
  assert.strictEqual(product.offers.availability, 'https://schema.org/InStock');
});

test('breadcrumb: home, category, product with absolute public URLs', () => {
  const crumbs = blocks(seo.productJsonLd(l, seller)).find((b) => b['@type'] === 'BreadcrumbList');
  assert.ok(crumbs);
  const items = crumbs.itemListElement;
  assert.deepStrictEqual(items.map((x) => x.position), items.map((_, i) => i + 1));
  assert.strictEqual(items[0].item, 'https://kinan.example/');
  assert.strictEqual(items.at(-1).item, `https://kinan.example/p/${l.id}`);
  assert.ok(items.every((x) => x.item.startsWith('https://kinan.example/')));
});

test('robots closes private areas and the sitemap lists no private page', () => {
  const r = seo.robots();
  for (const p of ['/admin', '/seller', '/warehouse', '/api/', '/invoice/']) assert.match(r, new RegExp(`Disallow: ${p.replace(/\//g, '\\/')}`));
  const map = seo.sitemap();
  assert.match(map, new RegExp(`/p/${l.id}<`));
  assert.doesNotMatch(map, /\/(admin|api|checkout|cart|pay|orders|account|wallet|track)\b/);
});
