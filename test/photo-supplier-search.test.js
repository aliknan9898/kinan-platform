'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const supplierSearch = require('../src/services/visualSuppliers');

test('searches connected providers by keywords, isolates failures, and strips unexpected URLs and wholesale data', async (t) => {
  const calls = [];
  t.mock.method(require('../src/cj/client'), 'enabled', () => true);
  t.mock.method(require('../src/services/cj'), 'search', async (params) => {
    calls.push(['cj', params]);
    return { items: [
      { pid: 'CJ123', title: 'Harness', cost: 1.5, image: 'data:image/png;base64,abc' },
      { pid: 'CJ123', title: 'Harness', cost: 1.5 },
      { pid: 'javascript:alert(1)', title: 'Bad' }
    ] };
  });
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => true);
  t.mock.method(require('../src/services/aeSourcing'), 'search', async (query, country) => {
    calls.push(['ae', query, country]);
    throw Error('provider is offline');
  });
  const ebay = require('../src/ebay/client');
  t.mock.method(ebay, 'connected', () => true);
  t.mock.method(ebay, 'env', () => 'production');
  t.mock.method(ebay, 'api', async (method, route, body, options) => {
    calls.push(['ebay', method, route, body, options.query]);
    return { itemSummaries: [
      { title: 'Harness', itemWebUrl: 'https://www.ebay.co.uk/itm/Harness/123456789?tracking=value' },
      { title: 'Bad', itemWebUrl: 'https://www.ebay.co.uk.attacker.test/itm/123456789' }
    ] };
  });
  const results = await supplierSearch.search('dog harness', 'MT');
  assert.deepEqual(results, [
    { source: 'cj', status: 'ok', items: [{ title: 'Harness', url: 'https://cjdropshipping.com/product/-p-CJ123.html' }] },
    { source: 'aliexpress', status: 'unavailable', items: [] },
    { source: 'ebay', status: 'ok', items: [{ title: 'Harness', url: 'https://www.ebay.co.uk/itm/Harness/123456789' }] }
  ]);
  assert.deepEqual(calls, [
    ['cj', { q: 'dog harness', country: 'MT', size: 12 }],
    ['ae', 'dog harness', 'MT'],
    ['ebay', 'GET', '/buy/browse/v1/item_summary/search', undefined, { q: 'dog harness', filter: 'deliveryCountry:MT', limit: '12' }]
  ]);
  await supplierSearch.search('dog harness', 'MT');
  assert.equal(calls.filter(([provider]) => provider === 'cj').length, 1);
});

test('rejects invalid countries and skips unconnected providers', async (t) => {
  t.mock.method(require('../src/cj/client'), 'enabled', () => false);
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => false);
  t.mock.method(require('../src/ebay/client'), 'connected', () => false);
  await assert.rejects(supplierSearch.search('dog harness', 'XX'), /delivery country/);
  await assert.rejects(supplierSearch.search('https://bad.example?x=1', 'MT'), /Invalid product search/);
  assert.deepEqual(await supplierSearch.search('dog harness', 'MT'), []);
});

test('the shop renders local matches before supplier responses and never forwards the photo to suppliers', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/shop.html'), 'utf8');
  const code = html.slice(html.indexOf('async function searchByPhoto('), html.indexOf('function supplierPhotoResults('));
  let finishSuppliers;
  const supplierPending = new Promise((resolve) => { finishSuppliers = resolve; });
  const calls = [];
  const renders = [];
  const context = {
    photoSearchVersion: 0, photoResult: null, window: { KinanCountry: 'MT' }, location: { hash: '#/photo' },
    shrinkPhoto: async () => 'image-bytes',
    photoPage: () => { renders.push(context.photoResult); },
    api: async (url, method, body) => {
      calls.push({ url, body });
      return url.endsWith('/suppliers') ? supplierPending : { query: 'dog harness', items: ['local'] };
    },
    $: () => null
  };
  const pending = vm.runInNewContext(code + '\nsearchByPhoto({ name: "photo" });', context);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    { url: '/api/search/image', body: { image: 'image-bytes' } },
    { url: '/api/search/image/suppliers', body: { query: 'dog harness' } }
  ]);
  assert.deepEqual(renders.at(-1).items, ['local']);
  assert.equal(renders.at(-1).supplierLoading, true);
  finishSuppliers({ providers: [] });
  await pending;
  assert.equal(context.photoResult.supplierLoading, false);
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
  t.mock.method(require('../src/cj/client'), 'enabled', () => true);
  t.mock.method(require('../src/services/aliexpress'), 'apiReady', () => false);
  t.mock.method(require('../src/ebay/client'), 'connected', () => false);
  t.mock.method(require('../src/services/cj'), 'search', async () => ({ items: [
    { pid: 'CJ321', title: 'Bicycle Brake Lever and Grips' },
    { pid: 'CJ322', title: 'Motorcycle Handlebar Grips' },
    { pid: 'CJ323', title: 'Motorcycle Brake Levers and Grips Kit' }
  ] }));
  const [result] = await supplierSearch.search('motorcycle brake lever grip kit', 'MT', {
    required: [['motorcycle'], ['brake lever'], ['grip']], excluded: ['bicycle']
  });
  assert.equal(result.items.length, 1);
  assert.match(result.items[0].url, /CJ323/);
});
