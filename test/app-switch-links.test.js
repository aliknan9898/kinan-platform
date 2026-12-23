'use strict';
// The same store icon links the two apps both ways: Kinan Shop → Seller Center, Seller Center → Kinan Shop.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

test('Kinan Shop header links to Seller Center with the store icon', () => {
  const shop = read('shop.html');
  assert.match(shop, /<a class="iconbtn sellbtn" href="\/seller"[^>]*id="nav-sell"/);
});

test('Seller Center links back to Kinan Shop with the same store icon (phone top bar and desktop sidebar)', () => {
  const seller = read('seller.html');
  assert.match(seller, /<a class="shopbtn" href="\/shop" id="nav-shop"/);
  assert.match(seller, /<a class="shopbtn" href="\/shop" id="nav-shop-side"/);
  const icon = (html) => html.match(/<path d="M3\.5 9\.5 5 4\.5h14l1\.5 5"\/>.*?<\/svg>/)[0];
  assert.strictEqual(icon(seller), icon(require('./shop-source')()));
});
