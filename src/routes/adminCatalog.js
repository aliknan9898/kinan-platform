// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: products and where they come from (AliExpress, CJ, Banggood, Taobao, eBay), review, eligibility and collections. */
const jobMemory = require('../jobMemory');
const { config } = require('../config');
const db = require('../db');
const auth = require('../auth');
const sellerAuth = require('../taobao/sellerAuth');
const catalog = require('../services/catalog');
const admin = require('../services/admin');
const aliexpress = require('../services/aliexpress');
const cjs = require('../services/cj');
const { httpError } = auth;
const eligibility = require('../services/eligibility');
const bgs = require('../services/banggood');
const smartImport = require('../services/smartImportSettings');
const smartImportShadow = require('../services/smartImportShadow');
const smartImportProbe = require('../services/smartImportProbe');
const { r, ADMIN, STAFF, requireOwner, STREAMING } = require('../http/router');
const { readJson } = require('../http/respond');
const { runReclassify } = require('../jobs');

r('GET', '/api/admin/test-basket', ADMIN, async ({ url }) => require('../services/testOrder').basket(Object.fromEntries(url.searchParams)));
r('GET', '/api/admin/questions', ADMIN, async () => require('../services/assistant').pending());
r('POST', '/api/admin/questions/:id', ADMIN, async ({ req, params }) => require('../services/assistant').answer(params.id, (await readJson(req)).answer));
r('GET', '/api/admin/visual/status', ADMIN, async () => require('../services/visualCatalog').capability());
// Kinan's own Taobao account (sellers never sign in to Taobao)
r('GET', '/api/admin/taobao', ADMIN, async () => sellerAuth.platformStatus());
r('POST', '/api/admin/taobao/connect', ADMIN, async () => {
  if (!config.appKey) throw httpError(503, 'Add TAOBAO_APP_KEY and TAOBAO_APP_SECRET on the server first');
  return { url: sellerAuth.buildAuthorizeUrl(null, `${config.publicBaseUrl}/admin?taobao=connected`) };
});
r('PUT', '/api/admin/taobao/settings', ADMIN, async ({ req }) => sellerAuth.savePrefs(await readJson(req)));
r('POST', '/api/admin/taobao/disconnect', ADMIN, async () => { sellerAuth.disconnectPlatform(); return sellerAuth.platformStatus(); });
r('GET', '/api/admin/ai', ADMIN, async () => require('../services/ai').status());
r('PUT', '/api/admin/ai', ADMIN, async ({ req }) => require('../services/ai').savePrefs(await readJson(req)));
r('POST', '/api/admin/ai/improve', ADMIN, async () => require('../services/ai').improveKinan(40));
r('POST', '/api/admin/ai/undo/:id', ADMIN, async ({ params }) => { require('../services/ai').undo(params.id); return { ok: true }; });
// The owner's Kinan business dashboard: Kinan's own products, sales, profit, eBay and the other shops
r('GET', '/api/admin/kinan', ADMIN, async ({ url }) => require('../services/kinanDash').dashboard({ days: url.searchParams.get('days') }));
r('GET', '/api/admin/kinan/products.csv', ADMIN, async ({ url, res }) => {
  const csv = require('../services/kinanDash').productsCsv(url.searchParams.get('days'));
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kinan-products-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
  res.end('\ufeff' + csv); return undefined;
});
r('GET', '/api/admin/banggood', STAFF, async () => bgs.status());
r('PUT', '/api/admin/banggood/settings', ADMIN, async ({ req }) => bgs.savePrefs(await readJson(req)));
r('POST', '/api/admin/banggood/resync', ADMIN, async () => ({ checked: await bgs.resyncStale(300) }));
r('POST', '/api/admin/banggood/preview', ADMIN, async ({ req }) => bgs.preview(require('../services/buyforme').systemSeller(), (await readJson(req)).ref));
r('POST', '/api/admin/banggood/import', ADMIN, async ({ req }) => bgs.publish(require('../services/buyforme').systemSeller(), await readJson(req)));
r('GET', '/api/admin/banggood/orders', STAFF, async () => db.orders.all((o) => (o.sub_orders || []).some((s) => s.source === 'banggood')).sort((a, b) => b.created_at - a.created_at).slice(0, 200)
  .map((o) => ({ id: o.id, status: o.status, created_at: o.created_at, country: o.shipping_address?.country_code, parts: o.sub_orders.filter((s) => s.source === 'banggood').map((s) => ({ outer_purchase_id: s.outer_purchase_id, sale_record_id: s.sale_record_id || null, purchase_ids: s.purchase_ids, status: s.status, label: bgs.LABEL[s.status] || s.status, bg_status: s.bg_status || null, amount: s.bg_amount || null, error: s.error || null, logistics: s.logistics || [] })) })));
r('GET', '/api/admin/local-product-review', ADMIN, async () => require('../services/localProductReview').dashboard());
r('GET', '/api/admin/ai-review', STAFF, async () => require('../services/autoreview').status());
r('POST', '/api/admin/ai-review/run', ADMIN, async () => ({ reviewed: await require('../services/autoreview').tick({ max: 10 }) }));
r('POST', '/api/admin/listings/:id/ai-review', ADMIN, async ({ params }) => require('../services/autoreview').reviewListing(params.id, { force: true }).then((l) => ({ id: l.id, ai_review: { ...l.ai_review, before: undefined } })));
r('POST', '/api/admin/listings/:id/ai-undo', ADMIN, async ({ params }) => { const l = require('../services/autoreview').revert(params.id); return { id: l.id, title: l.title }; });
const smartImportBody = (req) => {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw httpError(415, 'Expected application/json');
  }
  return readJson(req);
};
r('GET', '/api/admin/smart-import', ADMIN, async () => smartImport.list());
r('GET', '/api/admin/smart-import/:source/shadow', ADMIN, async ({ params }) => smartImportShadow.get(params.source));
r('POST', '/api/admin/smart-import/:source/shadow', ADMIN, async ({ req, params }) => smartImportShadow.run(params.source, await smartImportBody(req)));
r('GET', '/api/admin/smart-import/:source/probe', ADMIN, async ({ params }) => smartImportProbe.capability(params.source));
r('POST', '/api/admin/smart-import/:source/probe', ADMIN, async ({ req, params }) => smartImportProbe.request(params.source, await smartImportBody(req)));
r('GET', '/api/admin/smart-import/:source/products', ADMIN, async ({ params, url }) => smartImport.products(params.source, url.searchParams));
r('PUT', '/api/admin/smart-import/:source', ADMIN, async ({ req, params }) => smartImport.save(params.source, await smartImportBody(req)));
r('POST', '/api/admin/smart-import/:source/review', ADMIN, async ({ req, params }) => smartImport.evaluate(params.source, await smartImportBody(req)));
// CJdropshipping: catalog, import, settings, wallet
r('GET', '/api/admin/cj', STAFF, async () => cjs.status());
r('PUT', '/api/admin/cj/settings', ADMIN, async ({ req }) => cjs.savePrefs(await readJson(req)));
r('POST', '/api/admin/cj/webhooks', ADMIN, async () => { db.settings.remove('set_cj_webhooks'); return cjs.registerWebhooks(); });
r('POST', '/api/admin/cj/resync', ADMIN, async () => ({ checked: await cjs.resyncStale(300) }));
r('POST', '/api/admin/cj/preview', ADMIN, async ({ req }) => cjs.preview(require('../services/buyforme').systemSeller(), (await readJson(req)).ref));
r('POST', '/api/admin/cj/import', ADMIN, async ({ req }) => cjs.publish(require('../services/buyforme').systemSeller(), await readJson(req)));
r('GET', '/api/admin/cj/bestsellers', ADMIN, async () => ({ prefs: cjs.autoPrefs(), state: cjs.autoState(), count: db.listings.peek((l) => l.cj_auto).length }));
r('PUT', '/api/admin/cj/bestsellers', ADMIN, async ({ req }) => cjs.saveAutoPrefs(await readJson(req)));
r('POST', '/api/admin/cj/bestsellers/run', ADMIN, async ({ req }) => { if (!require('../cj/client').enabled()) throw httpError(503, 'CJdropshipping is not connected'); const b = await readJson(req).catch(() => ({})); cjs.importBestSellers(b.count ? { count: b.count } : {}, 'admin').catch((e) => console.error('[cj] best sellers', e.message)); return { started: true }; });
r('GET', '/api/admin/cj/orders', STAFF, async () => db.orders.all((o) => (o.sub_orders || []).some((s) => s.source === 'cj')).sort((a, b) => b.created_at - a.created_at).slice(0, 200)
  .map((o) => ({ id: o.id, status: o.status, created_at: o.created_at, country: o.shipping_address?.country_code, cj_shipping: o.cj_shipping || null, parts: o.sub_orders.filter((s) => s.source === 'cj').map((s) => ({ outer_purchase_id: s.outer_purchase_id, status: s.status, label: cjs.LABEL[s.status] || s.status, cj_order: s.purchase_ids?.[0] || null, amount: s.cj_amount ?? null, method: s.cj_method || null, sandbox: Boolean(s.sandbox), error: s.error || null, tracking: (s.logistics || [])[0] || null })) })));
r('GET', '/api/admin/aliexpress', STAFF, async () => ({ ...aliexpress.status(), redirect_uri: config.aliexpress.redirectUri }));
r('POST', '/api/admin/aliexpress/connect', ADMIN, async () => ({ url: aliexpress.authorizeUrl() }));
r('POST', '/api/admin/aliexpress/disconnect', ADMIN, async () => aliexpress.disconnect());
// Seasonal collections (Christmas Shop from CJ's European warehouses)
r('GET', '/api/admin/collections/:id', ADMIN, async ({ params }) => { const sz = require('../services/seasonal'); return { state: sz.state(params.id), rows: sz.rows(params.id) }; });
r('GET', '/api/admin/media', ADMIN, async () => require('../services/media').status());
r('GET', '/api/admin/gpsr', ADMIN, async () => require('../services/gpsr').status());
r('PUT', '/api/admin/gpsr', ADMIN, async ({ req }) => require('../services/gpsr').save(await readJson(req)));
r('POST', '/api/admin/ebay/sellers/:id', ADMIN, async ({ req, params }) => require('../services/ebay').approveSeller(params.id, (await readJson(req)).approve !== false));
// The picture on the sellers' "Sell on eBay" card: an official eBay badge the owner uploads (if eBay's brand rules allow it)
r('PUT', '/api/admin/ebay/icon', ADMIN, async ({ req }) => {
  const b = await readJson(req); const v = String(b.image || '');
  if (!v) { const d = db.settings.get('ebay_icon'); if (d) db.settings.remove('ebay_icon'); return { icon: null }; }
  const m = v.match(/^data:image\/(png|jpeg|webp|svg\+xml);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw httpError(400, 'Choose a PNG, JPEG, WebP or SVG image');
  if (m[2].length > 300000) throw httpError(400, 'The image is too big (max ~200 KB)');
  const doc = { type: `image/${m[1]}`, data: m[2], at: Date.now() };
  if (db.settings.get('ebay_icon')) db.settings.update('ebay_icon', doc); else db.settings.insert({ id: 'ebay_icon', ...doc });
  return { icon: `/brand/ebay-icon?v=${doc.at}` };
});
r('GET', '/api/admin/ebay', ADMIN, async () => require('../services/ebay').status());
r('GET', '/api/admin/delivery-audit', ADMIN, async () => require('../services/deliveryAudit').status());
// Delivery eligibility per country (variant × country × route): coverage, variant detail, retries, shadow backfill, rollout
r('GET', '/api/admin/eligibility', ADMIN, async () => ({ ...eligibility.report(), config: eligibility.config() }));
r('GET', '/api/admin/eligibility/listing/:id', ADMIN, async ({ params }) => eligibility.detail(params.id));
r('POST', '/api/admin/eligibility/retry', ADMIN, async ({ req }) => eligibility.retry(await readJson(req)));
r('POST', '/api/admin/eligibility/run', ADMIN, async () => { require('../cj/client').background(() => eligibility.tick()).catch((e) => console.warn('[eligibility]', e.message)); return { started: true }; });
// Owner only: the backfill writes data, the configuration switches what customers see
r('POST', '/api/admin/eligibility/backfill', ADMIN, async ({ req, user }) => { const b = await readJson(req); if (b.apply) requireOwner(user); return eligibility.backfill({ apply: b.apply === true }); });
r('PATCH', '/api/admin/eligibility/config', ADMIN, async ({ req, user }) => { requireOwner(user); return eligibility.saveConfig(await readJson(req)); });
r('POST', '/api/admin/delivery-audit', ADMIN, async ({ user }) => {
  requireOwner(user);
  const audit = require('../services/deliveryAudit');
  const status = audit.status();
  if (status.per_country) throw httpError(409, 'Delivery is managed per country');
  if (status.active || status.running) throw httpError(409, 'Delivery audit is already active');
  require('../cj/client').background(jobMemory.track('delivery-audit-start', () => audit.run({ restart: true }))).catch((e) => console.warn('[delivery-audit]', e.message));
  return { started: true };
});
// Live import console: a snapshot, and the same data as a stream of events (services/importEvents.js)
r('GET', '/api/admin/imports/live', ADMIN, async () => require('../services/importEvents').snapshot());
r('GET', '/api/admin/imports/stream', ADMIN, async ({ req, res }) => { require('../services/importEvents').stream(req, res); return STREAMING; });
r('GET', '/api/admin/ae-sourcing', ADMIN, async () => require('../services/aeSourcing').status());
r('PUT', '/api/admin/ae-sourcing', ADMIN, async ({ req }) => require('../services/aeSourcing').savePrefs(await readJson(req)));
r('POST', '/api/admin/ae-sourcing/run', ADMIN, async ({ req }) => { const A = require('../services/aeSourcing'); if (A._running()) throw httpError(409, 'Already running'); const n = Number((await readJson(req)).count) || undefined; require('../cj/client').background(() => A.run({ count: n }, 'admin')).catch((e) => console.warn('[ae-sourcing]', e.message)); return { started: true }; });
r('POST', '/api/admin/ae-sourcing/stop', ADMIN, async () => require('../services/aeSourcing').stop());
// eBay: the owner's own stock (fixed price, sent from Malta), published only when the owner presses Publish
r('GET', '/api/admin/ebay/own', ADMIN, async () => require('../services/ebayOwn').view());
r('PUT', '/api/admin/ebay/own/:key', ADMIN, async ({ req, params }) => require('../services/ebayOwn').save(params.key, await readJson(req)));
r('POST', '/api/admin/ebay/own/:key/publish', ADMIN, async ({ params }) => require('../services/ebayOwn').publish(params.key));
r('POST', '/api/admin/ebay/own/:key/end', ADMIN, async ({ params }) => require('../services/ebayOwn').end(params.key));
// MaltaPost eSellers: postage and work orders for parcels posted from Malta (paid on MaltaPost's website)
r('GET', '/api/admin/maltapost', ADMIN, async () => require('../services/maltapost').view());
r('GET', '/api/admin/maltapost/lockers', ADMIN, async () => require('../services/maltapost').lockers());
r('POST', '/api/admin/maltapost/rates', ADMIN, async ({ req }) => require('../services/maltapost').rates(await readJson(req)));
r('POST', '/api/admin/maltapost/work-orders', ADMIN, async ({ req }) => require('../services/maltapost').create(await readJson(req)));
r('GET', '/api/admin/ebay/review', ADMIN, async () => require('../services/ebayLaunch').review());
r('POST', '/api/admin/ebay/launch', ADMIN, async ({ req }) => { const L = require('../services/ebayLaunch'); if (L._running()) throw httpError(409, 'The eBay launch is already running'); const n = Math.min(50, Math.max(1, Number((await readJson(req)).n) || 10)); require('../cj/client').background(() => L.launch({ n })).catch((e) => console.warn('[ebay] launch', e.message)); return { started: true, n }; });
r('GET', '/api/admin/sourcing', ADMIN, async () => require('../services/sourcing').status());
r('PUT', '/api/admin/sourcing', ADMIN, async ({ req }) => { const sr = require('../services/sourcing'); sr.savePrefs(await readJson(req)); return sr.status(); });
r('POST', '/api/admin/sourcing/start', ADMIN, async ({ req }) => { const sr = require('../services/sourcing'); const b = await readJson(req); sr.start({ count: b.count, photosOnly: b.photos_only === true }, 'admin'); return sr.status(); });
r('POST', '/api/admin/sourcing/stop', ADMIN, async () => { const sr = require('../services/sourcing'); sr.stop(); return sr.status(); });
r('GET', '/api/admin/ebay/products', ADMIN, async ({ url }) => require('../services/ebay').products({ filter: url.searchParams.get('filter') || 'all' }));
r('GET', '/api/admin/ebay/products.csv', ADMIN, async ({ res }) => { res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kinan-ebay-products.csv"' }); res.end('\ufeff' + require('../services/ebay').csv()); return undefined; });
r('GET', '/api/admin/ebay/connect', ADMIN, async () => ({ url: require('../ebay/client').authUrl() }));
r('POST', '/api/admin/ebay/code', ADMIN, async ({ req }) => { await require('../ebay/client').pasteCode((await readJson(req)).url); return require('../services/ebay').status(); });
r('POST', '/api/admin/ebay/disconnect', ADMIN, async () => { require('../ebay/client').disconnect(); return require('../services/ebay').status(); });
r('PUT', '/api/admin/ebay', ADMIN, async ({ req }) => { require('../services/ebay').savePrefs(await readJson(req)); return require('../services/ebay').status(); });
r('POST', '/api/admin/ebay/setup', ADMIN, async () => require('../services/ebay').policies().catch((e) => { console.warn('[ebay] setup', e.message); throw e; }));
r('POST', '/api/admin/ebay/best', ADMIN, async ({ req }) => { const e = require('../services/ebay'); if (e._running()) throw httpError(409, 'eBay listing is already running'); const b = await readJson(req); require('../cj/client').background(() => e.bestPicks({ collection: b.collection ? String(b.collection) : 'christmas', n: b.n })).catch((x) => console.warn('[ebay] best picks', x.message)); return { started: true }; });
r('POST', '/api/admin/ebay/list', ADMIN, async ({ req }) => { const e = require('../services/ebay'); const b = await readJson(req); if (b.listing_id) return e.listOne(String(b.listing_id)); if (e._running()) throw httpError(409, 'eBay listing is already running'); require('../cj/client').background(() => e.listMany({ collection: b.collection ? String(b.collection) : undefined, ids: Array.isArray(b.ids) ? b.ids.map(String) : undefined, limit: b.limit }, 'admin')).catch((x) => console.warn('[ebay]', x.message)); return { started: true }; });
r('POST', '/api/admin/ebay/end/:id', ADMIN, async ({ params }) => require('../services/ebay').endOne(params.id));
r('POST', '/api/admin/ebay/store', ADMIN, async () => { const e = require('../services/ebay'); const r = await e.syncStore(); if (r.has) require('../cj/client').background(() => e.organize()).catch((x) => console.warn('[ebay] organise', x.message)); return r; });
r('POST', '/api/admin/ebay/sync', ADMIN, async () => { const e = require('../services/ebay'); const orders = await e.importOrders(); const tracking = await e.pushTracking(); const stock = await e.sync(); return { orders, tracking, stock }; });
r('POST', '/api/admin/collections/:id/import', ADMIN, async ({ req, params }) => { const sz = require('../services/seasonal'); const b = await readJson(req); if (!sz.COLLECTIONS[params.id]) throw httpError(404, 'Unknown collection'); require('../cj/client').background(() => sz.importCollection(params.id, b, 'admin')).catch((e) => console.warn('[xmas]', e.message)); return { started: true, state: sz.state(params.id) }; });
r('POST', '/api/admin/collections/:id/polish', ADMIN, async ({ params }) => ({ rewritten: await require('../services/seasonal').polish(params.id) }));
r('GET', '/api/admin/collections/:id/export.csv', ADMIN, async ({ params, res }) => {
  const body = require('../services/seasonal').csv(params.id);
  res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kinan-${params.id}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
  res.end(body);
});
// Specialised shops run by the company (owner only). Temporary passwords are returned once, inside the PDF.
r('GET', '/api/admin/brand-shops', ADMIN, async ({ user }) => {
  if (!user.owner) throw httpError(403, 'Owner only');
  const B = require('../services/brandShops');
  return B.SHOPS.map((s) => { const x = db.sellers.find((y) => y.brand_slug === s.slug); return { slug: s.slug, name: s.name, depts: s.depts, email: `${s.slug}@kinan.shop`, exists: Boolean(x), id: x?.id || null, status: x?.status || null, products: x ? db.listings.peek((l) => l.seller_id === x.id && l.status === 'active').length : 0 }; });
});
r('POST', '/api/admin/brand-shops', ADMIN, async ({ req, user }) => {
  if (!user.owner) throw httpError(403, 'Owner only');
  const B = require('../services/brandShops');
  const b = await readJson(req);
  if (b?.activate === true) return { activated: B.approvePending(user.id) };
  if (typeof b?.auto === 'boolean') return { auto: B.setAuto(b.auto) };
  const shops = B.create({ reset: b?.reset === true, shared: b?.shared === true, owner: user.id, slugs: typeof b?.slug === 'string' ? [b.slug] : null });
  const fresh = shops.filter((s) => s.password);
  setImmediate(() => B.fill({ max: 60 }).then((r) => console.log('[brand-shops] filled', JSON.stringify(r))).catch((e) => console.warn('[brand-shops] fill', e.message)));
  return { created: fresh.length, shops: shops.map(({ password, ...s }) => s), ...(fresh.length ? { pdf: B.credentialsPdf(shops).toString('base64') } : {}) };
});
/** Admin → Users: Kinan's own store and the staff who run it (owner only). */
r('GET', '/api/admin/kinan-store', ADMIN, async ({ user }) => {
  if (!user.owner) throw httpError(403, 'Owner only');
  const s = auth.kinanStore();
  return { id: s.id, name: s.shop_name, logo: catalog.logoUrl(s), products: db.listings.peek((l) => l.seller_id === s.id && l.status === 'active').length,
    staff: db.users.all((u) => u.role === 'kinan_store').map((u) => ({ id: u.id, name: u.name || '', email: u.email, status: u.status })) };
});

// products by platform (AliExpress, CJ, Taobao, Banggood, Kinan catalogue, sellers' own, any new source)
r('GET', '/api/admin/platforms', ADMIN, async () => require('../services/platforms').summary());
r('GET', '/api/admin/platforms/:id', ADMIN, async ({ params, url }) => require('../services/platforms').products(params.id, { status: url.searchParams.get('status') || '', q: url.searchParams.get('q') || '', page: url.searchParams.get('page') || 1 }));
r('POST', '/api/admin/platforms/product/:id/status', ADMIN, async ({ req, params, user }) => require('../services/platforms').setStatus(params.id, (await readJson(req)).status, user));
r('GET', '/api/admin/listings', ADMIN, async ({ url }) => admin.listings({ status: url.searchParams.get('status') || undefined, page: url.searchParams.get('page') ?? undefined }));
r('POST', '/api/admin/sourcing/reclassify', ADMIN, async () => { const s = require('../services/sourcing'); require('../cj/client').background(() => runReclassify(s)).catch(() => {}); return { started: true }; });
// Many at once from the review queue: each one approved or rejected on its own, failures listed
r('POST', '/api/admin/listings/bulk', ADMIN, async ({ req, user }) => {
  const b = await readJson(req); const ids = [...new Set(Array.isArray(b.ids) ? b.ids.map(String) : [])].slice(0, 500);
  if (!ids.length) throw httpError(400, 'Choose at least one product');
  if (!['approve', 'reject'].includes(b.action)) throw httpError(400, 'Unknown action');
  if (b.action === 'reject' && !String(b.reason || '').trim()) throw httpError(400, 'Enter a rejection reason so the sellers know what to fix');
  let done = 0; const failed = [];
  for (const id of ids) {
    try { if (b.action === 'approve') catalog.approve(id, user); else catalog.reject(id, b.reason, user); done++; } catch (e) { failed.push({ id, error: e.message }); }
  }
  return { done, failed };
});
r('POST', '/api/admin/listings/:id/approve', ADMIN, async ({ params, user }) => catalog.approve(params.id, user));
r('POST', '/api/admin/listings/:id/reject', ADMIN, async ({ req, params, user }) => catalog.reject(params.id, (await readJson(req)).reason, user));
