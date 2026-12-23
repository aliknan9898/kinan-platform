#!/usr/bin/env node
// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * QA fixture for side-by-side screenshots of the website (PWA) and the native app against ONE local backend.
 * Writes demo shops / products / a demo buyer into an EMPTY temporary DATA_DIR through the backend's own db module.
 * Never point DATA_DIR at real data, never set DATABASE_URL: the script refuses both.
 *   DATA_DIR=$(mktemp -d) node mobile/tool/qa/seed_local_backend.js
 * Images are the website's own shop artwork under /assets (served by the local backend).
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

const shops = [
  ['casanova', 'Casanova Home', 'Home & living'],
  ['glowtheory', 'Glow Theory', 'Beauty'],
  ['peakmotion', 'Peak Motion', 'Sports'],
  ['voltcorner', 'Volt Corner', 'Electronics'],
];
const products = [
  ['Linen cushion cover, 45 × 45 cm', 'غطاء وسادة كتان ٤٥ × ٤٥ سم', 'casanova', 18.5, 'home', ['Sand', 'Olive', 'Stone']],
  ['Ceramic table lamp with fabric shade', 'مصباح طاولة سيراميك بغطاء قماشي', 'casanova', 64, 'home', ['White', 'Terracotta']],
  ['Vitamin C brightening serum 30 ml', 'سيروم فيتامين سي للإشراقة ٣٠ مل', 'glowtheory', 22.9, 'beauty', ['30 ml']],
  ['Silk sleep mask', 'قناع نوم من الحرير', 'glowtheory', 14.25, 'beauty', ['Black', 'Champagne']],
  ['Running shoes, breathable mesh', 'حذاء جري شبكي قابل للتنفس', 'peakmotion', 79.99, 'sports', ['40', '41', '42', '43']],
  ['Yoga mat 6 mm, non-slip', 'سجادة يوغا ٦ مم مانعة للانزلاق', 'peakmotion', 31, 'sports', ['Blue', 'Purple']],
  ['Wireless earbuds with charging case', 'سماعات لاسلكية مع علبة شحن', 'voltcorner', 45, 'electronics', ['Black', 'White']],
  ['USB-C fast charger 65 W', 'شاحن سريع USB-C بقوة ٦٥ واط', 'voltcorner', 27.5, 'electronics', ['EU plug', 'UK plug']],
];

for (const [id, name, tagline] of shops) {
  const uid = 'u_' + id;
  db.users.insert({ id: uid, role: 'seller', status: 'active', email: `${id}@seller.kinan.test`, name, created_at: now });
  db.sellers.insert({ id: 'sel_' + id, user_id: uid, shop_name: name, status: 'active', description: tagline,
    logo: `${base}/assets/shop-${id}-logo.png`, cover: `${base}/assets/shop-${id}-cover.jpg`, created_at: now });
  // insert() starts every seller as pending; a demo shop counts as KYC-approved so the server keeps it live at start-up
  db.sellers.update('sel_' + id, { status: 'active', kyc: { state: 'approved', decided_at: now } });
}
products.forEach(([title, titleAr, shop, price, category, variants], i) => {
  db.listings.insert({
    id: `lst_qa${i + 1}`, seller_id: 'sel_' + shop, status: 'active', source: 'manual', category,
    title, title_ar: titleAr, description: `${title}. Demo product for local visual QA.`,
    images: [`${base}/assets/shop-${shop}-cover.jpg`], created_at: now - i * 60e3,
    skus: variants.map((v, j) => ({ mp_sku_id: `sku_qa${i + 1}_${j + 1}`, props: JSON.stringify({ Option: v }), price: price + j, stock: 25, in_stock: true })),
  });
});
db.users.insert({ id: 'u_buyer_demo', role: 'buyer', email: 'buyer@kinan.test', name: 'Demo Buyer', created_at: now,
  status: 'active', pass: auth.hashPassword('demo-buyer-1') });
Promise.resolve(db.flush()).then(() => { console.log(`Seeded ${shops.length} shops, ${products.length} products, 1 demo buyer into ${dir}`); process.exit(0); });
