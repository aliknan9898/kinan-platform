'use strict';
/* The Arabic brand name is كنان (owner decision; كِنان with a kasra where a vowel mark helps), never "كينان".
   Checks every web page and script, the Flutter Arabic strings and the iOS Arabic strings. The Admin section
   search may still accept the misspelling as a keyword, so people who type it find the section. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
function* files(dir, exts) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'build', '.dart_tool'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p, exts);
    else if (exts.some((x) => e.name.endsWith(x))) yield p;
  }
}

test('user-facing Arabic never spells the brand "كينان"', () => {
  const found = [];
  const places = [['public', ['.html', '.js']], ['mobile/lib', ['.arb', '.dart']], ['seller/lib', ['.arb', '.dart']], ['ship/lib', ['.arb', '.dart']],
    ['admin/lib', ['.arb', '.dart']], ['packages', ['.arb', '.dart']], ['mobile/ios', ['.strings']], ['src', ['.js']]];
  for (const [dir, exts] of places) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const f of files(path.join(ROOT, dir), exts)) {
      const text = fs.readFileSync(f, 'utf8').replace(/'carriers parcel broker profit كنان كينان/, '');
      if (text.includes('كينان')) found.push(path.relative(ROOT, f));
    }
  }
  assert.deepEqual(found, []);
});
