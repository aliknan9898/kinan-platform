// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Affiliate seller model: Kinan buys from every supplier; sellers cannot connect or pay their own Taobao account. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const server = fs.readFileSync(path.join(__dirname, '../src/server.js'), 'utf8');
const terms = fs.readFileSync(path.join(__dirname, '../public/legal/seller-terms.html'), 'utf8');

test('seller Taobao accounts are off unless the owner enables them', () => {
  assert.match(server, /const sellerOwnTaobao = \(\) => process\.env\.SELLER_TAOBAO_ACCOUNTS === '1'/);
  assert.match(server, /'\/api\/seller\/taobao\/connect'[\s\S]{0,120}if \(!sellerOwnTaobao\(\)\) throw httpError\(403/);
  assert.match(server, /'\/api\/seller\/orders\/:id\/pay'[\s\S]{0,140}!sellerOwnTaobao\(\)\) throw httpError\(403, 'Kinan pays the supplier/);
});

test('seller terms describe the affiliate model', () => {
  assert.match(terms, /You are an affiliate seller/);
  assert.match(terms, /Kinan buys every product from its suppliers, pays them/);
  assert.doesNotMatch(terms, /your own stock|buy and ship yourself|on your own eBay account/i);
});

test('seller pages no longer offer external store integration', () => {
  for (const f of ['about-seller.html', 'about-seller-en.html']) {
    const html = fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
    assert.doesNotMatch(html, /id="integration"|#integration/, f);
  }
});
