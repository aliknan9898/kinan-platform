// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The 3D design layer: every Kinan website loads it last, in the colour of its own logo.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const PUB = path.join(__dirname, '..', 'public');
const read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8');
const css = read('assets/kinan-3d.css');
const PAGES = { 'shop.html': 'shop', 'seller.html': 'seller', 'ship.html': 'ship', 'ship-soon.html': 'ship', 'admin.html': 'admin', 'warehouse.html': 'warehouse' };

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('each page names itself and loads the layer after its own styles', () => {
  for (const [file, name] of Object.entries(PAGES)) {
    const html = read(file); const head = html.slice(0, html.indexOf('</head>'));
    assert.match(html, new RegExp(`<body class="(?:[\\w-]+ )?k3 k3-${name}"[ >]`), file);
    assert.ok(head.lastIndexOf('kinan-3d.css') > Math.max(head.lastIndexOf('</style>'), head.lastIndexOf('kinan.css')), file);
  }
});

test('white text is readable on every brand band, from top to bottom', () => {
  const pairs = [...css.matchAll(/--k3-brand: (#[0-9a-f]{6}); --k3-brand-edge: (#[0-9a-f]{6})/g)];
  assert.ok(pairs.length >= 6);
  for (const [, top, edge] of pairs) for (const c of [top, edge]) assert.ok(contrast('#ffffff', c) >= 4.5, c);
  assert.ok(contrast('#172923', '#ffbd00') >= 4.5);
});

test('its pictures are small, local and decorative', () => {
  assert.doesNotMatch(css, /url\(|https?:/);
  for (const n of ['shop', 'globe', 'scanner']) assert.ok(fs.statSync(path.join(PUB, 'assets', `k3-${n}.webp`)).size < 20 * 1024, n);
  for (const file of Object.keys(PAGES)) for (const [tag] of read(file).matchAll(/<img class="k3-art"[^>]*>/g)) assert.match(tag, / alt=""/);
});

test('movement stops with "reduce motion"', () => { assert.match(css, /prefers-reduced-motion: reduce[^}]*transition: none/); });
