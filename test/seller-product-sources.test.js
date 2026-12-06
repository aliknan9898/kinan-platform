const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sellerPage = fs.readFileSync(path.join(__dirname, '../public/seller.html'), 'utf8');
const addStart = sellerPage.slice(sellerPage.indexOf('function addStart()'), sellerPage.indexOf('const catSelect'));

test('Seller shows one product source at a time and keeps the active form after an import error', async () => {
  const view = {};
  let panels;
  const elements = new Map();
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, {});
    return elements.get(selector);
  };
  const errorMessage = 'Supplier preview is unavailable';
  const context = {
    $: (selector) => selector === '#view' ? view : element(selector),
    $$: (selector, root) => {
      assert.equal(selector, '[data-product-source]');
      assert.equal(root, view);
      panels = Array.from(view.innerHTML.matchAll(/data-product-source="([^"]+)"( hidden)?>/g),
        ([, productSource, hidden]) => ({ dataset: { productSource }, hidden: Boolean(hidden) }));
      return panels;
    },
    cfg: { taobao_kinan: true, aliexpress: { import: true }, cj: true, banggood: true },
    shop: { supplier_imports: true },
    esc: String,
    wireConnect() {},
    async api(route, method, body) {
      if (route === '/api/seller/ebay') return { products: [] };
      assert.equal(route, '/api/seller/products/preview');
      assert.equal(method, 'POST');
      assert.equal(body.link, '123456789');
      throw new Error(errorMessage);
    },
  };
  vm.runInNewContext(addStart + '\naddStart();', context);
  const source = element('#product-source');
  const visible = () => panels.filter((panel) => !panel.hidden).map((panel) => panel.dataset.productSource);
  const choices = ['kinan', 'taobao', 'aliexpress', 'cj', 'banggood', 'manual', 'csv', 'ebay'];
  const select = view.innerHTML.match(/<select id="product-source">([\s\S]*?)<\/select>/)[1];
  assert.deepEqual(Array.from(select.matchAll(/<option value="([^"]+)"/g), ([, key]) => key), choices);
  assert.deepEqual(visible(), ['kinan']);
  for (const key of choices) {
    source.value = key;
    source.onchange();
    assert.deepEqual(visible(), [key]);
  }
  source.value = 'taobao';
  source.onchange();
  const markup = view.innerHTML;
  await element('#lf').onsubmit({ preventDefault() {}, target: { link: { value: '123456789' } } });
  assert.equal(view.innerHTML, markup);
  assert.deepEqual(visible(), ['taobao']);
  assert.equal(element('#taobao-import-error').textContent, errorMessage);
  assert.equal(element('#go').disabled, false);
});
