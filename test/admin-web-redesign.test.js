'use strict';
/*
 * Admin web redesign (phase E3): the six sidebar groups of the brief, the 20-section access editor with
 * [No access | View | Manage], Money badges with a confirmation, and the design-token colours. Static checks; no network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const admin = read('public/admin.html');

test('the sidebar has the six groups of the brief, with section search', () => {
  const groups = [...admin.matchAll(/^\s*\['([^']+)',\['/gm)].map((m) => m[1]);
  assert.deepEqual(groups, ['Overview', 'Orders & Fulfillment', 'Products & Catalog', 'Sales & Finance', 'Customers & Sellers', 'Settings & System']);
  assert.match(admin, /id="admin-search" type="search"/);
});

test('the access editor offers No access, View and Manage for each of the 20 sections', () => {
  const sections = require('../src/services/accounts/staffAccess').catalogue();
  assert.equal(sections.length, 20);
  assert.deepEqual(sections.filter((s) => s.money).map((s) => s.key),
    ['buying_orders_from_suppliers', 'cancel_and_refund_orders', 'returns', 'customer_wallets', 'seller_withdrawals', 'reports_and_ledger', 'discount_codes']);
  assert.match(admin, /level\('', 'No access', 'none'\)\}\$\{level\('view', 'View', 'view'\)\}\$\{level\('manage', 'Manage', 'manage', !s\.can_manage\)\}/);
  assert.match(admin, /role="radiogroup"/);
  assert.match(admin, /<span class="pill money">Money<\/span>/);
  assert.match(admin, /This section moves or shows money\. Give this employee access to it\?/, 'granting a Money section asks first');
});

test('"No access" is neutral grey, never green, in light and dark', () => {
  assert.match(admin, /--perm-none:#e4e9e6; --perm-none-line:#7a8982; --perm-none-ink:#46544f;/);
  assert.match(admin, /--perm-none:#2a3833; --perm-none-line:#6b8279; --perm-none-ink:#cbd5d0;/);
  assert.match(admin, /\.lvl\.none input:checked \+ span \{ background:var\(--perm-none\); color:var\(--perm-none-ink\); \}/);
  assert.match(admin, /--bad:#c0261d/, 'danger colour from the tokens');
  assert.match(read('public/admin/erp-dashboard.html'), /--bad: #c0261d/);
});

test('the eBay publisher uses the Admin header and asks before publishing', () => {
  const ebay = read('public/admin-ebay.html');
  assert.match(ebay, /logo-admin\.png/);
  assert.match(ebay, /name="theme-color" content="#172923"/);
  assert.match(ebay, /confirm\(t\('Publish this product/);
  assert.doesNotMatch(admin + ebay + read('public/admin/erp-dashboard.html'), /STRICTLY GBP|ZERO USD/, 'no spec notes in the UI');
});
