// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The floating tab bar and the "show password" button of the 3D design.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const css = read('public/assets/kinan-3d.css');

test('the tab bar floats, and everything fixed above it moves with its height', () => {
  assert.match(css, /body\.k3\.has-tabbar \{ --tabbar-h: 80px; \}/);
  assert.match(css, /\.k3 \.tabbar \{ inset: auto 12px calc\(12px \+ env\(safe-area-inset-bottom\)\);/);
  for (const f of ['kinan.css', 'shop.css']) assert.match(read(`public/assets/${f}`), /inset-block-end: calc\(var\(--tabbar-h\)/, f);
  assert.match(css, /not\(\.in-checkout\)::after/, 'no fade over the pay button, where the tab bar is hidden');
});

test('tabs are large enough to tap and say which one is open', () => {
  assert.ok(Number(css.match(/\.k3 \.tabbar a \{[^}]*min-height: (\d+)px/)[1]) >= 44);
  assert.match(read('public/assets/core.js'), /class="\$\{on \? 'on' : ''\}"\$\{on \? ' aria-current="page"' : ''\}/);
  assert.match(read('public/seller.html'), /class="tabbar"[^\n]*aria-current="page"/);
});

test('a password can be shown, is hidden again on submit, and keeps its own name', () => {
  const js = read('public/assets/experience.js');
  const part = js.slice(js.indexOf('function revealPasswords'), js.indexOf('function watch'));
  assert.match(part, /eye\.type = 'button'/, 'it never submits the form');
  assert.match(part, /addEventListener\('submit', \(\) => set\(false\), true\)/);
  assert.match(part, /input\.setAttribute\('aria-label', name\)/);
  assert.doesNotMatch(part, /input\.value|localStorage|console\./, 'the password itself is never read or kept');
});

test('its labels exist in all six languages', () => {
  const seed = JSON.parse(read('src/services/uiSeed.json'));
  for (const k of ['Show password', 'Hide password']) {
    assert.match(read('public/assets/i18n.js'), new RegExp(`'${k}': '[^']*[\\u0600-\\u06FF]`));
    assert.equal(seed.text[k].filter(Boolean).length, seed.order.length, k);
  }
});
