'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/assets/i18n.js'), 'utf8');
function language(languages, saved = null) {
  const attrs = new Map([['data-langs', 'en ar']]);
  const context = {
    document: {
      documentElement: { getAttribute: (key) => attrs.get(key), setAttribute: (key, value) => attrs.set(key, value) },
      readyState: 'loading',
      addEventListener() {}
    },
    navigator: { languages },
    localStorage: { getItem: () => saved },
    window: {}
  };
  vm.runInNewContext(source, context);
  return { lang: attrs.get('lang'), dir: attrs.get('dir'), mode: context.window.KinanLang.mode() };
}

test('Arabic and English app shells follow the phone language on first launch', () => {
  assert.deepEqual(language(['ar-LY', 'en-GB']), { lang: 'ar', dir: 'rtl', mode: 'auto' });
  assert.deepEqual(language(['en-GB', 'ar-MT']), { lang: 'en', dir: 'ltr', mode: 'auto' });
  assert.deepEqual(language(['fr-FR', 'ar-LY'], 'fr'), { lang: 'ar', dir: 'rtl', mode: 'auto' });
  assert.deepEqual(language(['fr-FR']), { lang: 'en', dir: 'ltr', mode: 'auto' });
  assert.deepEqual(language(['ar-LY'], 'en'), { lang: 'en', dir: 'ltr', mode: 'en' });
});
