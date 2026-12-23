// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// A LOCAL test server for the phone apps' visual checks (reels/tool/qa, warehouse/tool/qa): synthetic people, products,
// parcels and orders in a new temporary DATA_DIR, demo payment only, listening on 127.0.0.1. Never uses a database.
//   PORT=3999 node scripts/qa-apps-server.js
// Test accounts (password "local-test-1"): buyer@example.test, wh@example.test.
'use strict';
const fs = require('fs'); const os = require('os'); const path = require('path');
for (const k of Object.keys(process.env)) if (/KEY|SECRET|TOKEN|DATABASE|_URL|PASSWORD|SMTP|PG/i.test(k) && !/PROXY/i.test(k)) delete process.env[k];
const PORT = Number(process.env.PORT) || 3999; const base = `http://127.0.0.1:${PORT}`;
Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-qa-')), PUBLIC_BASE_URL: base, RUN_JOBS: '0', NODE_ENV: 'development', CHARM_PRICES: '0' });

const db = require('../src/db'); const auth = require('../src/auth'); const { server } = require('../src/server');
const NOW = Date.now(); const pass = auth.hashPassword('local-test-1');
db.users.insert({ id: 'usr_qabuyer', email: 'buyer@example.test', role: 'buyer', name: 'Lina Buyer', status: 'active', pass, created_at: NOW });
db.users.insert({ id: 'usr_qawh', email: 'wh@example.test', role: 'warehouse', name: 'Wei Staff', status: 'active', pass, created_at: NOW });
db.sellers.insert({ id: 'sel_qa', status: 'active', shop_name: 'BrightBrew', user_id: 'usr_none', logo: `${base}/assets/shop-brightbrew-logo.png` });
const img = (n) => `${base}/assets/${n}`;
const goods = [
  ['Dog leash, soft grip', 'مقود كلب بمقبض ناعم', 'pets', ['ebay-leash-mint.jpg', 'ebay-leash-blue.jpg', 'ebay-leash-pink.jpg'], 14.5, 22, ['Mint', 'Blue', 'Pink']],
  ['Coffee brewing set for two', 'طقم تحضير القهوة لشخصين', 'home', ['shop-brightbrew-cover.jpg'], 32, null, null],
  ['Desk organiser with drawers', 'منظم مكتب بأدراج', 'home', ['shop-deskory-cover.jpg', 'shop-deskory-logo.png'], 18.9, null, null],
];
goods.forEach(([title, title_ar, category, images, price, was, colours], i) => db.listings.insert({
  id: `lst_qa${i}`, seller_id: 'sel_qa', status: 'active', title, title_ar, currency: 'USD', category, images: images.map(img), weight_kg: 0.4, created_at: NOW - i * 3600e3,
  skus: (colours || ['One']).map((c, n) => ({ mp_sku_id: `k${i}${n}`, props: colours ? `Color:${c}` : '', price, ...(was ? { was_price: was } : {}), stock: n === 2 ? 0 : 5 }))
}));
const order = (id, more) => db.orders.insert({
  id, buyer_id: 'usr_qabuyer', status: 'ready_to_ship', currency: 'USD', subtotal: 32, shipping_fee: 5, total: 37, paid_at: NOW - 86400e3, created_at: NOW - 86400e3,
  lines: [{ listing_id: 'lst_qa1', seller_id: 'sel_qa', mp_sku_id: 'k10', title: goods[1][0], qty: 1, unit_price: 32, price: 32 }],
  sub_orders: [{ seller_id: 'sel_qa', status: 'WAIT_BUYER_CONFIRM_GOODS', manual: true }],
  shipping_address: { name: 'Lina Buyer', phone: '+35621000000', country_code: 'MT', city: 'Valletta', line1: '2 Republic Street', postal_code: 'VLT 1000' }, ...more
});
order('ord_qa00000000000001', {}); order('ord_qa00000000000002', { status: 'purchased' });
const parcel = (order_id, tracking, status, more) => db.parcels.insert({ order_id, seller_id: 'sel_qa', tracking, status, created_at: NOW, ...more });
parcel('ord_qa00000000000001', 'SF100200300', 'received', { weight_g: 850, location: 'A-01', received_at: new Date(NOW).toISOString() });
parcel('ord_qa00000000000002', 'SF100200301', 'expected');
server.listen(PORT, '127.0.0.1', () => console.log(`ready ${base}`));
