// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The design tokens JSON (design system v2) is the single source of truth: the website stylesheet, the Flutter
// tokens file and the 20 staff-permission sections must all agree with it.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const tokens = JSON.parse(fs.readFileSync(path.join(ROOT, 'design/tokens/kinan-design-tokens.json'), 'utf8'));
const css = fs.readFileSync(path.join(ROOT, 'public/assets/kinan.css'), 'utf8');

/** The custom properties declared in one CSS block (first match of the selector). */
function block(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `missing ${selector}`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const vars = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars[m[1]] = m[2].trim().toLowerCase();
  return vars;
}

const MAP = {
  '--jade': 'primary', '--jade-hover': 'primaryHover', '--jade-active': 'primaryActive', '--jade-soft': 'primarySoft',
  '--jade-text': 'primaryText', '--on-jade': 'onPrimary', '--marigold': 'accent', '--marigold-soft': 'accentSoft',
  '--marigold-ink': 'accentInk', '--on-marigold': 'onAccent', '--bg': 'bg', '--surface': 'surface',
  '--surface-2': 'surface2', '--surface-editorial': 'editorial', '--surface-sunken': 'sunken', '--ink': 'ink',
  '--ink-secondary': 'inkSecondary', '--muted': 'muted', '--line': 'line', '--line-strong': 'lineStrong',
  '--line-control': 'lineControl', '--price-ink': 'price', '--price-sale': 'priceSale', '--ok': 'ok', '--ok-soft': 'okSoft',
  '--warn': 'warn', '--warn-soft': 'warnSoft', '--bad': 'errorText', '--bad-soft': 'errorSoft', '--bad-ink': 'errorInk',
  '--danger-fill': 'dangerFill', '--danger-hover': 'dangerHover', '--on-danger': 'onDanger', '--info': 'info',
  '--info-soft': 'infoSoft', '--perm-none': 'permissionNoAccess', '--perm-none-ink': 'permissionNoAccessInk',
  '--perm-view': 'permissionView', '--perm-view-ink': 'permissionViewInk', '--perm-manage': 'permissionManage',
  '--skeleton': 'skeletonBase', '--skeleton-hi': 'skeletonHighlight',
};

for (const [mode, selector] of [['light', ':root'], ['dark', ':root[data-theme="dark"]']]) {
  test(`kinan.css ${mode} colours equal the design tokens`, () => {
    const vars = block(selector);
    const palette = tokens.color[mode];
    for (const [cssVar, key] of Object.entries(MAP)) {
      if (mode === 'dark' && !(cssVar in vars)) continue; // inherited from :root when light and dark share a value
      assert.equal(vars[cssVar], palette[key].toLowerCase(), `${mode} ${cssVar} should be ${key} ${palette[key]}`);
    }
  });
}

test('white text never sits on the low-contrast error red', () => {
  assert.doesNotMatch(css, /background:\s*var\(--bad\)[^}]*color:\s*#fff/i);
  assert.match(css, /\.kn-btn--danger \{ background: var\(--danger-fill\); color: var\(--on-danger\); \}/);
});

test('jade text uses --jade-text, so dark mode stays readable (jade fill is 3:1 on the dark surface)', () => {
  for (const f of ['public/assets/kinan.css', 'public/assets/shop.css', 'public/assets/ship.css', 'public/seller.html']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.doesNotMatch(src, /(?<![-\w])color:\s*var\(--jade\)/, f);
  }
});

test('touch targets and radii follow the tokens', () => {
  const vars = block(':root');
  assert.equal(vars['--touch-min'], `${tokens.touchTarget.min}px`);
  assert.equal(vars['--wh-scan'], `${tokens.touchTarget.warehouseScanInput}px`);
  assert.equal(vars['--wh-stepper'], `${tokens.touchTarget.warehouseStepper}px`);
  assert.equal(vars['--wh-cta'], `${tokens.touchTarget.warehousePrimaryCta}px`);
  for (const r of ['sm', 'md', 'lg', 'xl']) assert.match(css, new RegExp(`--r-${r}: ${tokens.radius[r]}px`));
});

test('the generated Flutter tokens file is up to date', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'scripts/build-tokens.js'), '--check'], { stdio: 'pipe' });
});

test('the 20 staff-permission sections match the tokens (order, Arabic label, Money badge)', () => {
  const { SECTIONS } = require('../src/services/accounts/staffAccess');
  const spec = tokens.permissions20Sections;
  assert.equal(SECTIONS.length, 20);
  assert.deepEqual(SECTIONS.map((s) => s.key), spec.map((s) => s.key));
  assert.deepEqual(SECTIONS.map((s) => s.label), spec.map((s) => s.en));
  assert.deepEqual(SECTIONS.map((s) => s.label_ar), spec.map((s) => s.ar));
  assert.deepEqual(SECTIONS.map((s) => Boolean(s.money)), spec.map((s) => s.money));
  assert.deepEqual(spec.filter((s) => s.money).map((s) => s.index), [6, 7, 8, 14, 15, 16, 17]);
});

test('fonts are only IBM Plex Sans Arabic, Bricolage Grotesque and Instrument Sans', () => {
  const fonts = fs.readFileSync(path.join(ROOT, 'public/assets/fonts.css'), 'utf8') + css;
  assert.doesNotMatch(fonts, /font-family:[^;]*\b(Inter|Cairo)\b/);
});

test('logos stay real PNG files (the redesign package shipped JPEG copies under .png names — never use those)', () => {
  for (const app of ['main', 'seller', 'ship', 'admin']) {
    const head = fs.readFileSync(path.join(ROOT, `public/assets/logo-${app}.png`)).subarray(0, 8).toString('hex');
    assert.equal(head, '89504e470d0a1a0a', `logo-${app}.png must be a PNG`);
  }
});
