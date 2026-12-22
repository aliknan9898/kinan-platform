'use strict';
// Kinan demo seed: one email and password that signs in to all five apps, on a LOCAL demo data folder only.
//
//   DEMO_EMAIL=you@example.com DEMO_PASSWORD='at least 8 chars' DATA_DIR=./data-demo node scripts/demo-seed.js
//
// What it creates (idempotent: run it again and nothing is duplicated):
//   - a customer account (Kinan Shop) and a seller account with an approved, active shop (Kinan Seller)
//   - one staff account with the admin role (Kinan Admin, Kinan Warehouse and Kinan Ship sign in with it;
//     staff emails are unique, and the warehouse and the Ship preview routes already accept admin)
//   - a few active products in the demo shop, one paid order waiting for its parcel, and one parcel expected
//     at the warehouse, so every app has something to show
//   - the Kinan Ship preview switched on (sample rates only)
//
// Safety: it refuses to run in production, with a DATABASE_URL, or without its own DATA_DIR. It never changes an
// account it did not create (accounts it creates carry demo: true). The password comes from the environment only:
// it is never written to the repository or to an app.

const path = require('path');

function refuse(msg) { console.error(`[demo-seed] refused: ${msg}`); process.exit(1); }

const email = String(process.env.DEMO_EMAIL || '').trim().toLowerCase();
const password = String(process.env.DEMO_PASSWORD || '');
if (process.env.NODE_ENV === 'production') refuse('NODE_ENV is production');
if (process.env.DATABASE_URL) refuse('DATABASE_URL is set: the demo uses a local data folder only');
if (process.env.RENDER || process.env.RENDER_SERVICE_ID) refuse('this looks like a Render service');
if (!process.env.DATA_DIR) refuse('set DATA_DIR to a demo data folder');
if (path.resolve(process.env.DATA_DIR) === path.resolve(__dirname, '..', 'data')) refuse('DATA_DIR is the default data folder; use a separate demo folder');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) refuse('set DEMO_EMAIL');
if (password.length < 8) refuse('set DEMO_PASSWORD (at least 8 characters)');

const db = require('../src/db');
const auth = require('../src/auth');

if (auth.ownerEmail && auth.ownerEmail(email)) refuse('DEMO_EMAIL is an owner address (OWNER_EMAIL); owner addresses sign in with Google only');

const out = [];
/** Find the demo account for a role, or create it. An account with this email and role that the seed did not create is left alone. */
function account(role, extra = {}) {
  const same = db.users.find((u) => u.email === email && u.role === role);
  if (same && !same.demo) refuse(`${email} already has a real ${role} account in this data folder; use another DEMO_EMAIL or folder`);
  if (same) { out.push(`${role}: kept`); return same; }
  const u = db.users.insert({ email, name: 'Kinan Demo', role, status: 'active', pass: auth.hashPassword(password), demo: true, ...extra });
  out.push(`${role}: created`);
  return u;
}

// Staff emails are unique: a real staff account with another role on this email stops the seed.
const staffOther = db.users.find((u) => u.email === email && u.role !== 'admin' && !['buyer', 'seller'].includes(u.role));
if (staffOther) refuse(`${email} is already a ${staffOther.role} staff account here`);

account('buyer');
const sellerUser = account('seller');
const admin = account('admin', { name: 'Kinan Demo Admin' });

let shop = sellerUser.seller_id && db.sellers.get(sellerUser.seller_id);
if (!shop) {
  shop = db.sellers.insert({ user_id: sellerUser.id, shop_name: 'Kinan Demo Shop', status: 'active', commission_pct: 10, auto_pay: false, taobao: null, demo: true,
    terms: { version: auth.SELLER_TERMS_VERSION || 'demo', accepted_at: Date.now(), ip: null } });
  db.users.update(sellerUser.id, { seller_id: shop.id });
  out.push('shop: created');
}
// Demo shops count as verified (KYC approved), or the server's identity rule moves them back to pending
if (shop.demo && (shop.status !== 'active' || shop.kyc?.state !== 'approved')) {
  shop = db.sellers.update(shop.id, { status: 'active', kyc: { state: 'approved', decided_at: Date.now(), decided_by: 'demo-seed', reason: null, history: [] } });
  out.push('shop: active and verified (demo)');
}

const NOW = Date.now();
const products = [
  ['Ceramic pour-over set', 'طقم تقطير قهوة خزفي', 'home', 34, '/assets/kinan-store-cover.jpg'],
  ['Pet leash, mint', 'مقود للحيوانات، نعناعي', 'pets', 12, '/assets/ebay-leash-mint.jpg'],
  ['Pet leash, pink', 'مقود للحيوانات، وردي', 'pets', 12, '/assets/ebay-leash-pink.jpg'],
  ['Glow desk lamp', 'مصباح مكتب', 'home', 29, '/assets/shop-glowtheory-cover.jpg']
];
products.forEach(([title, title_ar, category, price, image], i) => {
  const id = `lst_demo${i + 1}`;
  if (db.listings.get(id)) return;
  db.listings.insert({ id, seller_id: shop.id, status: 'active', title, title_ar, currency: 'USD', category, images: [image], demo: true,
    skus: [{ mp_sku_id: `demo_sku_${i + 1}`, price, stock: 25 }], created_at: NOW - i * 60e3 });
  out.push(`product: ${title}`);
});

// One paid order whose parcel is on its way to the warehouse: Warehouse can receive it, Shop and Admin see it move.
if (!db.orders.find((o) => o.demo === true)) {
  const buyer = db.users.find((u) => u.email === email && u.role === 'buyer');
  const o = db.orders.insert({ buyer_id: buyer.id, email, status: 'awaiting_parcels', currency: 'usd', subtotal: 34, total: 34, shipping_fee: 0, demo: true,
    shipping_address: { name: 'Kinan Demo', line1: '1 Demo Street', city: 'Valletta', postal_code: 'VLT 1000', country: 'Malta', country_code: 'MT' },
    lines: [{ line_no: 1, title: products[0][0], qty: 1, price: 34, mp_sku_id: 'demo_sku_1', seller_id: shop.id, listing_id: 'lst_demo1' }], timeline: [{ at: NOW, status: 'paid' }],
    // the supplier has sent it to the warehouse (manual purchase, no live supplier order)
    sub_orders: [{ seller_id: shop.id, status: 'WAIT_BUYER_CONFIRM_GOODS', manual: true }] });
  db.parcels.insert({ tracking: 'KNDEMO0001', order_id: o.id, mp_sku_id: 'demo_sku_1', status: 'expected', demo: true });
  out.push('order: paid, parcel KNDEMO0001 expected at the warehouse');
}

// Ship preview on for staff (sample rates; KINAN_SHIP_MODE=demo in scripts/demo-start.sh opens it to the demo)
require('../src/ship/settings').set({ preview: true }, admin);
out.push('ship preview: on');

db.flush ? Promise.resolve(db.flush()).then(done) : done();
function done() {
  console.log(`[demo-seed] ${email}\n  ${out.join('\n  ')}`);
  setTimeout(() => process.exit(0), 300);
}
