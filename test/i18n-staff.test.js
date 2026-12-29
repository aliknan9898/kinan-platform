'use strict';
/* Staff pages speak every Kinan language, and their extra Arabic never overrides the shop's wording. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'); const path = require('path'); const vm = require('vm');

function load(phoneLang, langsAttr) {
  const noop = () => {};
  const sb = { window: {}, navigator: { language: phoneLang, languages: [phoneLang] }, localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    document: { documentElement: { setAttribute: noop, getAttribute: (k) => (k === 'data-langs' ? langsAttr : null) }, readyState: 'loading', addEventListener: noop, body: null, title: '' },
    location: { reload: noop }, fetch: () => new Promise(noop), console };
  sb.window = sb;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/assets/i18n.js'), 'utf8'), sb);
  return sb;
}

test('every page follows the phone in all six languages', () => {
  const pub = path.join(__dirname, '../public');
  for (const f of fs.readdirSync(pub, { recursive: true }).map(String).filter((x) => x.endsWith('.html'))) assert.doesNotMatch(fs.readFileSync(path.join(pub, f), 'utf8'), /data-langs=/, f);
  // the attribute still works for a page that must stay in fewer languages
  assert.strictEqual(load('fr-FR', 'en ar').KinanLang.lang, 'en');
  assert.strictEqual(load('ar-MT', 'en ar').KinanLang.lang, 'ar');
  assert.strictEqual(load('fr-FR', null).KinanLang.lang, 'fr', 'no limit: every language');
});

test('the staff dictionary adds phrases and patterns without overriding existing ones', () => {
  const sb = load('ar', 'en ar');
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/assets/i18n-staff.js'), 'utf8'), sb);
  const t = sb.KinanLang.t;
  assert.strictEqual(t('Receive parcel'), 'استلام طرد');
  assert.strictEqual(t('Expected (4)'), 'المتوقع (4)');
  assert.strictEqual(t('Order 1A2B3C4D: cj purchase problem'), 'الطلب 1A2B3C4D: مشكلة في الشراء من cj');
  assert.strictEqual(t('Sign out'), 'تسجيل الخروج', 'shared wording comes from the main dictionary');
});
