// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Seller Center: shop profile, verification, products, orders, earnings, payouts, eBay, and supplier search. */
const { config } = require('../config');
const db = require('../db');
const auth = require('../auth');
const sellerAuth = require('../taobao/sellerAuth');
const catalog = require('../services/catalog/catalog');
const orders = require('../services/orders/orders');
const shopSvc = require('../services/storefront/shop');
const moneySvc = require('../services/money/money');
const aliexpress = require('../services/suppliers/aliexpress');
const cjs = require('../services/suppliers/cj');
const messages = require('../services/accounts/messages');
const ops = require('../services/admin/ops');
const { httpError } = auth;
const bgs = require('../services/suppliers/banggood');
const { readJson } = require('../http/respond');
const { clientIp, throttle, recordFailure, safeReturnTo, throttleLight, reqLang } = require('../http/request');
const { r, SELLER, SELLER_OR_STAFF } = require('../http/router');

// Seller (and Kinan store staff) password: also replaces a temporary password
r('POST', '/api/seller/password', SELLER, async ({ req, user }) => {
  throttle(clientIp(req));
  const b = await readJson(req); const u = db.users.get(user.id);
  if (!u?.pass) throw httpError(409, 'This account has no password — use “Forgot password”');
  if (!auth.checkPassword(String(b?.current || ''), u.pass)) { recordFailure(clientIp(req)); throw httpError(401, 'Your current password is not correct'); }
  const next = String(b?.password || '');
  if (next.length < 10) throw httpError(400, 'The new password must be at least 10 characters');
  if (next === b.current) throw httpError(400, 'Choose a password different from the temporary one');
  db.users.update(u.id, { pass: auth.hashPassword(next), must_change_password: false });
  const keep = auth.tokenFromRequest(req); const crypto = require('crypto'); const keepHash = keep ? crypto.createHash('sha256').update(keep).digest('hex') : null;
  for (const s of db.sessions.all((x) => x.user_id === u.id && x.token_hash !== keepHash)) db.sessions.remove(s.id);
  return { ok: true };
});

/** Set SELLER_SUPPLIER_IMPORTS=0 to restrict supplier imports to Kinan and the owner. */
const supplierAllowed = (s) => process.env.SELLER_SUPPLIER_IMPORTS !== '0' || (s && (s.id === require('../services/orders/buyforme').systemSeller().id || auth.isOwner(db.users.get(s.user_id))));
// Affiliate model: Kinan buys from every supplier. Sellers' own Taobao accounts are off unless the owner enables them.
const sellerOwnTaobao = () => process.env.SELLER_TAOBAO_ACCOUNTS === '1';
const supplierGate = (user, seller) => { if (user && user.role !== 'seller') return undefined; if (!supplierAllowed(seller)) throw httpError(403, 'Add products from the Kinan catalogue'); return undefined; };
const sellerSelf = (s) => ({ profit_commission_pct: Number(s.profit_commission_pct ?? config.profitCommissionPct), supplier_imports: supplierAllowed(s), verification: (({ state, reason, submitted_at }) => ({ state, reason, submitted_at }))(require('../services/accounts/kyc').view(s)), id: s.id, shop_name: s.shop_name, logo: s.logo || null, cover: s.cover || null, sections: shopSvc.storefrontSections(s), description: s.description || '', return_policy: s.return_policy || '', status: s.status, commission_pct: s.commission_pct, default_markup_pct: s.default_markup_pct ?? 30, auto_pay: s.auto_pay, taobao: sellerAuth.status(s), terms_ok: s.terms?.version === auth.SELLER_TERMS_VERSION, terms_version: auth.SELLER_TERMS_VERSION });
function sellerProductSources(profile) {
  const logo = db.settings.get('ebay_icon');
  const imports = profile.supplier_imports;
  return require('../services/suppliers/sellerProductSources').directory({
    taobao: imports && Boolean(sellerAuth.platformConnected() || profile.taobao?.connected),
    aliexpress: imports && aliexpress.apiReady(),
    cj: imports && require('../cj/client').enabled(),
    banggood: imports && require('../banggood/client').enabled(),
  }, logo ? `/brand/ebay-icon?v=${logo.at}` : null);
}
r('GET', '/api/seller/me', SELLER, async ({ seller }) => {
  const profile = sellerSelf(seller);
  return { ...profile, product_sources: sellerProductSources(profile) };
});
// Identity verification: details + document + live selfie, then the admin approves the shop
// Seller Terms: sellers who signed up before this version (or with Google/Facebook) accept them once in the Seller Center
r('POST', '/api/seller/terms', SELLER, async ({ req, user }) => {
  const b = await readJson(req); if (b.accept !== true) throw httpError(400, 'Please tick the box to accept the Seller Terms');
  const s = db.sellers.get(user.seller_id); if (!s) throw httpError(404, 'Shop not found');
  const first = !s.terms?.accepted_at;
  const saved = db.sellers.update(s.id, { terms: { version: auth.SELLER_TERMS_VERSION, accepted_at: Date.now(), ip: clientIp(req) } });
  if (first && s.status === 'pending') { require('../services/accounts/identity').ensure(db.users.get(saved.user_id)); require('../notify').sellerWelcome(saved); }
  return { ok: true, version: auth.SELLER_TERMS_VERSION };
});
r('GET', '/api/seller/verification', SELLER, async ({ seller }) => require('../services/accounts/kyc').view(seller));
r('POST', '/api/seller/verification', SELLER, async ({ req, seller, user }) => require('../services/accounts/kyc').submit(seller, user, await readJson(req)));
// Sign-up: read a printed identity document (passport, ID card, residence permit, licence; Arabic or English) and fill in the identity form (the seller checks it before sending)
const passportScans = new Map();
r('POST', '/api/seller/verification/scan', SELLER, async ({ req, seller }) => {
  if (seller.kyc?.state === 'approved') throw httpError(409, 'Your identity is already verified');
  const day = new Date().toISOString().slice(0, 10); const key = `${seller.id}|${day}`;
  const n = (passportScans.get(key) || 0) + 1;
  if (n > 8) throw httpError(429, 'Too many tries today — please fill in the form by hand');
  passportScans.set(key, n); if (passportScans.size > 5000) passportScans.clear();
  const b = await readJson(req);
  return require('../services/accounts/passport').readDocument(b?.image);
});
r('PATCH', '/api/seller/me', SELLER, async ({ req, seller }) => {
  const b = await readJson(req); const patch = shopSvc.profilePatch(b);
  if (b.shop_name) patch.shop_name = String(b.shop_name).slice(0, 80);
  if (b.default_markup_pct !== undefined) { const m = Number(b.default_markup_pct); if (!(m >= 0 && m <= 500)) throw httpError(400, 'Invalid markup'); patch.default_markup_pct = m; }
  if (b.auto_pay !== undefined) patch.auto_pay = Boolean(b.auto_pay);
  return sellerSelf(db.sellers.update(seller.id, patch));
});
r('GET', '/api/seller/taobao/connect', SELLER, async ({ seller, url }) => {
  if (!sellerOwnTaobao()) throw httpError(403, 'Kinan buys from Taobao for you, so no Taobao account is needed');
  const rt = url.searchParams.get('return_to');
  if (!config.appKey) throw httpError(503, 'Taobao connection is not set up on Kinan yet. Please try again later.');
  if (rt && !safeReturnTo(rt)) throw httpError(400, 'return_to must be this site or an app URL scheme');
  return { url: sellerAuth.buildAuthorizeUrl(seller.id, rt) };
});
r('POST', '/api/seller/products/preview', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || catalog.preview(seller, (await readJson(req)).link));
r('POST', '/api/seller/products', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || catalog.publish(seller, await readJson(req)));
r('POST', '/api/seller/products/aliexpress/preview', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || aliexpress.preview(seller, (await readJson(req)).link));
r('POST', '/api/seller/products/aliexpress', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || aliexpress.publish(seller, await readJson(req)));
r('POST', '/api/seller/products/link-preview', SELLER, async ({ req, seller, user }) => {
  supplierGate(user, seller);
  if (seller.status !== 'active') throw httpError(403, 'Seller account is awaiting admin approval');
  throttleLight(req);
  return require('../services/catalog/productPage').preview((await readJson(req)).link);
});
r('POST', '/api/seller/products/manual', SELLER, async ({ req, seller }) => catalog.publishManual(seller, await readJson(req)));
r('PUT', '/api/seller/products/:id/manual', SELLER, async ({ req, seller, params }) => catalog.publishManual(seller, await readJson(req), params.id));
r('POST', '/api/seller/ai/listing', SELLER, async ({ req, seller }) => { throttleLight(req); const b = await readJson(req); return require('../services/ai/ai').assist(seller, { ...b, lang: b.lang || reqLang(req) }); });
const sellerProducts = (seller) => db.listings.peek((l) => l.seller_id === seller.id && l.status !== 'removed');
const sellerOrders = (seller) => {
  const hidden = new Set(seller.hidden_orders || []);
  return db.orders.peek((o) => o.status !== 'pending_payment' && !hidden.has(o.id) && o.lines.some((l) => l.seller_id === seller.id));
};
const sellerProductView = (l) => require('../services/catalog/kinanCatalog').sellerSafe(l.ai_review ? { ...l, ai_review: { ...l.ai_review, before: undefined } } : l);
const newestSellerOrder = (a, b) => b.created_at - a.created_at || a.id.localeCompare(b.id);
function sellerPage(rows, url, map) {
  const page = Number(url.searchParams.get('page'));
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) throw httpError(400, 'Invalid page');
  const size = 30;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  return { items: rows.slice((current - 1) * size, current * size).map(map), total: rows.length, pages, page: current };
}
function sellerProductCounts(rows) {
  const counts = { all: rows.length, active: 0, pending_review: 0, rejected: 0, paused: 0, unavailable: 0, sync_errors: 0 };
  for (const l of rows) {
    if (l.status !== 'all' && l.status !== 'sync_errors' && Object.hasOwn(counts, l.status)) counts[l.status]++;
    if (l.sync_error && l.status !== 'unavailable') counts.sync_errors++;
  }
  return counts;
}
r('GET', '/api/seller/dashboard', SELLER, async ({ seller }) => {
  const list = sellerOrders(seller).sort(newestSellerOrder);
  let awaiting = 0, problems = 0, preparing = 0;
  for (const o of list) {
    const parts = (o.sub_orders || []).filter((part) => part.seller_id === seller.id && !part.direct);
    if (parts.some((part) => /WAIT_BUYER_P/.test(part.status))) awaiting++;
    if (parts.some((part) => part.error)) problems++;
    if (['paid', 'procuring'].includes(o.status) && parts.some((part) => !part.error && !/WAIT_BUYER_P/.test(part.status))) preparing++;
  }
  return { counts: sellerProductCounts(sellerProducts(seller)), orderCount: list.length,
    recent: list.slice(0, 5).map((o) => orders.sellerView(o, seller.id)), awaiting, problems, preparing,
    earnings: moneySvc.sellerBalance(seller.id) };
});
r('GET', '/api/seller/products', SELLER, async ({ seller, url }) => {
  const rows = sellerProducts(seller);
  if (!url.searchParams.has('page')) return rows.map(sellerProductView);
  const status = url.searchParams.get('status') || 'all';
  if (!['all', 'active', 'pending_review', 'rejected', 'paused'].includes(status)) throw httpError(400, 'Invalid product status');
  const counts = sellerProductCounts(rows);
  const filtered = status === 'all' ? rows : rows.filter((l) => l.status === status);
  filtered.sort((a, b) => (b.updated_at || b.created_at) - (a.updated_at || a.created_at) || a.id.localeCompare(b.id));
  return { ...sellerPage(filtered, url, sellerProductView), counts };
});
r('GET', '/api/seller/products/:id', SELLER, async ({ seller, params }) => {
  const l = db.listings.get(params.id);
  if (!l || l.seller_id !== seller.id || l.status === 'removed') throw httpError(404, 'Not found');
  return sellerProductView(l);
});
// the Kinan catalogue: sellers add Kinan's products to their shop at their own price (suppliers are not shown)
r('GET', '/api/seller/kinan-catalog', SELLER, async ({ seller, url }) => require('../services/catalog/kinanCatalog').browse(seller, { q: url.searchParams.get('q') || '', dept: url.searchParams.get('dept') || '', page: url.searchParams.get('page') || 1 }));
r('GET', '/api/seller/kinan-catalog/:id', SELLER, async ({ seller, params }) => require('../services/catalog/kinanCatalog').details(seller, params.id));
r('POST', '/api/seller/kinan-catalog/:id', SELLER, async ({ req, seller, params }) => require('../services/catalog/kinanCatalog').add(seller, params.id, await readJson(req)));
r('PATCH', '/api/seller/products/:id', SELLER, async ({ req, seller, params }) => {
  const l = db.listings.get(params.id); if (!l || l.seller_id !== seller.id) throw httpError(404, 'Not found');
  const b = await readJson(req); const patch = {};
  if (b.status) patch.status = catalog.sellerSetStatus(l, b.status);
  if (b.prices) patch.skus = l.skus.map((s) => (b.prices[s.mp_sku_id] > 0 ? { ...s, price: Math.round(b.prices[s.mp_sku_id] * 100) / 100 } : s));
  const KC = require('../services/catalog/kinanCatalog');
  if (b.prices && l.from_kinan) for (const s of patch.skus) { const kp = KC.lineCost(l, s); if (!(s.price > kp)) throw httpError(400, `The price must be higher than the Kinan price (${kp})`); }
  return KC.sellerSafe(b.prices && !l.from_kinan ? catalog.checkMargins(db.listings.update(l.id, patch)) : db.listings.update(l.id, patch));
});
// Remove products from the seller's shop (kept in the records for past orders, hidden everywhere, taken off eBay)
r('POST', '/api/seller/products/remove', SELLER, async ({ req, seller }) => {
  const ids = [...new Set((await readJson(req)).ids || [])].slice(0, 500);
  let removed = 0;
  for (const id of ids) {
    const l = db.listings.get(id); if (!l || l.seller_id !== seller.id || l.status === 'removed') continue;
    if (l.ebay?.listing_id) { try { await require('../services/ebay/ebay').endOne(l.id); } catch (e) { console.warn('[remove] eBay', e.message); } }
    db.listings.update(l.id, { status: 'removed', removed_at: Date.now(), removed_by: 'seller', status_before_remove: l.status });
    removed++;
  }
  return { removed };
});
r('POST', '/api/seller/products/:id/resync', SELLER, async ({ seller, params }) => {
  const l = db.listings.get(params.id); if (!l || l.seller_id !== seller.id) throw httpError(404, 'Not found'); return require('../services/catalog/kinanCatalog').sellerSafe(await catalog.resync(l.id));
});
r('GET', '/api/seller/stats', SELLER, async ({ seller, url }) => ops.sellerStats(seller, Math.min(90, Math.max(7, Number(url.searchParams.get('days')) || 30))));
r('POST', '/api/seller/products/bulk', SELLER, async ({ req, seller }) => ops.bulkUpload(seller, (await readJson(req)).rows));
const sellerOrder = (seller, id) => { const o = db.orders.get(id); if (!o || !o.lines.some((l) => l.seller_id === seller.id) || o.status === 'pending_payment') throw httpError(404, 'Not found'); return o; };
r('GET', '/api/seller/orders/:id/messages', SELLER, async ({ seller, params }) => messages.threadsFor(sellerOrder(seller, params.id), { role: 'seller', seller_id: seller.id }));
r('POST', '/api/seller/orders/:id/messages', SELLER, async ({ req, seller, user, params }) => messages.post(sellerOrder(seller, params.id), { role: 'seller', seller_id: seller.id, user }, await readJson(req)));
/** Cancelled / refunded for this seller (same rule as the seller page): only those can be removed from the seller's list. */
const sellerCancelled = (view) => ['cancelled', 'refunded'].includes(view.status) ||
  (view.purchases.length > 0 && view.purchases.every((part) => /CANCEL/i.test(part.status || '')));
const hideOrders = (seller, ids) => db.sellers.update(seller.id, (s) => ({ ...s, hidden_orders: [...new Set([...(s.hidden_orders || []), ...ids])].slice(-5000) }));
r('POST', '/api/seller/orders/hide-cancelled', SELLER, async ({ seller }) => {
  const hidden = new Set(seller.hidden_orders || []);
  const ids = db.orders.all((o) => o.lines.some((l) => l.seller_id === seller.id) && o.status !== 'pending_payment' && !hidden.has(o.id)).filter((o) => sellerCancelled(orders.sellerView(o, seller.id))).map((o) => o.id);
  if (ids.length) hideOrders(seller, ids);
  return { hidden: ids.length };
});
/** Several cancelled orders at once (the Select mode of the Orders page). All-or-nothing: an open order refuses the whole batch. */
r('POST', '/api/seller/orders/hide', SELLER, async ({ req, seller }) => {
  const ids = [...new Set((await readJson(req)).ids || [])].filter((id) => typeof id === 'string');
  if (!ids.length || ids.length > 200) throw httpError(400, 'Choose between 1 and 200 orders');
  for (const id of ids) if (!sellerCancelled(orders.sellerView(sellerOrder(seller, id), seller.id))) throw httpError(409, 'Only cancelled orders can be removed from your list');
  hideOrders(seller, ids);
  return { hidden: ids.length };
});
r('POST', '/api/seller/orders/:id/hide', SELLER, async ({ seller, params }) => {
  const o = sellerOrder(seller, params.id);
  if (!sellerCancelled(orders.sellerView(o, seller.id))) throw httpError(409, 'Only cancelled orders can be removed from your list');
  hideOrders(seller, [o.id]);
  return { ok: true };
});
r('GET', '/api/seller/orders', SELLER, async ({ seller, url }) => {
  const rows = sellerOrders(seller).sort(newestSellerOrder);
  const map = (o) => orders.sellerView(o, seller.id);
  return url.searchParams.has('page') ? sellerPage(rows, url, map) : rows.map(map);
});
const sellerSub = (seller, id) => { const o = db.orders.get(id); const s = o?.sub_orders.find((x) => x.seller_id === seller.id && !x.direct && !x.manual); if (!s) throw httpError(404, 'Not found'); return { o, s }; };
r('POST', '/api/seller/orders/:id/pay', SELLER, async ({ seller, params }) => { if (sellerAuth.platformConnected() || !sellerOwnTaobao()) throw httpError(403, 'Kinan pays the supplier for this order'); const { o, s } = sellerSub(seller, params.id); return orders.paySub(o.id, s.outer_purchase_id); });
r('POST', '/api/seller/orders/:id/sync', SELLER, async ({ seller, params }) => {
  const o = sellerOrder(seller, params.id);
  const parts = (o.sub_orders || []).filter((part) => part.seller_id === seller.id && !part.manual);
  if (!parts.length) throw httpError(404, 'Not found');
  for (const part of parts) if (!part.direct) await orders.syncSub(o.id, part.outer_purchase_id);
  if (parts.some((part) => part.direct)) await require('../services/shipping/tracking').refresh(o.id, { maxAgeMs: 2 * 60e3, sellerId: seller.id });
  return orders.sellerView(db.orders.get(o.id), seller.id);
});
r('GET', '/api/seller/earnings', SELLER, async ({ seller }) => {
  const led = db.ledger.all((l) => l.seller_id === seller.id && l.status !== 'void');
  const b = moneySvc.sellerBalance(seller.id);
  return { ...b, payable: b.available, paid: b.withdrawn, entries: led.slice(-100).reverse(), payouts: moneySvc.listPayouts({ sellerId: seller.id }).slice(0, 50), payout_methods: moneySvc.methodsOf(seller).filter((m) => m.status !== 'removed').map(moneySvc.methodView), payout_rules: (() => { const P = require('../services/money/payouts'); const v = P.view(); return { next: v.next, days: v.day_names, methods: v.methods, stripe: v.stripe_connect && v.methods.stripe.enabled, stripe_state: seller.stripe_connect ? { started: true, enabled: Boolean(seller.stripe_connect.payouts_enabled), needs: seller.stripe_connect.requirements || [] } : null }; })() };
});
r('GET', '/api/seller/statement.pdf', SELLER, async ({ seller, url, res }) => {
  const f = ops.sellerStatementPdf(seller, { from: url.searchParams.get('from'), to: url.searchParams.get('to') });
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${f.name}"`, 'Content-Length': f.body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(f.body);
});
r('POST', '/api/seller/payouts', SELLER, async ({ req, seller }) => moneySvc.requestWithdrawal(seller, await readJson(req)));
// Payout accounts (IBAN, PayPal, Payoneer, Wise), each confirmed with a small test payment
r('POST', '/api/seller/stripe/onboard', SELLER, async ({ seller }) => require('../services/money/payouts').stripeOnboard(seller));
r('POST', '/api/seller/stripe/refresh', SELLER, async ({ seller }) => require('../services/money/payouts').stripeRefresh(seller));
r('POST', '/api/seller/payout-methods', SELLER, async ({ req, seller }) => moneySvc.addMethod(seller, await readJson(req)));
r('POST', '/api/seller/payout-methods/:id/confirm', SELLER, async ({ req, seller, params }) => { throttleLight(req); return moneySvc.confirmMethod(seller, params.id, await readJson(req)); });
r('POST', '/api/seller/payout-methods/:id/default', SELLER, async ({ seller, params }) => moneySvc.setDefault(seller, params.id));
r('DELETE', '/api/seller/payout-methods/:id', SELLER, async ({ seller, params }) => moneySvc.removeMethod(seller, params.id));
r('GET', '/api/banggood/categories', SELLER_OR_STAFF, async () => bgs.categories());
r('GET', '/api/banggood/products', SELLER_OR_STAFF, async ({ url, user, seller }) => supplierGate(user, seller) || bgs.listProducts({ cat_id: url.searchParams.get('cat_id'), page: url.searchParams.get('page') }));
r('POST', '/api/seller/products/banggood/preview', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || bgs.preview(seller, (await readJson(req)).ref));
const pickPublish = (b) => ({ ref: b.ref, prices: b.prices, title: b.title, description: b.description, category: b.category, keywords: b.keywords }); // sellers cannot set other fields
r('POST', '/api/seller/products/banggood', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || bgs.publish(seller, pickPublish(await readJson(req))));
r('GET', '/api/cj/search', SELLER_OR_STAFF, async ({ url, user, seller }) => supplierGate(user, seller) || cjs.search({ q: url.searchParams.get('q'), page: url.searchParams.get('page'), category: url.searchParams.get('category'), country: url.searchParams.get('country') }));
r('GET', '/api/cj/categories', SELLER_OR_STAFF, async () => cjs.categories());
r('POST', '/api/seller/products/cj/preview', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || cjs.preview(seller, (await readJson(req)).ref));
r('POST', '/api/seller/products/cj', SELLER, async ({ req, seller, user }) => supplierGate(user, seller) || cjs.publish(seller, pickPublish(await readJson(req))));
r('GET', '/api/seller/ebay', SELLER, async ({ seller }) => require('../services/ebay/ebay').sellerView(seller));
r('PUT', '/api/seller/ebay', SELLER, async ({ req, seller }) => require('../services/ebay/ebay').sellerSettings(seller, await readJson(req)));
r('POST', '/api/seller/ebay/connect', SELLER, async ({ seller }) => require('../services/ebay/ebay').sellerConnectUrl(seller));
r('POST', '/api/seller/ebay/disconnect', SELLER, async ({ seller }) => require('../services/ebay/ebay').sellerDisconnect(seller));
r('POST', '/api/seller/ebay/list', SELLER, async ({ req, seller }) => { const b = await readJson(req); return require('../services/ebay/ebay').sellerList(seller, { ids: Array.isArray(b.ids) ? b.ids.map(String) : undefined }); });
r('POST', '/api/seller/ebay/end/:id', SELLER, async ({ seller, params }) => { const l = db.listings.get(params.id); if (!l || l.seller_id !== seller.id) throw httpError(404, 'Not found'); return require('../services/ebay/ebay').endOne(l.id); });
r('POST', '/api/seller/ebay/orders/:id/pay', SELLER, async ({ seller, params }) => require('../services/ebay/ebay').payLink(seller, params.id));
