// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Home (owner request): products come first; services are reached from Account.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', f), 'utf8');

test('the home page has no promotional blocks before the products', () => {
  const core = read('core.js');
  const home = core.slice(core.indexOf('async function home('), core.indexOf('async function collectionPage('));
  assert.ok(!/editorialHero|trustStrip|howItWorks|giftBand|featuredshops|data-aisle/.test(home));
  assert.match(home, /id="cats">\$\{!q && !category \? homeChips\(\)/);
});

test('the services removed from the home page are in Account', () => {
  const account = read('route-account.js');
  const box = account.match(/\$\{section\('services', 'Services', `[\s\S]*?`\)\}\n/)[0]; // opens and closes like the other Account sections
  for (const href of ['#/request', '#/giftcards', '/refunds']) assert.ok(box.includes(`href="${href}"`), href);
  assert.match(account, /How Kinan works/);
  assert.match(read('i18n.js'), /'Services': '/);
});

test('sort and price fields are only on search and category pages, and never filter the home page unseen', () => {
  const core = read('core.js');
  const home = core.slice(core.indexOf('async function home('), core.indexOf('async function collectionPage('));
  assert.match(home, /\$\{q \|\| category \? `\$\{q \? '<div class="sechead"><h2>Products<\/h2><\/div>' : ''\}\s*\$\{toolbar\(\)\}` : /);
  assert.match(home, /if \(!q && !category\) filters = \{ sort: 'new', min_price: '', max_price: '' \};/);
});
