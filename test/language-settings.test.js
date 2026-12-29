// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The language follows the phone and can be changed only in Settings: no switch in any header or menu. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const PUB = path.join(__dirname, '../public');
const read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8');

function run(file, { phone = ['en-GB'], saved = null, href = 'https://kinan.example/about/', html = 'en', blocked = false } = {}) {
  const store = new Map(saved ? [['kinan_lang', saved]] : []); const out = { reloads: 0, went: null, store };
  const fail = () => { throw new Error('blocked'); };
  const sb = {
    URL, navigator: { language: phone[0], languages: phone }, console,
    localStorage: blocked ? { getItem: fail, setItem: fail, removeItem: fail } : { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    location: { href, reload: () => { out.reloads += 1; }, replace: (u) => { out.went = u; } },
    document: { documentElement: { lang: html }, addEventListener: (type, fn) => { out.click = fn; }, querySelector: (s) => ({ href: `https://kinan.example/${s.includes('"ar"') ? 'about' : 'about/en'}/` }) }
  };
  sb.window = sb;
  vm.runInNewContext(read(file), sb);
  out.choose = (value) => { const el = { hasAttribute: (a) => a === 'data-app-lang', dataset: { appLang: value } }; out.click({ target: { closest: () => el } }); };
  return Object.assign(out, { settings: sb.KinanSettings });
}

test('no page has a language switch outside Settings', () => {
  const files = fs.readdirSync(PUB, { recursive: true }).map(String).filter((f) => /\.(html|js|mjs)$/.test(f));
  assert.ok(files.length > 25);
  for (const f of files) assert.doesNotMatch(read(f), /data-lang-toggle|KinanLang\.button|id="lang"|kinan-erp-lang|kinan_partner_lang/, f);
  // The choices appear only in a settings screen or window
  const pickers = files.filter((f) => !f.endsWith('i18n.js') && /KinanLang\.(picker|folded)\(|KinanSettings\.picker\(/.test(read(f)));
  assert.deepEqual(pickers.sort(), ['admin.html', 'assets/reels.js', 'assets/route-account.js', 'seller.html']); // Reels: its settings sheet; shop Settings lives in the lazily loaded account route
  assert.match(read('partners.html'), /KinanSettings\.button\(/);
  assert.match(read('warehouse.html'), /class="acct-menu">[\s\S]*?data-app-settings[\s\S]*?id="lo"/, 'warehouse: Settings and sign-out are inside the account menu');
  assert.doesNotMatch(read('warehouse.html'), /KinanSettings\.button/);
  assert.match(read('assets/ship-account.js'), /data-app-settings/, 'Kinan Ship: Settings is inside the account menu');
});

test('every staff role can open Admin → Settings', () => {
  const roles = read('admin.html').match(/\['settings','Settings','([^']+)'\]/)[1].split(' ');
  for (const r of ['admin', 'procurement', 'finance', 'support', 'operator', 'ly_staff']) assert.ok(roles.includes(r), r);
});

test('the language follows the phone until one is chosen in Settings', () => {
  const lang = (o) => run('assets/app-settings.js', o).settings.language();
  assert.equal(lang({ phone: ['ar-MT'] }), 'ar');
  assert.equal(lang({ phone: ['en-US', 'ar'] }), 'en');
  assert.equal(lang({ phone: ['fr-FR'] }), 'en');
  assert.equal(lang({ phone: ['fr-FR', 'ar'] }), 'en', 'French comes first: the page is drawn in English and translated');
  const ui = (o) => run('assets/app-settings.js', o).settings.ui();
  assert.equal(ui({ phone: ['fr-FR', 'ar'] }), 'fr');
  assert.equal(ui({ phone: ['ja', 'it-CH'] }), 'it');
  assert.equal(ui({ phone: ['ja'] }), 'en');
  assert.equal(ui({ phone: ['ar'], saved: 'de' }), 'de');
  assert.equal(lang({ phone: ['ar'], saved: 'en' }), 'en');
  assert.equal(lang({ phone: ['ar'], saved: 'junk' }), 'ar');
  assert.equal(lang({ phone: ['ar'], blocked: true }), 'ar');
});

test('choosing a language is remembered, and “Phone language” goes back to automatic', () => {
  const s = run('assets/app-settings.js', { phone: ['ar'] });
  s.choose('auto'); assert.equal(s.reloads, 0, 'already automatic');
  s.choose('en'); assert.equal(s.store.get('kinan_lang'), 'en'); assert.equal(s.settings.language(), 'en');
  s.choose('auto'); assert.equal(s.store.has('kinan_lang'), false); assert.equal(s.settings.language(), 'ar');
  assert.equal(s.reloads, 2);
  s.choose('xx'); assert.equal(s.store.has('kinan_lang'), false);
});

test('the introduction pages respect the choice made in Settings', () => {
  const went = (o) => run('assets/about-kinan-language.js', o).went;
  assert.match(went({ phone: ['ar'], html: 'en' }), /\/about\/$/);
  assert.equal(went({ phone: ['ar'], saved: 'en', html: 'en' }), null);
  assert.match(went({ phone: ['en'], saved: 'ar', html: 'en' }), /\/about\/$/);
});

test('Kinan Ship and the warehouse keep light/dark in Settings only, never in the header', () => {
  for (const f of ['assets/ship.js', 'ship-soon.html', 'warehouse.html']) assert.doesNotMatch(read(f), /KinanTheme\.button|data-theme-toggle/, f);
  const src = read('assets/app-settings.js');
  const calls = []; let pressed = {}; let click;
  const buttons = ['light', 'dark'].map((v) => ({ dataset: { appTheme: v }, setAttribute: (a, val) => { pressed[v] = val; } }));
  const sb = {
    console, navigator: { language: 'en', languages: ['en'] }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, location: { reload() {} },
    document: { documentElement: { lang: 'en' }, addEventListener: (t, fn) => { click = fn; }, querySelectorAll: () => buttons },
    KinanTheme: { isDark: () => false, set: (v) => calls.push(v) }
  };
  sb.window = sb;
  vm.runInNewContext(src, sb);
  const el = { hasAttribute: () => false, dataset: { appTheme: 'dark' } };
  click({ target: { closest: () => el } });
  assert.deepEqual(calls, ['dark']);
  assert.deepEqual(pressed, { light: 'false', dark: 'true' });
  assert.match(src, /Appearance', 'المظهر'/);
});
