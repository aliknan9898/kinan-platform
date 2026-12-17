// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Shop update spec v1, PR 4: shop.html is a small shell; route pages are lazily imported modules.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = path.join(__dirname, '..', 'public', 'assets');
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'shop.html'), 'utf8');
const core = fs.readFileSync(path.join(A, 'core.js'), 'utf8');
const chunks = JSON.parse(html.match(/<script type="application\/json" id="kn-chunks">([^<]+)<\/script>/)[1]);

test('shop.html shell stays under 25 KB and has no inline app code', () => {
  assert.ok(Buffer.byteLength(html) <= 25 * 1024, `${Buffer.byteLength(html)} bytes`);
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
  assert.doesNotMatch(html, /<style>/);
  assert.match(html, /<script src="\/assets\/core\.js"><\/script>/);
});

test('every listed route module exists, exports its pages and core keeps a lazy stub for each', () => {
  const files = fs.readdirSync(A).filter((f) => /^route-[\w-]+\.js$/.test(f)).sort();
  assert.deepStrictEqual(Object.values(chunks).map((u) => u.replace('/assets/', '')).sort(), files);
  for (const [name, url] of Object.entries(chunks)) {
    assert.strictEqual(url, `/assets/route-${name}.js`, 'flat /assets path, versioned by the server');
    const src = fs.readFileSync(path.join(A, `route-${name}.js`), 'utf8');
    const exported = src.match(/\nexport \{ ([\w, ]+) \};\n$/)[1].split(', ');
    for (const fn of exported) {
      assert.match(src, new RegExp(`\\n(?:async )?function ${fn}\\(`), `${fn} defined in route-${name}.js`);
      assert.match(core, new RegExp(`\\nfunction ${fn}\\(\\.\\.\\.args\\) \\{ return lazyRoute\\('${name}'\\)\\.then\\(\\(m\\) => m\\.${fn}\\(\\.\\.\\.args\\)\\); \\}`), `stub for ${fn}`);
      assert.doesNotMatch(core, new RegExp(`\\nasync function ${fn}\\(`), `${fn} not duplicated in core.js`);
    }
  }
});

test('route modules are never stored by the service worker at install time', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8');
  assert.doesNotMatch(sw.match(/const SHELL = \[[^\]]*\]/)[0], /route-/);
});
