// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Regression: a signed-in customer with no orders saw "Something went wrong — ly is not defined" on #/orders
// (a leftover reference to the Libya orders list removed on 3 Dec 2026). The page must show "No orders yet".
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'route-orders.js'), 'utf8').replace(/^export \{[^}]*\};?\s*$/m, '');

async function renderOrders(list) {
  const view = { innerHTML: '' };
  const ctx = vm.createContext({
    $: (s) => (s === '#view' ? view : null),
    api: async () => list,
    requireBuyer: () => true,
    wireOrderSelect: () => {},
    esc: (x) => String(x ?? ''),
    money: (n, c) => `${c} ${n}`,
    pill: (l) => `<span>${l}</span>`,
    K: { img: () => '' },
    KinanUI: require('../public/assets/ui.js'),
    KinanLang: { t: (x) => x },
    ORDER_STATUS: {},
    document: { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, addEventListener: () => {}, removeEventListener: () => {} },
    window: { addEventListener: () => {} },
    addEventListener: () => {},
    console,
  });
  vm.runInContext(`${src}\nthis.ordersList = ordersList;`, ctx);
  await ctx.ordersList();
  return view.innerHTML;
}

test('an account with no orders sees "No orders yet", not an error', async () => {
  const html = await renderOrders([]);
  assert.match(html, /No orders yet/);
  assert.match(html, /Start shopping/);
});

test('the orders page source has no reference to the removed Libya list', () => {
  assert.doesNotMatch(src, /\bly\.length\b/);
});
