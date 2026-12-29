// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* English, Arabic, French, German, Italian and Spanish in every app and on every page: nothing missing, no lost blanks. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const LANGS = ['ar', 'de', 'en', 'es', 'fr', 'it'];
const EXTRA = ['fr', 'de', 'it', 'es'];
const APPS = { admin: 'admin', mobile: 'app', reels: 'reels', seller: 'seller', ship: 'ship', warehouse: 'warehouse', 'packages/kinan_core': 'app', 'packages/kinan_account': 'account' };
const blanks = (s) => [...new Set([...String(s).matchAll(/\{(\w+)[},]/g)].map((m) => m[1]))].sort().join();

test('the apps: every text in every language, with the same blanks', () => {
  for (const [dir, name] of Object.entries(APPS)) {
    const arb = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(read(`${dir}/lib/l10n/${name}_${l}.arb`))]));
    const keys = Object.keys(arb.en).filter((k) => !k.startsWith('@'));
    const main = read(`${dir}/lib/l10n/${name}_localizations.dart`);
    for (const l of LANGS) assert.match(main, new RegExp(`Locale\\('${l}'\\)`), `${dir}: ${l} is offered`);
    for (const l of EXTRA) {
      assert.deepEqual(Object.keys(arb[l]).filter((k) => !k.startsWith('@')).sort(), [...keys].sort(), `${dir}: ${l}`);
      const dart = read(`${dir}/lib/l10n/${name}_localizations_${l}.dart`);
      for (const k of keys) {
        assert.ok(arb[l][k].trim(), `${dir} ${l} ${k}`);
        if (/\{\w+[},]/.test(arb.en[k])) assert.equal(blanks(arb[l][k].replace(/(=\d|other)\{[^{}]*(\{\w+\}[^{}]*)*\}/g, (x) => (x.match(/\{\w+\}/g) || []).join(''))), blanks(arb.en[k].replace(/(=\d|other)\{[^{}]*(\{\w+\}[^{}]*)*\}/g, (x) => (x.match(/\{\w+\}/g) || []).join(''))), `${dir} ${l} ${k}`);
        assert.match(dart, new RegExp(`String (get )?${k}\\b`), `${dir} ${l} ${k} is generated`);
      }
    }
  }
});

test('the apps follow the phone and are changed in the settings with the shared picker', () => {
  for (const [f, app] of [['mobile/lib/features/account_compliance/presentation/account_screen.dart', 'mobile'], ['seller/lib/features/account/presentation/account_screen.dart', 'seller'], ['ship/lib/features/settings/presentation/account_screen.dart', 'ship'], ['reels/lib/features/feed/presentation/sheets.dart', 'reels'], ['admin/lib/features/settings/presentation/settings_screen.dart', 'admin'], ['warehouse/lib/features/settings/presentation/account_screen.dart', 'warehouse']]) {
    assert.match(read(f), /KLanguagePicker\(/, app);
    const plist = read(`${app}/ios/Runner/Info.plist`);
    for (const l of LANGS) assert.ok(plist.includes(`<string>${l}</string>`), `${app}: iOS lists ${l}`);
  }
  const prefs = read('packages/kinan_core/lib/core/preferences/app_preferences.dart');
  for (const l of LANGS) assert.match(prefs, new RegExp(`'${l}': '`));
});

test('the pages: each group of phrases is served in four languages, without repeating the shared ones', () => {
  const ui = require('../src/services/uilang'); const phrases = require('../src/services/uiPhrases');
  const shop = new Set(phrases.of('shop'));
  for (const scope of phrases.SCOPES) {
    const { keys } = ui.source(scope); assert.ok(keys.length > 80, scope);
    if (!['shop', 'pages'].includes(scope)) assert.ok(keys.every((k) => !shop.has(k)), scope);
    for (const l of EXTRA) { const d = ui.serve(l, scope); assert.equal(d.total, keys.length); assert.ok(d.done > 0, `${scope} ${l}`); }
  }
  assert.ok(phrases.of('pages').includes('Shop across borders') || phrases.of('pages').some((k) => /carriers/i.test(k)));
  assert.equal(ui.serve('fr', 'secrets'), null); assert.equal(ui.serve('ar'), null);
  assert.deepEqual(phrases.pairs("L('Settings', 'الإعدادات'); x = ar ? 'إغلاق' : 'Close'; ['a', 'b']"), ['Settings', 'Close']);
  const seed = require('../src/services/uiSeed.json');
  assert.deepEqual(seed.order, EXTRA);
  for (const [k, v] of Object.entries(seed.text)) assert.ok(v.length === 4 && v.every((x) => typeof x === 'string' && x), k);
});

test('a page group brings its own translations: fetched once per language, patterns included', async () => {
  const asked = []; const noop = () => {};
  const DICTS = { '/i18n/fr.json': { v: '1', dict: { Cart: 'Panier' } }, '/i18n/fr-staff.json': { v: '1', dict: { 'Expected ({0})': 'Attendus ({0})' } } };
  const sb = { navigator: { language: 'fr-FR', languages: ['fr-FR'] }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, location: { reload: noop }, console,
    document: { documentElement: { setAttribute: noop, getAttribute: () => null }, readyState: 'loading', addEventListener: noop, body: null, title: '' },
    fetch: (u) => { asked.push(u); return Promise.resolve({ ok: true, json: () => Promise.resolve(DICTS[u]) }); } };
  sb.window = sb; vm.createContext(sb);
  for (const f of ['i18n', 'i18n-staff']) vm.runInContext(read(`public/assets/${f}.js`), sb);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(asked, ['/i18n/fr.json', '/i18n/fr-staff.json']);
  assert.equal(sb.KinanLang.t('Cart'), 'Panier'); assert.equal(sb.KinanLang.t('Expected (4)'), 'Attendus (4)');
  assert.equal(sb.KinanLang.locale, 'fr');
});

test('pages without i18n.js load page-lang.js, which fills in numbers only', async () => {
  for (const f of ['about-en', 'about-seller-en', 'about-ship-en', 'about-reels-en', 'partners', 'carriers', 'partner-guide', 'reels', 'delete-account', 'admin/erp-dashboard']) assert.match(read(`public/${f}.html`), /\/assets\/page-lang\.js/, f);
  const load = async (phone, saved) => {
    const sb = { navigator: { languages: phone }, localStorage: { getItem: (k) => (k === 'kinan_lang' ? saved || null : null), setItem() {} }, document: { documentElement: {}, readyState: 'loading', addEventListener() {}, body: null },
      fetch: async () => ({ ok: true, json: async () => ({ v: '1', dict: { Close: 'Fermer', 'Show all {0} carriers': 'Afficher les {0} transporteurs' } }) }) };
    sb.window = sb; vm.runInNewContext(read('public/assets/page-lang.js'), sb); await new Promise((r) => setTimeout(r, 5)); return sb.KinanPageLang;
  };
  const fr = await load(['fr-CA', 'en']);
  assert.equal(fr.language, 'fr'); assert.equal(fr.t(' Close '), ' Fermer ');
  assert.equal(fr.t('Show all 42 carriers'), 'Afficher les 42 transporteurs');
  assert.equal(fr.t('Show all fast carriers'), 'Show all fast carriers');
  assert.equal((await load(['ja', 'es-MX'])).language, 'es'); assert.equal((await load(['fr'], 'ar')).language, 'ar'); assert.equal((await load(['ja'])).language, 'en');
});

test('page translations also run where only the catalogue jobs run (RUN_JOBS=0 with IMPORT_JOBS=1)', () => {
  const src = read('src/jobs.js'); const at = src.indexOf('function startCatalogueJobs()'); const all = src.indexOf('function startJobs(');
  const body = src.slice(at, all > at ? all : src.indexOf('\n}\n', at));
  assert.equal(body.split("require('./services/uilang').tick()").length - 1, 2);
  assert.equal(src.split("require('./services/uilang').tick()").length - 1, 2, 'started once, never twice');
  assert.match(src.slice(src.indexOf('function startJobs(')), /startCatalogueJobs\(\)/, 'the full job owner runs them as well');
});
