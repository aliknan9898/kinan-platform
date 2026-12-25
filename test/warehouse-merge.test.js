// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The NSS address held in the server settings too is one warehouse, not two. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'wh-merge-'));
const db = require('../src/db');
const { config } = require('../src/config');
const n = require('../src/services/shipping/nss').warehouseAddress();
const W = require('../src/services/shipping/customerWarehouses');
const same = { name: n.name, detail_address: ` ${n.detail}`, district: n.district, city: n.city, state: n.state, zip: n.zip, mobile: n.mobile };
const reset = (w, enabled = {}) => {
  Object.assign(config.warehouse, w); const id = 'set_customer_warehouses';
  if (db.settings.get(id)) db.settings.update(id, { enabled, custom: [] }); else db.settings.insert({ id, enabled, custom: [] });
};
const china = async () => (await W.adminList()).warehouses.filter((w) => w.country === 'CN');

test('the same address from two sources is listed once', async () => {
  reset(same);
  assert.deepEqual((await china()).map((w) => w.key), ['nss']);
  assert.equal((await W.staffList()).filter((w) => w.country === 'CN').length, 1);
});
test('a warehouse opened under the merged key stays open, and closing it closes both', async () => {
  reset(same, { config: true });
  assert.equal((await china())[0].enabled, true); assert.equal((await W.addressesFor('KN1')).length, 1);
  await W.setEnabled('nss', false);
  assert.equal((await china())[0].enabled, false); assert.deepEqual(await W.addressesFor('KN1'), []);
});
test('a scan that still names the merged key is accepted', async () => {
  reset(same); assert.equal((await W.pick('config')).key, 'nss');
});
test('different addresses or recipients stay separate', async () => {
  reset({ ...same, detail_address: 'Other street 1' }); assert.equal((await china()).length, 2);
  reset({ ...same, name: 'Someone else' }); assert.equal((await china()).length, 2);
});
