'use strict';
/* Legal pages run no scripts, so their "Cookie settings" is a link that makes the shop ask again. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-cookie-'));
const legal = require('../src/legal');

test('legal footer links to cookie settings only when analytics are configured', () => {
  delete process.env.GA_MEASUREMENT_ID; delete process.env.CLARITY_PROJECT_ID; delete process.env.META_PIXEL_ID; delete process.env.TIKTOK_PIXEL_ID;
  assert.doesNotMatch(legal.render('/privacy'), /cookie-settings/);
  process.env.GA_MEASUREMENT_ID = 'G-TEST123';
  try { assert.match(legal.render('/privacy'), /<a href="\/shop\?cookie-settings=1">Cookie settings<\/a>/); } finally { delete process.env.GA_MEASUREMENT_ID; }
});

test('the shop clears the saved choice and the parameter when asked from a legal page', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'common.js'), 'utf8');
  const block = src.slice(src.indexOf("if (q.has('cookie-settings'))"), src.indexOf('const c = consent();'));
  assert.match(block, /localStorage\.removeItem\('kinan_consent'\)/);
  assert.match(block, /q\.delete\('cookie-settings'\)/);
  assert.match(block, /history\.replaceState/);
});
