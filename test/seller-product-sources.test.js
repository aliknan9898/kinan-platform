const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { directory } = require('../src/services/sellerProductSources');

const sellerPage = fs.readFileSync(path.join(__dirname, '../public/seller.html'), 'utf8');
const importer = sellerPage.slice(sellerPage.indexOf('const sourceDomains'), sellerPage.indexOf('const catSelect'));

test('Seller recognizes product links and mobile share text by their exact host domains', () => {
  const classify = vm.runInNewContext(importer + '\nclassifyProductLink;', { URL });
  for (const [source, link] of Object.entries({
    kinan: 'https://kinan.shop/#/p/lst_123',
    taobao: 'https://e.tb.cn/123',
    aliexpress: 'https://a.aliexpress.com/123',
    cj: 'https://www.cjdropshipping.com/product/example-p-12345678.html',
    banggood: 'https://www.banggood.com/example-p-12345678.html',
    external: 'https://aliexpress.com.example.org/product/123',
  })) {
    const result = classify('Share this product 「' + link + '」');
    assert.equal(result.source, source);
    assert.equal(result.link, link);
  }
  assert.equal(classify('https://kinan.shop@example.org/product/123'), null);
  assert.equal(classify('Missing product link'), null);
});

test('one Seller link field previews a supplier and preserves the link when the request fails', async () => {
  const view = {};
  const elements = new Map();
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, { isConnected: true, classList: { toggle() {} } });
    return elements.get(selector);
  };
  let panels;
  const requests = [];
  const context = {
    URL,
    $: (selector) => selector === '#view' ? view : element(selector),
    $$: (selector) => {
      if (selector === '[data-product-tool]' || selector === '.product-tool-mark img') return [];
      assert.equal(selector, '[data-product-source]');
      panels = Array.from(view.innerHTML.matchAll(/data-product-source="([^"]+)" hidden>/g),
        ([, productSource]) => ({ dataset: { productSource }, hidden: true }));
      return panels;
    },
    cfg: { taobao_kinan: true, aliexpress: { import: true }, cj: true, banggood: true },
    shop: { supplier_imports: true },
    esc: String,
    wireConnect() {},
    async api(route, method, body) {
      if (route === '/api/seller/ebay') return { products: [] };
      requests.push([route, method, { ...body }]);
      throw new Error('Supplier preview is unavailable');
    },
  };
  vm.runInNewContext(importer + '\naddStart();', context);
  const input = element('#product-link');
  input.value = 'https://item.taobao.com/item.htm?id=123456789';
  await element('#product-link-form').onsubmit({ preventDefault() {} });
  assert.deepEqual(requests, [['/api/seller/products/preview', 'POST', { link: input.value }]]);
  assert.deepEqual(panels.filter((panel) => !panel.hidden).map((panel) => panel.dataset.productSource), ['taobao']);
  assert.equal(input.value, 'https://item.taobao.com/item.htm?id=123456789');
  assert.equal(element('#taobao-import-error').textContent, 'Supplier preview is unavailable');
  assert.equal(element('#product-link-preview').disabled, false);
});

test('platform cards render registered tools with a local logo and an accessible action', () => {
  const sources = directory({ taobao: false, cj: true }, '/brand/ebay-icon?v=123');
  assert.equal(sources.find((source) => source.id === 'taobao').available, false);
  assert.equal(sources.find((source) => source.id === 'cj').available, true);
  assert.equal(sources.find((source) => source.id === 'ebay').logo, '/brand/ebay-icon?v=123');
  for (const { logo } of directory({})) assert.ok(fs.existsSync(path.join(__dirname, '../public', logo)), logo);
  const card = vm.runInNewContext(importer + '\nproductToolCard;', { esc: String });
  assert.match(card({ id: 'new-supplier', label: 'New supplier', logo: '/assets/new.png', href: '#/new-supplier' }),
    /href="#\/new-supplier"[\s\S]*src="\/assets\/new.png"[\s\S]*New supplier/);
  assert.match(card(sources.find((source) => source.id === 'taobao')), /aria-controls="product-panel-taobao"[\s\S]*Currently unavailable/);
});
