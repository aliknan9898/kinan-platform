'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const supplierSearch = require('../src/services/catalog/visualSuppliers');

test('camera results come only from AliExpress, as KINAN cards with no supplier link or id', async (t) => {
  const calls = [];
  require('../src/services/catalog/visualCatalog')._reset(); require('../src/services/catalog/visualSuppliers')._reset();
  t.mock.method(require('../src/cj/client'), 'enabled', () => { throw Error('CJ must not be used'); });
  t.mock.method(require('../src/ebay/client'), 'connected', () => { throw Error('eBay must not be used'); });
  t.mock.method(require('../src/services/suppliers/aliexpress'), 'apiReady', () => true);
  t.mock.method(require('../src/services/suppliers/aeSourcing'), 'search', async (query, country) => {
    calls.push([query, country]);
    return [
      { id: '1005001234567', title: 'Harness', image: '//ae01.alicdn.com/harness.jpg', price: 2 },
      { id: '1005001234568', title: 'Small harness', image: 'https://ae01.alicdn.com.other.test/a.jpg' }
    ];
  });
  const [result] = await supplierSearch.search('dog harness', 'MT', { required: [['harness']] });
  assert.equal(result.source, 'kinan');
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.items.map((x) => [x.title, x.image]), [['Harness', 'https://ae01.alicdn.com/harness.jpg'], ['Small harness', null]]);
  assert.doesNotMatch(JSON.stringify(result), /aliexpress\.com|1005001234567/);
  await supplierSearch.search('dog harness', 'MT', { required: [['harness']] });
  assert.deepEqual(calls, [['dog harness', 'MT']], 'cached for five minutes');
});

test('rejects invalid countries and reports an unavailable AliExpress connection', async (t) => {
  t.mock.method(require('../src/services/suppliers/aliexpress'), 'apiReady', () => false);
  await assert.rejects(supplierSearch.search('dog harness', 'XX'), /delivery country/);
  await assert.rejects(supplierSearch.search('https://bad.example?x=1', 'MT'), /Invalid product search/);
  assert.deepEqual(await supplierSearch.search('dog harness', 'MT'), [{ source: 'kinan', status: 'unavailable', items: [] }]);
});

test('a photographed motorcycle kit requires the correct vehicle and both components', (t) => {
  const visual = require('../src/services/catalog/visual');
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
  t.mock.method(require('../src/services/catalog/catalog'), 'rankedProducts', (country, score) => titles.filter((title) => score({ title })));
  assert.deepEqual(visual.match(data), titles.slice(0, 2));
});

test('applies the photographed product constraints to supplier results before display', async (t) => {
  require('../src/services/catalog/visualCatalog')._reset(); require('../src/services/catalog/visualSuppliers')._reset();
  t.mock.method(require('../src/services/suppliers/aliexpress'), 'apiReady', () => true);
  t.mock.method(require('../src/services/suppliers/aeSourcing'), 'search', async () => [
    { id: '1005000000321', title: 'Bicycle Brake Lever and Grips' },
    { id: '1005000000322', title: 'Motorcycle Handlebar Grips' },
    { id: '1005000000323', title: 'Motorcycle Brake Levers and Grips Kit' }
  ]);
  const [result] = await supplierSearch.search('motorcycle brake lever grip kit', 'MT', {
    required: [['motorcycle'], ['brake lever', 'brake levers'], ['grip', 'grips']], excluded: ['bicycle']
  });
  assert.deepEqual(result.items.map((x) => x.title), ['Motorcycle Brake Levers and Grips Kit']);
  assert.match(result.items[0].ref, /^vp_/);
});

test('AliExpress text search forwards the main product photo from the API response', async (t) => {
  t.mock.method(require('../src/services/suppliers/aliexpress'), 'token', async () => 'test-token');
  t.mock.method(require('../src/aliexpress/client'), 'call', async (method) => {
    assert.equal(method, 'aliexpress.ds.text.search');
    return { result: { products: [{ itemId: '1005001234567', title: 'Harness', itemMainPicUrl: 'https://ae01.alicdn.com/item.jpg' }] } };
  });
  const [item] = await require('../src/services/suppliers/aeSourcing').search('dog harness', 'MT');
  assert.equal(item.image, 'https://ae01.alicdn.com/item.jpg');
});
