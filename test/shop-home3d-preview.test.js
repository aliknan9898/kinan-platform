// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The 3D home page is the shop's first page (owner request, 25 Dec 2026); /shop?home=plain opens on the products alone.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = path.join(__dirname, '..', 'public', 'assets');
const read = (f) => fs.readFileSync(path.join(A, f), 'utf8');
const core = read('core.js');
const mod = read('route-home3d.js');

test('the 3D home opens by default, never on search or category pages, and can be left out with ?home=plain', () => {
  const home = core.slice(core.indexOf('async function home('), core.indexOf('async function collectionPage('));
  assert.match(home, /const preview3d = !q && !category && new URLSearchParams\(location\.search\)\.get\('home'\) !== 'plain';/);
  assert.strictEqual((core.match(/homePreview\(v\)/g) || []).length, 1);
  assert.match(core, /if \(preview3d\) \{[^}]*homePreview\(v\)/, 'only behind the preview3d check');
  for (const call of home.match(/^.*homePreviewBands\(v\).*$/gm)) assert.match(call, /^\s*if \(preview3d\) /);
  assert.doesNotMatch(fs.readFileSync(path.join(A, '..', 'shop.html'), 'utf8'), /home3d\.css|home3d-/);
});

test('bands inside the product grid do not shift the paging offset', () => {
  assert.match(core, /const existing = append \? \(results\.querySelectorAll\('\.grid > \.card'\)\.length\) : 0;/);
});

test('every 3D picture is served from Kinan itself and exists', () => {
  assert.doesNotMatch(mod + read('home3d.css'), /https?:\/\//);
  const names = new Set([...mod.matchAll(/art\('(\w+)'/g)].map((m) => m[1]).concat([...mod.match(/DEPT_ART = \{([^}]+)\}/)[1].matchAll(/: '(\w+)'/g)].map((m) => m[1])));
  assert.ok(names.size >= 11);
  let total = 0;
  for (const n of names) total += fs.statSync(path.join(A, `home3d-${n}.webp`)).size;
  assert.ok(total < 200 * 1024, `${total} bytes of pictures`);
});

test('every text of the preview has an Arabic translation', () => {
  const ar = read('i18n.js');
  for (const [, s] of mod.matchAll(/\bt\('([^']+)'\)/g)) assert.ok(ar.includes(`'${s}': '`), s);
});
