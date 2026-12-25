const assert = require('node:assert/strict');
const test = require('node:test');
const { preview, extractProduct } = require('../src/services/catalog/productPage');

const url = new URL('https://shop.example/item');
const schema = (data) => `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
const product = { '@type': 'Product', name: 'Bamboo tray', description: '<p>Handmade tray</p>', offers: { price: '12.50', priceCurrency: 'EUR' } };

test('external preview reads declared product details and preserves the source currency', async () => {
  const requested = [];
  const result = await preview(url.href, async (u) => {
    requested.push(u.href);
    return requested.length === 1 ? { redirect: '/product' } : { html: schema({ '@graph': [product] }) };
  });
  assert.deepEqual(requested, [url.href, 'https://shop.example/product']);
  assert.deepEqual(result, { title: 'Bamboo tray', description: 'Handmade tray', price: 12.5, currency: 'EUR', host: 'shop.example' });
});

test('external preview rejects unrelated, ambiguous or incomplete product prices', () => {
  assert.equal(extractProduct(schema({ '@type': 'WebSite', name: 'Store' }), url), null);
  assert.equal(extractProduct(schema([product, { ...product, name: 'Other item' }]), url), null);
  assert.equal(extractProduct(schema({ ...product, offers: { price: '10' } }), url).price, null);
});

test('external preview rejects non-public URLs before making outbound requests, including on redirects', async () => {
  let requests = 0;
  const redirect = async () => { requests++; return { redirect: 'https://localhost/item' }; };
  await assert.rejects(preview('http://shop.example/item', redirect), { status: 400 });
  await assert.rejects(preview('https://shop.example:444/item', redirect), { status: 400 });
  await assert.rejects(preview('https://localhost/item', redirect), { status: 400 });
  assert.equal(requests, 0);
  await assert.rejects(preview(url.href, redirect), { status: 422 });
  assert.equal(requests, 1);
});
