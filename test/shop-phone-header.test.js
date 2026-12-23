// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Phone header (owner request): only the search pill, with the assistant button inside it, and the cart.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

test('phone header shows only the search pill and the cart', () => {
  const rule = read('assets/shop.css').match(/^\s*(\.topbar #brand[^{]*)\{ display: none; \}/m);
  assert.ok(rule, 'phone header hide rule');
  for (const s of ['#brand', '.reelsbtn', '.dlbtn', '.sellbtn', '.deliverbar']) assert.ok(rule[1].includes(s), `${s} hidden on phones`);
  assert.ok(!/nav-cart|#sai/.test(rule[1]));
});

test('the assistant button is inside the search form and only offered when the assistant is on', () => {
  const form = read('shop.html').match(/<form class="search[\s\S]*?<\/form>/)[0];
  assert.match(form, /<button type="button"[^>]*id="sai"[^>]*hidden>/);
  const core = read('assets/core.js');
  assert.match(core, /\$\('#sai'\)\.hidden = !cfg\.ai/);
  assert.match(core, /\$\('#sai'\)\.onclick = \(\) => toggleAssist\(true\)/);
});

test('the delivery country can still be changed on phones, from the footer', () => {
  const core = read('assets/core.js');
  assert.match(core, /mob-only footcountry"><button type="button" class="cchip"/);
  assert.match(core, /\$\$\('\.cchip'\)\.forEach/);
});

test('wide header shows only the search pill and the delivery bar, and the tab bar keeps the cart reachable', () => {
  const css = read('assets/shop.css');
  const wide = css.slice(css.indexOf('/* Tablets and computers:'), css.indexOf('.sellbtn { color'));
  assert.match(wide, /\.topbar \.wrap > :not\(#sf, \.cchip\) \{ display: none; \}/);
  assert.match(wide, /\.tabbar \{ display: flex;/);
  assert.match(read('assets/core.js'), /\['#\/cart', 'Cart', ICONS\.cart\]/);
});
