'use strict';
/* Admin → Shops: Pause switches a working shop off for a while (its products leave Kinan Shop, checkout refuses
   them), Switch on brings it back without a new approval; only an active shop can be paused. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'seller-pause-'));
const db = require('../src/db');
const catalog = require('../src/services/catalog/catalog');
const admin = require('../src/services/admin/admin');

db.users.insert({ id: 'u1', email: 's@x.com', role: 'seller', status: 'active' });
db.sellers.insert({ id: 's1', user_id: 'u1', status: 'active', shop_name: 'Atlas', commission_pct: 10, kyc: { state: 'approved' } });
db.users.insert({ id: 'u2', email: 'p@x.com', role: 'seller', status: 'active' });
db.sellers.insert({ id: 's2', user_id: 'u2', status: 'pending', shop_name: 'New', commission_pct: 10 });
for (let i = 0; i < 3; i++) db.listings.insert({ id: `lst_p${i}`, seller_id: 's1', status: 'active', title: `Lamp ${i}`, currency: 'USD', images: [], skus: [{ mp_sku_id: `k${i}`, props: '', price: 10, stock: 5 }], category: 'home' });

test('pause hides the shop products; switch on brings them back', () => {
  assert.strictEqual(catalog.browse({ limit: 50 }).total, 3);
  const paused = admin.updateSeller('s1', { status: 'paused' });
  assert.strictEqual(paused.status, 'paused'); assert.ok(paused.paused_at > 0);
  assert.strictEqual(catalog.browse({ limit: 50 }).total, 0, 'no products from a paused shop');
  assert.strictEqual(db.listings.peek((l) => l.seller_id === 's1' && l.status === 'active').length, 3, 'the products themselves are untouched');
  assert.strictEqual(admin.sellers().find((x) => x.id === 's1').status, 'paused');
  const on = admin.updateSeller('s1', { status: 'active' });
  assert.strictEqual(on.status, 'active'); assert.strictEqual(on.paused_at, null);
  assert.strictEqual(catalog.browse({ limit: 50 }).total, 3);
  assert.throws(() => admin.updateSeller('s2', { status: 'paused' }), /Only an active shop/);
});
