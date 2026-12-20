'use strict';
/* The brand name is always written in English (Kinan / KINAN), also inside Arabic text: owner decision, 20 Dec 2026.
   No Arabic spelling of the name may appear in any tracked text file: web pages and scripts, server strings, the
   Flutter strings of the four apps, the iOS and Android strings, tests, docs and reports. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
// The name with or without a kasra, and the misspelling with a yaa, written as escapes so this file holds none of them.
const ARABIC_NAME = /\u0643\u0650?\u064A?\u0646\u0627\u0646/;

function trackedFiles() {
  try {
    return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        if (['node_modules', '.git', 'build', '.dart_tool'].includes(e.name)) continue;
        const rel = path.join(dir, e.name);
        if (e.isDirectory()) walk(rel);
        else out.push(rel);
      }
    };
    walk('.');
    return out;
  }
}

test('the brand name is never written in Arabic letters', () => {
  const text = /\.(html|js|css|json|md|arb|dart|strings|xml|plist|txt|ya?ml)$/;
  const found = [];
  for (const rel of trackedFiles()) {
    if (!text.test(rel)) continue;
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) continue;
    if (ARABIC_NAME.test(fs.readFileSync(file, 'utf8'))) found.push(rel);
  }
  assert.deepEqual(found, []);
});
