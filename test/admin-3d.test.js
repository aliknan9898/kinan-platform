// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// Phase 5 of the 3D design: the admin dashboard (four templates: figures, lists, details, settings) and its Arabic.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
const html = read('admin.html');
const KinanUI = require('../public/assets/ui.js');

/** The real translator with the staff and admin dictionaries, in Arabic. */
function arabic() {
  const window = { addEventListener() {} };
  const box = { window, localStorage: { getItem: (k) => (k === 'kinan_lang' ? 'ar' : null), setItem() {} }, navigator: { language: 'ar', languages: ['ar'] }, location: { search: '', href: '' }, URLSearchParams, setTimeout,
    document: { documentElement: { setAttribute() {}, dataset: {} }, addEventListener() {}, body: null, readyState: 'loading', title: '' }, MutationObserver: class { observe() {} }, fetch: () => Promise.reject(new Error('offline')) };
  Object.setPrototypeOf(window, box);
  vm.createContext(box);
  for (const f of ['i18n', 'i18n-staff', 'i18n-admin']) { vm.runInContext(read(`assets/${f}.js`), box); box.KinanLang = window.KinanLang; }
  return (text) => box.KinanLang.t(text);
}

test('the admin dictionary loads after the staff one, on the admin page only', () => {
  assert.ok(html.indexOf('/assets/i18n-staff.js') < html.indexOf('/assets/i18n-admin.js'));
  assert.doesNotMatch(read('warehouse.html'), /i18n-admin/);
});

test('screens named in the plan are Arabic: shipping prices, product review, returns, requests, countries', () => {
  const t = arabic();
  for (const text of ['Shipping prices', 'By weight and country', 'First 0.5 kg', 'Product review', 'Approve & publish', 'Item requests', 'Approve return', 'Markets enforced', 'Seller withdrawals', 'Profit & loss', 'Seller verification', 'Cancel & refund']) {
    assert.ok(html.includes(text), `still used: ${text}`);
    assert.match(t(text), /[\u0600-\u06ff]/, text);
  }
});

test('sentences with numbers, dates and names are Arabic and keep their values', () => {
  const t = arabic();
  assert.equal(t('New (3)'), 'جديدة (3)');
  assert.equal(t('3 shipment(s) have no courier cost recorded — profit is shown too high. Enter the cost when shipping in the warehouse app.').startsWith('3 شحنة'), true);
  assert.equal(t('· pays on Monday & Thursday at 10:00 · next Monday 2026-12-28 · automatic sending off'), '· الدفع الاثنين والخميس الساعة 10:00 · القادم الاثنين 2026-12-28 · الإرسال التلقائي متوقف');
  assert.match(t('New seller to verify: New Shop — open Sellers → Review'), /New Shop/);
  assert.equal(t('Missing: company, email'), 'الناقص: الشركة، البريد');
});

test('two CJ entries in the menu no longer share a name', () => {
  const tabs = html.slice(html.indexOf('const ALL_TABS ='), html.indexOf('const smartImportUrl'));
  const labels = [...tabs.matchAll(/\['[\w-]+',\s*'([^']+)'/g)].map((m) => m[1]);
  assert.equal(new Set(labels).size, labels.length, 'every section has its own name');
  assert.match(tabs, /\['cj','CJ orders & balance'/);
});

test('empty lists show one 3D object with plain words, and every object exists', () => {
  const uses = [...html.matchAll(/nothing(?:Card)?\((?:[^()]*?), '([a-z]+)'/g)].map((m) => m[1]);
  assert.ok(uses.length >= 13, `found ${uses.length}`);
  for (const art of [...uses, 'security', 'offline']) assert.match(KinanUI.renderArt(art), /<img/, art);
  assert.doesNotMatch(html, /<div class="card muted">(No|Nothing) /);
});

test('a section or details window that fails says so, offers a way on, and escapes the message', () => {
  const failed = html.slice(html.indexOf('async function render() {'));
  assert.match(failed, /renderArt\('offline'\)[\s\S]{0,260}role="alert">\$\{esc\(error\.message/);
  assert.match(failed, /data-reload>Try again/);
  for (const name of ['openWallet', 'openKyc', 'openOrder']) assert.match(html, new RegExp(`const ${name} = detailWindow\\(`));
  const wrap = html.slice(html.indexOf('const detailWindow'), html.indexOf('const openWallet'));
  const body = {}; const close = {}; let open = false;
  const box = { console: { error() {} }, KinanUI, KinanLang: { t: (x) => x }, esc: KinanUI.esc,
    $: (id) => ({ '#dlg': { get open() { return open; }, showModal() { open = true; }, close() { open = false; } }, '#dlgBody': body, '#close': close }[id]) };
  const openOne = vm.runInNewContext(`${wrap}\ndetailWindow`, box)(async () => { throw Object.assign(new Error('<b>gone</b>'), { status: 404 }); });
  return openOne().then(() => {
    assert.equal(open, true);
    assert.match(body.innerHTML, /&lt;b&gt;gone&lt;\/b&gt;/);
    close.onclick();
    assert.equal(open, false);
  });
});

test('dates follow the language of the page, with 0-9 digits', () => {
  assert.match(html, /const LOCALE = KinanLang\.locale;/);
  assert.doesNotMatch(html, /new Date\([^)]*\)\.toLocale(String|DateString|TimeString)\('en-GB'/);
  const source = html.slice(html.indexOf('const LOCALE'), html.indexOf('/** An empty list'));
  const date = (lang) => vm.runInNewContext(`${source}\ndate`, { KinanLang: { lang, locale: lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB' } });
  assert.match(date('en')(Date.UTC(2026, 11, 25, 8, 34)), /25 Dec 2026/);
  assert.match(date('ar')(Date.UTC(2026, 11, 25, 8, 34)), /^\u2068.*25 ديسمبر 2026.*\u2069$/);
  assert.equal(date('ar')(0), '—');
});

test('settings and details: labels above sunken fields; phone fixes stay in place', () => {
  const css = read('assets/kinan-3d.css');
  assert.match(css, /\.k3-admin :is\(\.admin-content, dialog\) label:not\(\.row\):has/);
  assert.match(css, /\.kpis > \.kpi:last-child:nth-child\(odd\) \{ grid-column: 1 \/ -1; \}/);
  assert.match(css, /\.bell-menu \{ position: fixed; inset-inline: 12px;/);
  assert.doesNotMatch(html, /\.acttable\{width:100%;min-width:760px/, 'the wide activity table is for wide screens');
});
