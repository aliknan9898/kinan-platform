'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../public/shop.html'), 'utf8');
const helper = html.slice(html.indexOf('async function paintDealCards('), html.indexOf('async function dealsPage('));
const route = html.slice(html.indexOf('const browsingPage ='), html.indexOf('function requireBuyer('));

test('home starts deals before waiting for the main catalogue response', async () => {
  const block = html.slice(html.indexOf("  const dealStrip = v.querySelector"), html.indexOf("  const seen = v.querySelector('#seenrow')"));
  const events = [];
  let release;
  const pending = new Promise((resolve) => { release = resolve; });
  const result = vm.runInNewContext('(async () => {' + block + '})()', {
    v: { querySelector: () => ({}) },
    paintDealCards: () => { events.push('deals'); },
    load: () => { events.push('catalogue'); return pending; }
  });
  assert.deepEqual(events, ['deals', 'catalogue']);
  release(true);
  await result;
});

test('the deals page opens while session verification is still pending', async () => {
  let opened = false;
  await vm.runInNewContext(route + '\nroute()', {
    location: { hash: '#/deals' },
    sessionReady: new Promise(() => {}),
    renderTabbar() {},
    $: () => ({}),
    routes: [[/^#\/deals$/, () => { opened = true; }]],
    me: null,
    history: {},
    Locale: { get: () => ({}) },
    hasAddress: () => false,
    window: { scrollTo() {}, addEventListener() {} }
  });
  assert.equal(opened, true);
});

test('a failed deals request can be retried and a detached shelf is never updated', async () => {
  let attempts = 0;
  const paint = vm.runInNewContext(helper + '\npaintDealCards', {
    cfg: { deals: { ids: ['one', 'two'] } },
    AbortController, setTimeout, clearTimeout,
    KinanLang: { t: (key) => key },
    productCard: (item) => item.id,
    api: async (url, method, body, options) => {
      assert.equal(url, '/api/catalog/many?ids=one%2Ctwo');
      assert.ok(options.signal);
      if (++attempts === 1) throw Error('network');
      return { items: [{ id: 'one' }, { id: 'two' }] };
    }
  });
  const button = {};
  const shelf = { isConnected: true, querySelector: () => button };
  await paint(shelf, { shelf: true });
  assert.match(shelf.innerHTML, /Try again/);
  await button.onclick();
  assert.equal(shelf.innerHTML, 'onetwo');
  shelf.isConnected = false;
  shelf.innerHTML = 'unchanged';
  await paint(shelf, { shelf: true });
  assert.equal(shelf.innerHTML, 'unchanged');
});
