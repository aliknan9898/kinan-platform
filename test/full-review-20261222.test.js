// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Regressions found in the full review of 22 Dec 2026 (every page opened in English and Arabic, every script checked
// for names that are never defined).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-review-'));
const db = require('../src/db');

test('Admin defines the K and $$ helpers its sections use (Integrations showed "K is not defined")', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'admin.html'), 'utf8');
  assert.match(html, /K\.supplierCopy\(/, 'Admin still uses K.supplierCopy');
  assert.match(html, /\$\$\('/, 'Admin still uses $$');
  const defs = html.match(/^const \$\$ = [^\n]+\n[\s\S]*?^};\n/m);
  assert.ok(defs, 'K and $$ are defined in admin.html');
  const ctx = vm.createContext({ document: { querySelectorAll: () => [1, 2] } });
  vm.runInContext(`${defs[0]}; this.K = K; this.$$ = $$;`, ctx);
  assert.equal(ctx.K.supplierCopy('Set TAOBAO_APP_KEY on taobao'), 'Set supplier API key on Supplier');
  assert.deepEqual(ctx.$$('x'), [1, 2]);
});

test('Delivery countries: no queue pass yet reads "not yet", not "undefined checked · {}"', () => {
  const report = require('../src/services/catalog/eligibility').report();
  assert.equal(report.last_run, null);
});

test('Warehouse: a parcel for an item without options never reads "undefined"', () => {
  const lists = () => require('../src/services/shipping/warehouse').lists().expected;
  const o = db.orders.insert({ status: 'awaiting_parcels', currency: 'usd', total: 9, lines: [{ line_no: 1, title: 'Lamp', qty: 1, price: 9, mp_sku_id: 'np1' }], shipping_address: { name: 'n', city: 'c', country: 'MT' } });
  db.parcels.insert({ tracking: 'NOPROPS1', order_id: o.id, mp_sku_id: 'np1', status: 'expected' });
  assert.equal(lists().find((x) => x.tracking === 'NOPROPS1').item, 'Lamp × 1');
  const o2 = db.orders.insert({ status: 'awaiting_parcels', currency: 'usd', total: 9, lines: [{ line_no: 1, title: 'Lamp', props: 'Red', qty: 2, price: 9, mp_sku_id: 'np2' }], shipping_address: { name: 'n', city: 'c', country: 'MT' } });
  db.parcels.insert({ tracking: 'PROPS2', order_id: o2.id, mp_sku_id: 'np2', status: 'expected' });
  assert.equal(lists().find((x) => x.tracking === 'PROPS2').item, 'Lamp — Red × 2');
});
