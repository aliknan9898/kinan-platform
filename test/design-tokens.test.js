// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Shop update spec v1, PR 2: design tokens must meet WCAG 2.2 AA (4.5:1) for core text/background pairs
// in light and dark mode, and the marigold-on-white anti-pattern must not return.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'kinan.css'), 'utf8');

function block(selector) {
  const i = css.indexOf(selector + ' {');
  assert.ok(i >= 0, 'missing block ' + selector);
  const body = css.slice(i, css.indexOf('\n}', i));
  const vars = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\b/g)) vars[m[1]] = m[2];
  return vars;
}
const light = block(':root');
const dark = Object.assign({}, light, block(':root[data-theme="dark"]'));

function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const pairs = [
  ['--ink', '--surface'], ['--ink', '--bg'], ['--muted', '--surface'], ['--muted', '--bg'],
  ['--muted', '--surface-2'], ['--on-jade', '--jade'], ['--on-marigold', '--marigold'],
  ['--marigold-ink', '--surface'], ['--warn', '--surface'], ['--bad', '--surface'], ['--ok', '--surface'],
  ['--info', '--surface'], ['--price-ink', '--surface'], ['--price-sale', '--surface'], ['--jade-text', '--surface'],
];

for (const [mode, v] of [['light', light], ['dark', dark]]) {
  test(`kinan.css ${mode} tokens meet WCAG AA 4.5:1`, () => {
    for (const [fg, bg] of pairs) {
      assert.ok(v[fg] && v[bg], `${mode}: ${fg}/${bg} must be hex tokens`);
      const r = ratio(v[fg], v[bg]);
      assert.ok(r >= 4.5, `${mode}: ${fg} on ${bg} is ${r.toFixed(2)}:1`);
    }
  });
}

test('marigold is never used as text colour on light surfaces', () => {
  assert.ok(ratio(light['--marigold'], '#ffffff') < 4.5); // documents why
  assert.doesNotMatch(css, /[^-]color:\s*var\(--marigold\)/);
});

test('reduced motion, Arabic font and layer scale are defined', () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:lang\(ar\), \[dir="rtl"\] \{\s*--font-display: var\(--font-ar\)/);
  for (const z of ['--z-tabbar', '--z-fab', '--z-sticky-cta', '--z-drawer', '--z-toast']) assert.match(css, new RegExp(z + ':'));
});
