#!/usr/bin/env node
// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * QA fixture for side-by-side screenshots of the Seller Center website (public/seller.html) and the seller app against
 * ONE local backend. Writes a demo shop (products, orders, ledger, a customer message) and a small Kinan catalogue into
 * an EMPTY temporary DATA_DIR through the backend's own db module. Nothing here is real: no supplier, no payment.
 * Never point DATA_DIR at real data, never set DATABASE_URL: the script refuses both.
 *   DATA_DIR=$(mktemp -d) node seller/tool/qa/seed_seller_backend.js
 * Sign in as seller@kinan.test / demo-seller-1. Images are the website's own artwork under /assets.
 */
const fs = require('fs');
const path = require('path');
if (process.env.DATABASE_URL) { console.error('Refusing: DATABASE_URL is set (QA seed is for an empty local JSON store only).'); process.exit(1); }
const dir = process.env.DATA_DIR;
if (!dir || !fs.existsSync(dir) || fs.readdirSync(dir).some((f) => f.endsWith('.json') && fs.statSync(path.join(dir, f)).size > 2)) {
  console.error('Refusing: DATA_DIR must be an existing, empty temporary directory.'); process.exit(1);
}
const root = path.join(__dirname, '../../..');
const db = require(path.join(root, 'src/db.js'));
const auth = require(path.join(root, 'src/auth.js'));
const base = String(process.env.PUBLIC_BASE_URL || 'http://127.0.0.1:3999').replace(/\/+$/, '');
const now = Date.now();
const day = 864e5;

// The demo seller: active, verified, current Seller Terms accepted.
db.users.insert({ id: 'u_seller_demo', role: 'seller', status: 'active', email: 'seller@kinan.test', name: 'Demo Seller',
  pass: auth.hashPassword('demo-seller-1'), seller_id: 'sel_demo', created_at: now - 90 * day });
db.sellers.insert({ id: 'sel_demo', user_id: 'u_seller_demo', shop_name: 'Casanova Home', status: 'active', created_at: now - 90 * day,
  description: 'Home & living, picked by hand.', return_policy: 'Returns within 14 days of delivery.', default_markup_pct: 30,
  logo: `${base}/assets/shop-casanova-logo.png`, cover: `${base}/assets/shop-casanova-cover.jpg` });
db.sellers.update('sel_demo', { status: 'active', kyc: { state: 'approved', decided_at: now - 80 * day },
  terms: { version: auth.SELLER_TERMS_VERSION, accepted_at: now - 80 * day, ip: null } });

const img = (shop) => `${base}/assets/shop-${shop}-cover.jpg`;
const sku = (id, props, price, stock, cost) => ({ mp_sku_id: id, props: JSON.stringify({ Option: props }), price, stock, in_stock: stock > 0, cost_cny: cost });
const products = [
  ['lst_s1', 'Linen cushion cover, 45 × 45 cm', 'active', 'manual', [sku('s1a', 'Sand', 18.5, 40, 52), sku('s1b', 'Olive', 18.5, 12, 52)]],
  ['lst_s2', 'Ceramic table lamp with fabric shade', 'active', 'manual', [sku('s2a', 'White', 64, 8, 230)]],
  ['lst_s3', 'Woven storage basket, set of 3', 'pending_review', 'manual', [sku('s3a', 'Natural', 39, 20, 120)]],
  ['lst_s4', 'Scented soy candle 200 g', 'paused', 'manual', [sku('s4a', 'Fig', 16, 30, 35), sku('s4b', 'Cedar', 16, 30, 35)]],
  ['lst_s5', 'Cotton throw blanket', 'rejected', 'manual', [sku('s5a', 'Grey', 42, 15, 140)]],
];
products.forEach(([id, title, status, source, skus], i) => db.listings.insert({
  id, seller_id: 'sel_demo', status, source, category: 'home', title, description: `${title}. Demo product for local visual QA.`,
  images: [img(i % 2 ? 'glowtheory' : 'casanova')], own_images: [], skus, created_at: now - (i + 1) * day, updated_at: now - (i + 1) * day,
  ...(status === 'rejected' ? { review: { state: 'rejected', reason: 'Add a clearer photo of the blanket.' } } : {}),
}));

// The Kinan catalogue: active CJ products of the Kinan store, with a supplier cost (never shown to sellers).
require(path.join(root, 'src/services/orders/buyforme.js')).systemSeller();
[['lst_k1', 'Wireless earbuds with charging case', 'voltcorner', 14.2], ['lst_k2', 'Yoga mat 6 mm, non-slip', 'peakmotion', 9.8],
  ['lst_k3', 'Silk sleep mask', 'glowtheory', 3.4], ['lst_k4', 'USB-C fast charger 65 W', 'voltcorner', 8.9]].forEach(([id, title, shop, cost], i) => db.listings.insert({
  id, seller_id: 'sel_kinan', status: 'active', source: 'cj', category: 'other', title, description: `${title}. Demo catalogue product.`,
  images: [img(shop)], collections: ['home'], sourcing: { gb_days: 9, quality: 10 - i }, created_at: now - i * day,
  skus: [{ mp_sku_id: `${id}_a`, props: 'Standard', price: Math.round(cost * 2.2 * 100) / 100, stock: 50, cost_sale: cost }],
}));

// Orders: delivered, shipped (Kinan handles the supplier), and one cancelled.
const order = (id, status, daysAgo, lines, subStatus) => db.orders.insert({
  id, buyer_id: 'u_buyer_demo', status, currency: 'usd', created_at: now - daysAgo * day, updated_at: now - daysAgo * day,
  lines: lines.map(([listing, skuId, title, qty, price, cost]) => ({ listing_id: listing, mp_sku_id: skuId, seller_id: 'sel_demo', title, props: '{"Option":"Sand"}', qty, price, cost_cny: cost, image: img('casanova') })),
  sub_orders: [{ seller_id: 'sel_demo', direct: true, status: subStatus }],
});
order('ord_qa000001aa', 'delivered', 12, [['lst_s1', 's1a', 'Linen cushion cover, 45 × 45 cm', 2, 18.5, 52]], 'AE_DELIVERED');
order('ord_qa000002bb', 'shipped', 3, [['lst_s2', 's2a', 'Ceramic table lamp with fabric shade', 1, 64, 230], ['lst_s1', 's1b', 'Linen cushion cover, 45 × 45 cm', 1, 18.5, 52]], 'AE_SHIPPED');
order('ord_qa000003cc', 'cancelled', 6, [['lst_s4', 's4a', 'Scented soy candle 200 g', 1, 16, 35]], 'AE_CANCELLED');
db.users.insert({ id: 'u_buyer_demo', role: 'buyer', status: 'active', email: 'buyer@kinan.test', name: 'Sara Demo', created_at: now - 30 * day });
db.messages.insert({ order_id: 'ord_qa000002bb', thread: 'sel_demo', from: 'buyer', user_id: 'u_buyer_demo', name: 'Sara', text: 'Hello! Is the lamp shade washable?', read_by: ['u_buyer_demo'], created_at: now - 2 * day });
db.messages.insert({ order_id: 'ord_qa000002bb', thread: 'sel_demo', from: 'seller', user_id: 'u_seller_demo', name: 'Casanova Home', text: 'Yes — it comes off and can be hand washed.', read_by: ['u_seller_demo'], created_at: now - 2 * day + 3600e3 });

// Ledger: one sale paid out to the balance, one still waiting for delivery.
db.ledger.insert({ order_id: 'ord_qa000001aa', seller_id: 'sel_demo', type: 'sale', currency: 'usd', gross: 37, commission: 4.6, cost: 14.44, net: 17.96, status: 'payable', created_at: now - 10 * day });
db.ledger.insert({ order_id: 'ord_qa000002bb', seller_id: 'sel_demo', type: 'sale', currency: 'usd', gross: 82.5, commission: 9.9, cost: 39.17, net: 33.43, status: 'pending_payout', created_at: now - 3 * day });

Promise.resolve(db.flush()).then(() => { console.log(`Seeded the demo seller (seller@kinan.test), ${products.length} products, 4 catalogue items, 3 orders into ${dir}`); process.exit(0); });
