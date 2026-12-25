const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { directory } = require('../src/services/suppliers/sellerProductSources');

const sellerPage = fs.readFileSync(path.join(__dirname, '../public/seller.html'), 'utf8');
const notice = sellerPage.slice(sellerPage.indexOf('function offerNotice'), sellerPage.indexOf('async function catalogAdd'));
const importer = notice + sellerPage.slice(sellerPage.indexOf('const sourceDomains'), sellerPage.indexOf('const catSelect'));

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
  assert.equal(classify('kinan.shop/p/lst_123').link, 'https://kinan.shop/p/lst_123');
});

function mountLinkForm(handle) {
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
    setTimeout: (callback) => queueMicrotask(callback),
    catalogAdd: (...args) => { requests.push(args); return Promise.resolve(); },
    K: { img: (url) => `<img src="${url}">` },
    money: (price, currency) => `${price} ${currency}`,
    plain: String,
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
    KinanUI: require('../public/assets/ui.js'),
    wireConnect() {},
    async api(route, method, body) {
      if (route === '/api/seller/ebay') return { products: [] };
      requests.push([route, method, { ...body }]);
      return handle(route);
    },
  };
  vm.runInNewContext(importer + '\naddStart();', context);
  const input = element('#product-link');
  const form = element('#product-link-form');
  const submit = () => form.onsubmit({ preventDefault() {} });
  return { input, form, submit, requests, panels, element, view };
}

test('one Seller link field previews a supplier and preserves the link when the request fails', async () => {
  const { input, submit, requests, panels, element } = mountLinkForm(() => {
    throw new Error('Supplier preview is unavailable');
  });
  input.value = 'https://item.taobao.com/item.htm?id=123456789';
  await submit();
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
  assert.equal(sources.find((source) => source.id === 'ebay'), undefined);
  for (const { logo } of directory({})) assert.ok(fs.existsSync(path.join(__dirname, '../public', logo)), logo);
  const card = vm.runInNewContext(importer + '\nproductToolCard;', { esc: String });
  assert.match(card({ id: 'new-supplier', label: 'New supplier', logo: '/assets/new.png', href: '#/new-supplier' }),
    /href="#\/new-supplier"[\s\S]*src="\/assets\/new.png"[\s\S]*New supplier/);
  assert.match(card(sources.find((source) => source.id === 'taobao')), /aria-controls="product-panel-taobao"[\s\S]*Currently unavailable/);
});

test('pasting a Kinan share link previews a store listing even outside the resale catalogue', async () => {
  const { input, form, submit, requests, element } = mountLinkForm((route) => {
    if (route === '/api/catalog/lst_123?prefetch=1') {
      return { title: 'Desk lamp', images: ['/image.jpg'], min_price: 19.99, currency: 'EUR' };
    }
    throw Object.assign(new Error('Outside the resale catalogue'), { status: 404 });
  });
  const pasted = new Promise((resolve) => {
    form.requestSubmit = () => resolve(submit());
  });
  input.onpaste();
  input.value = 'Desk lamp 「https://kinan.shop/p/lst_123?ref=123」';
  await pasted;
  assert.deepEqual(requests.map(([route]) => route), [
    '/api/seller/kinan-catalog/lst_123', '/api/catalog/lst_123?prefetch=1',
  ]);
  const preview = element('#external-product-preview').innerHTML;
  assert.match(preview, /Desk lamp/);
  assert.match(preview, /image\.jpg/);
  assert.match(preview, /19\.99 EUR/);
  assert.match(preview, /not available for resale/);
  assert.doesNotMatch(preview, /Set selling price/);
  assert.equal(input.readOnly, false);
});

test('a Kinan shop hash link offers pricing only when the listing has a catalogue offer', async () => {
  const { input, submit, requests, element, view } = mountLinkForm((route) => (
    { id: 'lst_original', title: 'Desk lamp', competing_offers: [{ shop_name: 'Casa Nova', price: 24.99, currency: 'EUR' }] }
  ));
  input.value = 'https://www.kinan.shop/shop#/p/lst_copy?ref=123';
  await submit();
  assert.deepEqual(requests.map(([route]) => route), [
    '/api/seller/kinan-catalog/lst_copy',
  ]);
  assert.match(element('#external-product-preview').innerHTML, /Casa Nova.*24\.99 EUR/);
  assert.match(element('#external-product-preview').innerHTML, /id="kinan-link-price"/);
  element('#kinan-link-price').onclick();
  assert.equal(requests.at(-1)[0], 'lst_original');
  assert.equal(requests.at(-1)[1], element('#kinan-link-pricing'));
  assert.ok(view.innerHTML.indexOf('id="product-panel-banggood"') < view.innerHTML.indexOf('id="product-tools"'));
  assert.ok(view.innerHTML.indexOf('id="external-product-preview"') < view.innerHTML.indexOf('id="product-tools"'));
  requests.length = 0;
  input.value = 'https://kinan.shop/shop?ref=lst_copy';
  await submit();
  assert.deepEqual(requests, []);
  assert.match(element('#product-link-error').textContent, /Paste the link of a product page/);
});

// One add-product box: the supplier tiles are gone; search by keywords or by photo opens the Kinan catalogue.
function mountSearch(recognize, consent = true) {
  let given = false;
  const view = {};
  const elements = new Map();
  const element = (selector) => {
    if (!elements.has(selector)) elements.set(selector, { isConnected: true, value: '', classList: { toggle() {} }, setAttribute() {}, removeAttribute() {} });
    return elements.get(selector);
  };
  const requests = [];
  const context = {
    URL, URLSearchParams,
    location: { hash: '#/add' },
    KinanLang: { t: (x) => x },
    $: (selector) => selector === '#view' ? view : element(selector),
    $$: () => [],
    cfg: {}, shop: { supplier_imports: true, product_sources: [{ id: 'taobao', label: 'Taobao / Tmall', panel: 'taobao' }, { id: 'kinan', label: 'Browse the Kinan catalogue', href: '#/catalog' }] },
    esc: String, wireConnect() {},
    KinanUI: require('../public/assets/ui.js'),
    aiConsent: async () => { given = consent; return consent; }, K: { aiAgreed: () => given },
    async api(route, method, body) {
      if (route === '/api/seller/ebay') return { products: [] };
      requests.push([route, method, JSON.parse(JSON.stringify(body))]);
      return recognize(body);
    },
  };
  vm.runInNewContext(importer + '\naddStart();', context);
  context.sellerSearchPhoto = async () => 'data:image/jpeg;base64,AAAA';
  return { context, view, element, requests };
}

test('the add page shows one box: no supplier tiles, manual and spreadsheet stay', () => {
  const { view } = mountSearch(() => ({}));
  for (const label of ['Taobao / Tmall', 'Browse the Kinan catalogue', 'data-product-tool="taobao"']) assert.ok(!view.innerHTML.includes(label), label);
  assert.ok(view.innerHTML.includes('Add manually'));
  assert.ok(view.innerHTML.includes('Upload a spreadsheet'));
  assert.ok(view.innerHTML.includes('id="product-link"'));
  assert.ok(view.innerHTML.includes('id="product-search"'));
  assert.ok(view.innerHTML.includes('id="product-photo"'));
});

test('keyword search opens the Kinan catalogue with the words', () => {
  const { context, element } = mountSearch(() => ({}));
  element('#product-search').value = '  desk lamp ';
  element('#product-search-form').onsubmit({ preventDefault() {} });
  assert.equal(context.location.hash, '#/catalog?q=desk+lamp');
  element('#product-search').value = '';
  element('#product-search-form').onsubmit({ preventDefault() {} });
  assert.equal(context.location.hash, '#/catalog');
});

test('photo search sends the photo for recognition, then searches the catalogue with the result', async () => {
  const { context, element, requests } = mountSearch(() => ({ query: 'ceramic table lamp', alternatives: [] }));
  const photo = element('#product-photo');
  photo.files = [{ type: 'image/jpeg' }];
  await photo.onchange();
  assert.deepEqual(requests, [['/api/search/image', 'POST', { image: 'data:image/jpeg;base64,AAAA' }]]);
  assert.equal(context.location.hash, '#/catalog?q=ceramic+table+lamp');
  assert.equal(photo.value, '', 'the same photo can be chosen again');
});

test('photo search asks for AI consent before the picker opens and sends nothing without it', async () => {
  for (const consent of [false, true]) {
    const { element, requests } = mountSearch(() => ({ query: 'lamp' }), consent);
    const photo = element('#product-photo'); let opened = 0; let stopped = 0;
    photo.click = () => { opened += 1; };
    const tap = () => photo.onclick({ preventDefault() { stopped += 1; } });
    await tap();
    assert.deepEqual([stopped, opened], [1, consent ? 1 : 0], 'the picker waits for the answer');
    if (consent) { await tap(); assert.equal(stopped, 1, 'later taps open the picker at once'); }
    photo.files = [{ type: 'image/jpeg' }];
    await photo.onchange();
    assert.equal(requests.length, consent ? 1 : 0);
  }
});

test('a photo with no recognised product shows a message and stays on the page', async () => {
  const { context, element } = mountSearch(() => ({ message: 'Try a clearer photo' }));
  const photo = element('#product-photo');
  photo.files = [{ type: 'image/png' }];
  await photo.onchange();
  assert.equal(context.location.hash, '#/add');
  assert.equal(element('#product-search-error').textContent, 'Try a clearer photo');
});
