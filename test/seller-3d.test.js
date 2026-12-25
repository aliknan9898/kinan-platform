// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Seller Center in the 3D design: page bands, the money path, a new shop's first steps, and its Arabic.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const page = read('seller.html');
const UI = require('../public/assets/ui.js');
const cut = (from, to) => page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from)));

/** The page's Arabic: the shared dictionary, then the seller one, as the browser loads them. */
function arabic() {
  const el = () => ({ setAttribute() {}, style: {}, classList: { add() {}, toggle() {} }, dataset: {}, appendChild() {}, querySelectorAll: () => [], addEventListener() {} });
  const asked = [];
  const w = { localStorage: { getItem: () => 'ar', setItem() {} }, navigator: { language: 'ar', languages: ['ar'] }, NodeFilter: {}, Intl, URLSearchParams, console,
    document: { documentElement: { ...el(), getAttribute: () => 'en ar' }, querySelectorAll: () => [], addEventListener() {}, createElement: el, head: el(), body: el(), readyState: 'loading' },
    location: { search: '', pathname: '/seller', hash: '', host: 'x' }, MutationObserver: class { observe() {} disconnect() {} }, addEventListener() {}, setTimeout() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }), confirm: (t) => { asked.push(t); return false; } };
  w.window = w; w.self = w; vm.createContext(w);
  for (const f of ['i18n.js', 'i18n-seller.js']) vm.runInContext(read(`assets/${f}`), w);
  return { t: w.KinanLang.t, confirm: w.confirm, asked };
}

test('every object the Seller Center names exists', () => {
  const names = [...page.matchAll(/(?:art: |renderArt\()'(\w+)'/g)].map((m) => m[1]);
  assert.ok(names.length >= 10);
  for (const name of names) assert.match(UI.renderArt(name), /^<img /, name);
});

test('the money path shows four steps, each with its own amount', () => {
  const box = cut('<ol class="payflow"', '</ol>');
  for (const field of ['pending', 'available', 'requested', 'withdrawn']) assert.ok(box.includes(`e.${field}`), field);
  assert.match(page, /const canWithdraw = VER\.length && !waiting && e\.available > 0 && e\.available >= e\.min_withdrawal;/, 'the band offers a withdrawal only when the form below accepts one');
});

test('a new shop sees its first steps; one with products or orders sees its numbers', () => {
  const steps = vm.runInNewContext(`${cut('const firstSteps', '/** One list of')}; firstSteps()`, { KinanUI: UI });
  assert.strictEqual((steps.match(/<li>/g) || []).length, 3);
  assert.match(steps, /href="#\/add"/); assert.match(steps, /href="#\/earnings"/);
  const rule = page.match(/const fresh = ([^;]+);/)[1];
  const fresh = (summary, counts) => vm.runInNewContext(rule, { summary, counts });
  assert.strictEqual(fresh({ orderCount: 0 }, { active: 0, rejected: 0 }), true);
  assert.strictEqual(fresh({ orderCount: 0 }, { pending_review: 1 }), false);
  assert.strictEqual(fresh({ orderCount: 2 }, {}), false);
});

test('a product without a known cost shows no margin instead of NaN', () => {
  const margin = vm.runInNewContext(`const cfg = {}; ${cut('const costInSale', 'const marginCls')}; marginPct`);
  assert.strictEqual(margin(20, undefined), null);
  assert.strictEqual(margin(20, 72), 50);
});

test('terms, catalogue, payouts and first steps read in Arabic', () => {
  const { t, confirm, asked } = arabic();
  for (const text of ['Please accept the Seller Terms', 'Accept and continue', 'Kinan catalogue', 'Waiting for test payment', 'Your first sale in three steps', 'Scan my ID', 'Finland', 'Home & Kitchen',
    '6 products ready to sell', 'Minimum to this account: $20.00. No fee ·', 'You receive $106.72', 'PayPal account email', 'is being sent.']) assert.match(t(text), /[\u0600-\u06ff]/, text);
  assert.match(t('Kinan pays withdrawals on Monday and Thursday. Next payout day:'), /الاثنين والخميس/);
  assert.strictEqual(t('Money ready to withdraw: $106.72'), 'مبلغ جاهز للسحب: \u2066$106.72\u2069');
  confirm('Remove this payout account?');
  assert.match(asked[0], /[\u0600-\u06ff]/, 'browser questions are translated too');
});

test('pausing a product is not marked with the red delete sign', () => {
  const js = read('assets/experience.js');
  const rules = vm.runInNewContext(`[${js.slice(js.indexOf('const RULES = [') + 15, js.indexOf('];', js.indexOf('const RULES = [')))}]`);
  const icon = (text) => rules.find(([, , words]) => words.test(text))[0];
  assert.strictEqual(icon('إيقاف مؤقت'), 'pause'); assert.strictEqual(icon('Pause'), 'pause');
});

test('departments of the seller catalogue have names, not ids', () => {
  assert.match(fs.readFileSync(path.join(__dirname, '../src/services/catalog/kinanCatalog.js'), 'utf8'), /name: d\.en \|\| id/);
});
