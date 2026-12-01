'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const supplierSearch = require('../src/services/visualSuppliers');

test('camera results come only from AliExpress and keep safe supplier images', async (t) => {
  const calls = [];
  t.mock.method(require('../src/cj/client'), 'enabled', () => { throw Error('CJ must not be used'); });
  t.mock.method(require('../src/ebay/client'), 'connected', () => { throw Error('eBay must not be used'); });
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => true);
  t.mock.method(require('../src/services/aeSourcing'), 'search', async (query, country) => {
    calls.push([query, country]);
    return [
      { id: '1005001234567', title: 'Harness', image: '//ae01.alicdn.com/harness.jpg', price: 2 },
      { id: '1005001234568', title: 'Small harness', image: 'https://ae01.alicdn.com.other.test/a.jpg' }
    ];
  });
  const result = await supplierSearch.search('dog harness', 'MT');
  assert.deepEqual(result, [{ source: 'aliexpress', status: 'ok', items: [
    { title: 'Harness', url: 'https://www.aliexpress.com/item/1005001234567.html', image: 'https://ae01.alicdn.com/harness.jpg' },
    { title: 'Small harness', url: 'https://www.aliexpress.com/item/1005001234568.html', image: null }
  ] }]);
  await supplierSearch.search('dog harness', 'MT');
  assert.deepEqual(calls, [['dog harness', 'MT']]);
});

test('rejects invalid countries and reports an unavailable AliExpress connection', async (t) => {
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => false);
  await assert.rejects(supplierSearch.search('dog harness', 'XX'), /delivery country/);
  await assert.rejects(supplierSearch.search('https://bad.example?x=1', 'MT'), /Invalid product search/);
  assert.deepEqual(await supplierSearch.search('dog harness', 'MT'), [{ source: 'aliexpress', status: 'unavailable', items: [] }]);
});

test('photo search shows only AliExpress results and sends only keywords to the supplier endpoint', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/shop.html'), 'utf8');
  const code = html.slice(html.indexOf('async function searchByPhoto('), html.indexOf('function photoPage('));
  const calls = [];
  const renders = [];
  const aliItem = { title: 'Ali product', image: 'https://ae01.alicdn.com/a.jpg' };
  const context = {
    photoSearchVersion: 0, photoResult: null, window: { KinanCountry: 'MT' }, location: { hash: '#/photo' },
    shrinkPhoto: async () => 'image-bytes',
    photoPage: () => { renders.push(context.photoResult); },
    api: async (url, method, body) => {
      calls.push({ url, body });
      return url.endsWith('/suppliers') ? { providers: [
        { source: 'cj', status: 'ok', items: ['other'] },
        { source: 'aliexpress', status: 'ok', items: [aliItem] }
      ] } : { query: 'dog harness', items: ['local'] };
    }
  };
  await vm.runInNewContext(code + '\nsearchByPhoto({ name: "photo" });', context);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { url: '/api/search/image', body: { image: 'image-bytes' } },
    { url: '/api/search/image/suppliers', body: { query: 'dog harness' } }
  ]);
  assert.deepEqual(renders.at(-1).items, [aliItem]);
});

test('a photographed motorcycle kit requires the correct vehicle and both components', (t) => {
  const visual = require('../src/services/visual');
  const data = {
    query: 'motorcycle brake levers handlebar grips',
    alternatives: ['motorbike brake lever grip kit'],
    required: [['motorcycle', 'motorbike'], ['brake lever'], ['grip']],
    excluded: ['bicycle', 'lever cover']
  };
  const titles = [
    'Motorcycle Brake Lever and Handlebar Grips Kit',
    'Motorbike Brake Levers + Grips Set',
    'Motorcycle Brake Lever Covers and Grips Set',
    'Motorcycle Handlebar Grips',
    'Bicycle Brake Lever and Grips'
  ];
  t.mock.method(require('../src/services/catalog'), 'rankedProducts', (country, score) => titles.filter((title) => score({ title })));
  assert.deepEqual(visual.match(data), titles.slice(0, 2));
});

test('applies the photographed product constraints to supplier results before display', async (t) => {
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => true);
  t.mock.method(require('../src/services/aeSourcing'), 'search', async () => [
    { id: '1005000000321', title: 'Bicycle Brake Lever and Grips' },
    { id: '1005000000322', title: 'Motorcycle Handlebar Grips' },
    { id: '1005000000323', title: 'Motorcycle Brake Levers and Grips Kit' }
  ]);
  const [result] = await supplierSearch.search('motorcycle brake lever grip kit', 'MT', {
    required: [['motorcycle'], ['brake lever'], ['grip']], excluded: ['bicycle']
  });
  assert.equal(result.items.length, 1);
  assert.match(result.items[0].url, /1005000000323/);
});

test('AliExpress text search forwards the main product photo from the API response', async (t) => {
  t.mock.method(require('../src/services/aliexpress'), 'token', async () => 'test-token');
  t.mock.method(require('../src/aliexpress/client'), 'call', async (method) => {
    assert.equal(method, 'aliexpress.ds.text.search');
    return { result: { products: [{ itemId: '1005001234567', title: 'Harness', itemMainPicUrl: 'https://ae01.alicdn.com/item.jpg' }] } };
  });
  const [item] = await require('../src/services/aeSourcing').search('dog harness', 'MT');
  assert.equal(item.image, 'https://ae01.alicdn.com/item.jpg');
});
