'use strict';
// Checkout UI guards (PR 9): presentation only, no pricing or payment logic.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', f), 'utf8');

test('checkout shows the step indicator on the address and payment views', () => {
  const src = read('route-checkout.js');
  assert.match(src, /\$\{checkoutSteps\(1\)\}/);
  assert.match(src, /\$\{checkoutSteps\(2\)\}/);
});

test('checkout repeats the summary total next to the continue button', () => {
  const src = read('route-checkout.js');
  assert.match(src, /id="gotot"/);
  assert.match(src, /\$\('#gotot'\)[^;]*;\s*if \(gt\) gt\.innerHTML = \$\('#ktot'\)\.innerHTML/);
});

test('checkout has no pre-checked checkboxes', () => {
  const src = read('route-checkout.js');
  assert.doesNotMatch(src, /type="checkbox"[^>]*\bchecked\b/);
});

test('the tab bar is hidden during checkout and payment', () => {
  assert.match(read('core.js'), /classList\.toggle\('in-checkout', KinanUI\.fabHiddenFor\(location\.hash\)\)/);
  assert.match(read('shop.css'), /body\.in-checkout \.tabbar \{ display: none; \}/);
});
