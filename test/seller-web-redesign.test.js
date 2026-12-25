'use strict';
/* Seller Center web redesign (phase E4): token purple, one tracker per seller order (the carrier tracking), the stage-only timeline in the API,
   and the sales trend against the previous 30 days. Synthetic data in a temporary DATA_DIR. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'sweb-'));
for (const k of ['STRIPE_SECRET_KEY', 'DATABASE_URL']) delete process.env[k];
const db = require('../src/db');
const orders = require('../src/services/orders/orders');
const ops = require('../src/services/admin/ops');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('the seller order view carries only the marketplace stage events', () => {
  const s = db.sellers.insert({ shop_name: 'Stage', status: 'active' });
  const o = db.orders.insert({ buyer_id: 'usr_b', status: 'shipped', currency: 'gbp', total: 10, lines: [{ line_no: '1', seller_id: s.id, price: 10, qty: 1, cost_cny: 0, title: 'Mug' }], sub_orders: [],
    timeline: [{ event: 'paid', at: 1 }, { event: 'address_changed', at: 2, address: 'private' }, { event: 'status:procuring', at: 3 }, { event: 'shipped', at: 4 }, { event: 'note', at: 5, text: 'internal' }] });
  const view = orders.sellerView(db.orders.get(o.id), s.id);
  assert.deepEqual(view.timeline, [{ event: 'paid', at: 1 }, { event: 'procuring', at: 3 }, { event: 'shipped', at: 4 }]);
  assert.doesNotMatch(JSON.stringify(view), /private|internal/);
});

test('seller stats compare sales with the 30 days before', () => {
  const s = db.sellers.insert({ shop_name: 'Trend', status: 'active' });
  const day = 86400e3; const now = Date.now();
  const sale = (paidAt, price, status = 'delivered') => db.orders.insert({ buyer_id: 'usr_b', status, paid_at: paidAt, currency: 'gbp', lines: [{ seller_id: s.id, listing_id: 'lst_x', price, qty: 1 }], sub_orders: [], timeline: [] });
  sale(now - 2 * day, 60); sale(now - 40 * day, 50); sale(now - 45 * day, 99, 'refunded');
  const st = ops.sellerStats(db.sellers.get(s.id), 30);
  assert.equal(st.revenue, 60);
  assert.equal(st.revenue_prev, 50, 'refunded orders do not count');
});

test('Seller Center uses the token purple and shows one tracker and the trend', () => {
  const page = read('public/seller.html');
  assert.match(page, /:root \{ --jade: #48278C;/);
  assert.match(page, /:root\[data-theme="dark"\] \{ --jade: #5e38ab; --jade-text: #b399ec;/);
  assert.doesNotMatch(page, /#4b319b/i);
  // One tracker per order: the carrier tracking below the lines. The six-stage list was removed (owner, 20 Dec 2026).
  assert.doesNotMatch(page, /K\.stages\(/);
  assert.match(page, /vs the previous 30 days/);
  assert.match(read('public/assets/seller.webmanifest'), /"theme_color": "#48278C"/);
});
