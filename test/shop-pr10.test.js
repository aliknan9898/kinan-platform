'use strict';
// PR 10 guards: themed parcel journey, Buy for me steps, legal measure, offline page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (...p) => fs.readFileSync(path.join(__dirname, '..', 'public', ...p), 'utf8');

test('parcel journey follows the theme and marks the current step', () => {
  const css = read('assets', 'common.js').split("st.id = 'jrny-css'")[1].split('appendChild')[0];
  assert.doesNotMatch(css.replace(/var\(--[\w-]+,#[0-9a-f]+\)/g, ''), /background:#fff\b|color:#6b7280/);
  const js = read('assets', 'common.js');
  assert.match(js, /aria-current="step"/);
  assert.match(js, /role="list" aria-label="/);
});

test('Buy for me shows three steps', () => {
  assert.match(read('assets', 'route-request.js'), /class="bfm-steps"/);
});

test('legal pages keep a readable line length', () => {
  assert.match(read('legal', '_shell.html'), /max-width: 68ch/);
});

test('offline page is bilingual with a retry button and is not cached with personal data', () => {
  const sw = read('sw.js');
  const html = new Function(`${sw.match(/const OFFLINE = [\s\S]*?;\n/)[0]} return OFFLINE;`)();
  assert.match(html, /You are offline/);
  assert.match(html, /لا يوجد اتصال/);
  assert.match(html, /<button[^>]*location\.reload\(\)/);
  assert.match(sw, /u\.pathname\.startsWith\('\/assets\/'\)/); // still only static assets are cached
});
