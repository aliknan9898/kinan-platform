// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// The layout described in docs/ARCHITECTURE.md, and that no code or document points at a file that is not there.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const isFile = (p) => fs.existsSync(p) && fs.statSync(p).isFile();
const under = (dir, ext) => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((f) => path.join(dir, String(f))).filter((f) => f.endsWith(ext));

test('every service is in an area folder, and the map names every folder', () => {
  const entries = fs.readdirSync(path.join(ROOT, 'src/services'), { withFileTypes: true });
  assert.deepEqual(entries.filter((e) => !e.isDirectory()).map((e) => e.name), []);
  const map = fs.readFileSync(path.join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8').split('## `src/services/`')[1];
  assert.deepEqual([...map.matchAll(/^\| `(\w+)\/`/gm)].map((m) => m[1]).sort(), entries.map((e) => e.name).sort());
});

test('every module path in the server exists, also where a missing module is tolerated', () => {
  const missing = [];
  for (const f of under('src', '.js')) {
    for (const [, , p] of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/(?:require|optional)\(\s*(['"])(\.[^'"]+)\1\s*\)/g)) {
      const b = path.join(ROOT, path.dirname(f), p);
      if (![b, `${b}.js`, `${b}.json`, path.join(b, 'index.js')].some(isFile)) missing.push(`${f} -> ${p}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('links between the documents work', () => {
  const missing = [];
  for (const f of ['README.md', 'GEMINI.md', 'CLAUDE.md', 'AGENTS.md', ...under('docs', '.md')]) {
    for (const [, p] of fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\]\(([^)\s#]+)/g)) {
      if (!/^([a-z]+:|\/)/.test(p) && !fs.existsSync(path.join(ROOT, path.dirname(f), decodeURI(p)))) missing.push(`${f} -> ${p}`);
    }
  }
  assert.deepEqual(missing, []);
});
