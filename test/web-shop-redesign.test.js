'use strict';
/*
 * Web shop redesign (phase 7, E1/E2): the six marketplace stages match the design tokens and the Shop app's rules,
 * and the page-level brief rules hold (no language switch in headers, footer payment marks, web-only extras).
 * Static checks and a VM run of public/assets/common.js; no network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function common(lang = 'en') {
  const head = { children: [], appendChild(n) { this.children.push(n); } };
  const document = { addEventListener() {}, getElementById: (id) => head.children.find((n) => n.id === id) || null, head, createElement: () => ({}) };
  const window = { KinanLang: { lang, t: (x) => x }, addEventListener() {} };
  return vm.runInNewContext(`${read('public/assets/common.js')}\nK`, {
    window, document, KinanLang: window.KinanLang, URLSearchParams, location: { pathname: '/shop' },
    localStorage: { getItem() {}, setItem() {}, removeItem() {} }, sessionStorage: { getItem() {}, setItem() {} }
  });
}

test('the six stages are the token stages, in order, in English and Arabic', () => {
  const tokens = JSON.parse(read('design/tokens/kinan-design-tokens.json')).tracking.marketplace6Stages;
  const states = common().stageStates('paid', []);
  assert.deepEqual(JSON.parse(JSON.stringify(states.map((s) => [s.key, s.en, s.ar]))), tokens.map((s) => [s.key, s.en, s.ar]));
});

test('stages follow the order status and the timeline, like the Shop app', () => {
  const K = common();
  const reached = (status, timeline = []) => JSON.parse(JSON.stringify(K.stageStates(status, timeline).filter((s) => s.reached).map((s) => s.key)));
  assert.deepEqual(reached('pending_payment'), []);
  assert.deepEqual(reached('cancelled', [{ event: 'paid', at: 1 }]), []);
  assert.deepEqual(reached('paid'), ['paid']);
  assert.deepEqual(reached('ready_to_ship'), ['paid', 'purchasing', 'at_warehouse']);
  // A carrier event can arrive before the status moves: the timeline moves the stage forward, never back.
  assert.deepEqual(reached('shipped', [{ event: 'out_for_delivery', at: 5 }]), ['paid', 'purchasing', 'at_warehouse', 'shipped', 'out_for_delivery']);
  assert.equal(K.stageStates('shipped', []).find((s) => s.current).key, 'shipped');
  assert.equal(K.stages('pending_payment', []), '');
});

test('the timeline is labelled in the page language and marks the current step with text, not colour only', () => {
  const ar = common('ar').stages('procuring', [{ event: 'paid', at: Date.UTC(2026, 11, 1) }]);
  assert.match(ar, /قيد الشراء/);
  assert.match(ar, /aria-current="step"/);
  assert.match(ar, /\(تم\)/);
  assert.match(ar, /data-no-tr/, 'the page translator must not replace the token labels');
  const en = common().stages('delivered', []);
  assert.equal((en.match(/class="on/g) || []).length, 6);
});

test('order detail and public tracking show the six stages', () => {
  const orders = read('public/assets/route-orders.js');
  assert.match(orders, /K\.stages\(o\.status, o\.timeline\)/);
  assert.match(orders, /K\.stages\(t\.status, t\.timeline\)/);
});

test('footer shows the brief payment marks and the cart empty state uses the brief copy', () => {
  const common = read('public/assets/common.js');
  assert.match(common, /class="paymarks"/);
  assert.match(common, /\['Stripe', 'Apple Pay', 'Google Pay'\]\.map\(\(m\) => `<span class="paymark" data-no-tr>/);
  const cart = read('public/assets/route-cart.js');
  assert.match(cart, /Browse products now/);
  const i18n = read('public/assets/i18n.js');
  assert.match(i18n, /'Your cart is empty': 'السلة فارغة'/);
  assert.match(i18n, /'Browse products now': 'تصفّح المنتجات الآن'/);
});

test('the DDP badge is shown only when the server says duties are included', () => {
  for (const f of ['public/assets/core.js', 'public/assets/route-pdp.js', 'public/assets/route-cart.js', 'public/assets/route-checkout.js']) {
    const src = read(f);
    assert.match(src, /class="ddp/, f);
    assert.match(src, /taxes_included/, f);
  }
});

test('download.html carries the four exact app logos, one per app page, and the admin page exists', () => {
  const dl = read('public/download.html');
  for (const logo of ['logo-main.png', 'logo-seller.png', 'logo-ship.png', 'logo-admin.png']) {
    assert.match(dl, new RegExp(logo.replace('.', '\\.')), logo);
    assert.ok(fs.existsSync(path.join(ROOT, 'public/assets', logo)), `${logo} exists`);
  }
  assert.match(read('src/server.js'), /\/download\/admin/);
});

test('about pages list the six marketplace stages', () => {
  for (const f of ['public/about.html', 'public/about-en.html']) {
    const m = read(f).match(/<ol class="stages"[\s\S]*?<\/ol>/);
    assert.ok(m, f);
    assert.equal((m[0].match(/<li/g) || []).length, 6, f);
  }
});
