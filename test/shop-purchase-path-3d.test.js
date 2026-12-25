// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The way to a purchase in the 3D design: departments, cart, address, payment and the page after the payment.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const A = path.join(__dirname, '..', 'public', 'assets');
const read = (f) => fs.readFileSync(path.join(A, f), 'utf8');
const UI = require('../public/assets/ui.js');
const core = read('core.js');
const checkout = read('route-checkout.js');

test('every department and seller category has its own 3D object', () => {
  const map = vm.runInNewContext(`(${core.match(/const DEPT_OBJECT = (\{[\s\S]*?\n\});/)[1]})`);
  const sourcing = fs.readFileSync(path.join(__dirname, '..', 'src', 'services', 'suppliers', 'sourcing.js'), 'utf8');
  const ids = [...sourcing.matchAll(/^ {2}'?([\w-]+)'?: \{ en: '[^']+', ar: '[^']+', emoji/gm)].map((m) => m[1]);
  assert.ok(ids.length >= 26);
  for (const id of ids) assert.ok(map[id], id);
  for (const name of Object.values(map)) assert.match(UI.renderArt(name), /^<img /, name);
});

test('a band escapes its texts and carries one decorative object', () => {
  const html = UI.renderBand({ title: '<b>x</b>', desc: '"y"', art: 'van' });
  assert.match(html, /<h1>&lt;b&gt;x&lt;\/b&gt;<\/h1>/);
  assert.strictEqual((html.match(/<img /g) || []).length, 1);
  assert.match(html, /alt=""/);
});

test('the cart has one way to checkout per screen size', () => {
  assert.strictEqual((read('route-cart.js').match(/Keep shopping/g) || []).length, 1);
  assert.match(read('kinan-3d.css'), /@media \(max-width: 760px\) \{ \.k3-shop\.has-cartbar #cgo \{ display: none; \} \}/);
});

// Runs the real page after the payment against a fake server.
async function paidPage(orders, failed) {
  const view = { innerHTML: '', isConnected: true };
  const location = { hash: '#/paid/ord_12345678', replace(h) { this.hash = h; } };
  const tracked = []; let calls = 0; const timers = [];
  const src = checkout.slice(checkout.indexOf('const orderRef'), checkout.indexOf('/** Plain facts')) + checkout.slice(checkout.indexOf('async function paid('), checkout.indexOf('export {'));
  const ctx = vm.createContext({ location, $: () => view, esc: UI.esc, money: (n, c) => `${n} ${c}`, KinanUI: UI, KinanLang: { t: (x) => x }, requireBuyer: () => true,
    api: async () => orders[Math.min(calls++, orders.length - 1)], setTimeout: (f) => { timers.push(f); },
    K: { track: (...a) => tracked.push(a), stages: (s) => (['cancelled', 'refunded', 'attention'].includes(s) ? '' : '<ol class="stg"></ol>') } });
  await vm.runInContext(`${src}; paid('ord_12345678', ${JSON.stringify(failed)})`, ctx);
  const tick = async () => { timers.splice(0).forEach((f) => f()); await new Promise((r) => setImmediate(r)); };
  return { view, location, tracked, tick };
}
const order = (status) => ({ id: 'ord_12345678', status, total: 37, currency: 'USD' });

test('"Payment received" appears only for an order the server calls paid', async () => {
  const p = await paidPage([order('paid')]);
  assert.match(p.view.innerHTML, /Payment received/);
  assert.match(p.view.innerHTML, /12345678/);
  assert.match(p.view.innerHTML, /href="#\/orders\/ord_12345678"/);
  assert.strictEqual(p.tracked.length, 1);
});

test('an unconfirmed payment waits, warns against paying twice, then shows the result', async () => {
  const p = await paidPage([order('pending_payment'), order('pending_payment'), order('paid')]);
  assert.doesNotMatch(p.view.innerHTML, /Payment received/);
  assert.match(p.view.innerHTML, /Do not pay again/);
  assert.doesNotMatch(p.view.innerHTML, /#\/pay\//);
  assert.strictEqual(p.tracked.length, 0);
  await p.tick(); assert.doesNotMatch(p.view.innerHTML, /Payment received/);
  await p.tick(); assert.match(p.view.innerHTML, /Payment received/);
});

test('waiting stops when the customer leaves the page', async () => {
  const p = await paidPage([order('pending_payment'), order('paid')]);
  p.location.hash = '#/';
  await p.tick(); await p.tick();
  assert.doesNotMatch(p.view.innerHTML, /Payment received/);
});

test('a failed bank check offers another try, unless the order is paid after all', async () => {
  const p = await paidPage([order('pending_payment')], 'failed');
  assert.match(p.view.innerHTML, /The payment did not go through/);
  assert.match(p.view.innerHTML, /href="#\/pay\/ord_12345678"/);
  assert.match((await paidPage([order('paid')], 'failed')).view.innerHTML, /Payment received/);
});

test('a cancelled order goes to its own page', async () => {
  const p = await paidPage([order('cancelled')]);
  assert.strictEqual(p.location.hash, '#/orders/ord_12345678');
  assert.strictEqual(p.tracked.length, 0);
});

test('a paid order that needs a person still shows the receipt; without a recorded payment it does not', async () => {
  const p = await paidPage([{ ...order('attention'), timeline: [{ event: 'paid', at: 1 }, { event: 'procure_failed', at: 2 }] }]);
  assert.match(p.view.innerHTML, /Payment received/);
  assert.match(p.view.innerHTML, /checking your order/);
  assert.doesNotMatch(p.view.innerHTML, /preparing your order/);
  const none = await paidPage([order('attention')]);
  assert.doesNotMatch(none.view.innerHTML, /Payment received/);
  assert.strictEqual(none.location.hash, '#/orders/ord_12345678');
});

test('the new texts have an Arabic translation, and card promises are left out of the test mode', () => {
  const ar = read('i18n.js');
  const paid = checkout.slice(checkout.indexOf('async function paid('));
  for (const [, s] of paid.matchAll(/\bt\('([^']+)'\)/g)) assert.ok(ar.includes(`'${s}': '`), s);
  const safe = checkout.slice(checkout.indexOf('function paySafe'), checkout.indexOf('async function pay('));
  assert.match(safe, /demo \? \[\] : \['Secure card payment with Stripe\.'/);
  for (const s of ['Amount to pay', 'Who receives it', 'Where to deliver', 'Nothing is bought until the payment goes through.']) assert.ok(ar.includes(`'${s}': '`), s);
});

// Runs the real submit handler of the address form up to the order itself.
async function submitAddress({ seen, now }) {
  const src = `${checkout.slice(checkout.indexOf("  $('#af').onsubmit = async"), checkout.indexOf('    const { packaging ='))}    placed.push(shownTotal);\n  };\n`;
  const el = {}; const placed = [];
  const $ = (id) => {
    if (!el[id]) el[id] = { isConnected: true, requestSubmit: () => el['#af'].onsubmit({ preventDefault() {} }) };
    return el[id];
  };
  const ctx = vm.createContext({ $, esc: UI.esc, money: (n) => `$${n}`, cur: 'usd', cs: (k, v = '') => `${k} ${v}`, KinanLang: { t: (x) => x }, placed });
  vm.runInContext(`let quoted = false; let shownTotal = null; let seenTotal = ${JSON.stringify(seen)};
    const requote = async () => { ${now === null ? '' : `quoted = true; shownTotal = seenTotal = ${now};`} };\n${src}`, ctx);
  await el['#af'].onsubmit({ preventDefault() {} });
  return { el, placed };
}

test('an address edited just before the press goes on in one press only when the total is unchanged', async () => {
  assert.deepStrictEqual((await submitAddress({ seen: 23.5, now: 23.5 })).placed, [23.5]);
  const changed = await submitAddress({ seen: 23.5, now: 30 });
  assert.deepStrictEqual(changed.placed, []);
  assert.match(changed.el['#ce'].innerHTML, /totalChanged \$30/);
  changed.el['#ctconfirm'].onclick();
  await new Promise((r) => setImmediate(r));
  assert.deepStrictEqual(changed.placed, [30]);
  assert.deepStrictEqual((await submitAddress({ seen: null, now: 23.5 })).placed, [], 'a total that was never shown is shown first');
  const failed = await submitAddress({ seen: 23.5, now: null });
  assert.deepStrictEqual(failed.placed, []);
  assert.match(failed.el['#ce'].textContent, /could not check the delivery price/);
});
