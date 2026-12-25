// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* The shop fetches product pages ahead of a tap (prefetch=1): same product data, but not counted as a product view. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-pdp-'));
delete process.env.DATABASE_URL;
delete process.env.STRIPE_SECRET_KEY;
const db = require('../src/db');

test('prefetching a product page returns it without counting a view; opening it counts one', async () => {
  const seller = require('../src/services/orders/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', title: 'Prefetch fixture', source: 'manual', currency: 'usd',
    skus: [{ mp_sku_id: 'pf', price: 12, stock: 5, props: 'One' }] });
  const { server } = require('../src/server');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/api/catalog/${l.id}`;
  const views = () => db.views.all((v) => v.listing_id === l.id).reduce((a, v) => a + v.n, 0);
  try {
    const pre = await (await fetch(`${base}?prefetch=1`)).json();
    assert.equal(pre.id, l.id); assert.equal(pre.title, 'Prefetch fixture');
    assert.equal(views(), 0, 'a prefetch is not a view');
    const open = await (await fetch(base)).json();
    assert.deepEqual(open.skus, pre.skus, 'same data either way');
    assert.equal(views(), 1);
  } finally { await new Promise((r) => server.close(r)); }
});
