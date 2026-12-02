'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync(require.resolve('../public/shop.html'), 'utf8');
const router = html.slice(html.indexOf('const browsingPage ='), html.indexOf('function requireBuyer('));

function harness() {
  let view;
  class View {
    strips = [{ scrollLeft: 0 }];
    events = [];
    cloneNode() { return new View(); }
    replaceWith(next) { view = next; }
    dispatchEvent(event) { this.events.push(event.type); }
  }
  view = new View();
  const renders = [];
  const render = async () => { renders.push(context.location.hash); };
  const context = {
    routes: [[/^#\/$/, render], [/^#\/search\/(.*)$/, render], [/^#\/p\/(.*)$/, render]],
    window: { scrollY: 0, KinanCountry: 'MT', scrollTo(_, y) { this.scrollY = y; }, addEventListener() {} },
    history: { scrollRestoration: 'auto' }, location: { hash: '#/' }, Event,
    renderTabbar() {}, renderLocaleChip() {}, sessionReady: null, me: null,
    Locale: { get: () => ({ currency: 'EUR' }) }, hasAddress: () => false,
    Search: { set: (q) => { context.query = q; } }, filters: { sort: 'new' }, lyRoute: '',
    $: () => view, $$: (_, root) => root.strips,
  };
  vm.createContext(context);
  vm.runInContext(router, context);
  return { context, renders, current: () => view, go(hash) {
    context.location.hash = hash;
    return vm.runInContext('route()', context);
  } };
}

test('returning to a search keeps its rendered nodes, filters and scroll without a second load', async () => {
  const { context, renders, current, go } = harness();
  await go('#/search/desk%20lamp');
  const results = current();
  results.strips[0].scrollLeft = 160;
  context.window.scrollY = 1860;
  context.filters = { sort: 'price_asc' };
  await go('#/p/lamp');
  assert.equal(context.window.scrollY, 0);
  assert.notEqual(current(), results);
  context.filters = { sort: 'new' };
  await go('#/search/desk%20lamp');
  assert.equal(current(), results);
  assert.equal(context.window.scrollY, 1860);
  assert.equal(results.strips[0].scrollLeft, 160);
  assert.equal(context.filters.sort, 'price_asc');
  assert.equal(context.query, 'desk lamp');
  assert.deepEqual(results.events, ['browsehide', 'browseshow']);
  assert.deepEqual(renders, ['#/search/desk%20lamp', '#/p/lamp']);
});

test('returning in a different delivery market renders fresh results and starts at the top', async () => {
  const { context, renders, current, go } = harness();
  await go('#/');
  const previous = current();
  context.window.scrollY = 900;
  await go('#/p/lamp');
  context.window.KinanCountry = 'GB';
  await go('#/');
  assert.notEqual(current(), previous);
  assert.equal(context.window.scrollY, 0);
  assert.deepEqual(renders, ['#/', '#/p/lamp', '#/']);
});
