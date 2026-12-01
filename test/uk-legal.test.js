'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.COMPANY_NUMBER = '01234567';
process.env.OPERATOR_ADDRESS = '1 Test & Co, London WC2';
process.env.CONTACT_EMAIL = 'support@example.test';
process.env.CONTACT_PHONE = '+44 20 0000 0000';
const legal = require('../src/legal');

test('the legal pages publish the configured identity and maintain the deletion link', () => {
  assert.equal(legal.companyLine(undefined, 2026),
    '© 2026 KINAN COMMERCE LTD. Registered in England and Wales (Company No: 01234567). Registered Office: 1 Test & Co, London WC2.');
  assert.match(legal.render('/contact'), /1 Test &amp; Co, London WC2/);
  assert.match(legal.render('/contact'), /mailto:support@example.test/);
  assert.match(legal.render('/contact'), /\+44 20 0000 0000/);
  assert.match(legal.render('/privacy'), /id="data-deletion"/);
  assert.match(legal.render('/terms'), /laws of England and Wales/);
  assert.match(legal.render('/shipping'), /delivered duty paid/);
  assert.match(legal.render('/refunds'), /within 14 days/);
});

test('static and app footers share the identity, with escaped company data', () => {
  const page = '<html><head></head><body><main></main></body></html>';
  const expected = /Registered Office: 1 Test &amp; Co, London WC2\./;
  const shop = legal.decoratePage(page, 'shop.html');
  assert.match(shop, /<meta name="kinan-company-line"/);
  assert.match(shop, expected);
  const admin = legal.decoratePage(page, 'admin.html');
  assert.match(admin, /<footer>/);
  assert.match(admin, /href="\/refunds"/);
  assert.match(admin, expected);
  const existing = legal.decoratePage(page.replace('</body>',
    '<footer>© 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. · <a>Help</a></footer></body>'), 'warehouse.html');
  assert.doesNotMatch(existing, /Ali Almadhoun Mohammed Kinan/);
  assert.equal((existing.match(/<footer>/g) || []).length, 1);
  assert.equal(legal.companyLine({ name: 'KINAN COMMERCE LTD' }, 2026), '© 2026 KINAN COMMERCE LTD.');
});
