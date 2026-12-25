// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Partner API administration, the partners' store connectors, and the ERP desk (consolidation, ledger, returns). */
const db = require('../db');
const { httpError } = require('../auth');
const { readJson } = require('../http/respond');
const { clientIp, throttleLight, throttle, recordFailure } = require('../http/request');
const { r, ADMIN, FIN, WH, BUYER } = require('../http/router');

// Partner self-service (services: partner/onboarding.js): apply, one-time key link, admin review
const partnerApplyHits = new Map();
r('POST', '/api/partner/apply', null, async ({ req }) => {
  throttleLight(req);
  const ip = clientIp(req); const now = Date.now(); const h = (partnerApplyHits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (h.length >= 5) throw httpError(429, 'Too many applications from this connection — try again later');
  h.push(now); partnerApplyHits.set(ip, h); if (partnerApplyHits.size > 5000) partnerApplyHits.clear();
  return require('../partner/onboarding').apply(await readJson(req));
});
r('POST', '/api/partner/keys/reveal', null, async ({ req }) => { const ip = clientIp(req); throttle(ip); throttleLight(req); try { return require('../partner/onboarding').reveal((await readJson(req)).token); } catch (e) { if (e.status === 404) recordFailure(ip); throw e; } });
r('GET', '/api/partner/info', null, async () => ({ platforms: require('../partner/onboarding').PLATFORMS, markets: require('../partner/store').MARKETS, live: require('../partner/store').liveEnabled() }));
// Partner API administration (owner/admin only): organisations, stores, entitlements, keys, sandbox simulation
r('GET', '/api/admin/partners/applications', ADMIN, async () => require('../partner/onboarding').list());
r('POST', '/api/admin/partners/applications/:id/approve', ADMIN, async ({ req, user, params }) => require('../partner/onboarding').approve(params.id, await readJson(req), user));
r('POST', '/api/admin/partners/applications/:id/reject', ADMIN, async ({ req, user, params }) => require('../partner/onboarding').reject(params.id, (await readJson(req)).reason, user));
// Offer a KINAN product to partner stores (live catalogue): { eligible: true | false }
r('POST', '/api/admin/partners/products/:id/publication', ADMIN, async ({ req, params }) => {
  const id = String(params.id).match(/lst_[A-Za-z0-9]+/)?.[0]; const l = id && db.listings.get(id);
  if (!l || l.seller_id !== require('../services/orders/buyforme').systemSeller().id || !['cj', 'aliexpress'].includes(l.source)) throw httpError(404, 'Only KINAN’s own AliExpress or CJ products can be offered to partners');
  const eligible = (await readJson(req)).eligible !== false;
  db.listings.update(l.id, { partner_publication: eligible ? 'eligible' : 'review_required' });
  require('../partner/catalog').sync('live', { force: true });
  return { id: l.id, partner_publication: eligible ? 'eligible' : 'review_required', partner_product_id: `kp_${l.id.replace(/^lst_/, '')}` };
});
r('GET', '/api/admin/partners', ADMIN, async () => { const C = require('../partner/catalog'); C.sync('sandbox'); C.sync('live'); return { ...require('../partner/store').overview(), health: ['sandbox', 'live'].map((e) => C.health(e)) }; });
r('POST', '/api/admin/partners/orgs', ADMIN, async ({ req, user }) => require('../partner/store').createOrg(await readJson(req), user));
r('POST', '/api/admin/partners/orgs/:id/stores', ADMIN, async ({ req, user, params }) => require('../partner/store').createStore(params.id, await readJson(req), user));
r('POST', '/api/admin/partners/stores/:id', ADMIN, async ({ req, user, params }) => require('../partner/store').updateStore(params.id, await readJson(req), user));
r('POST', '/api/admin/partners/stores/:id/keys', ADMIN, async ({ req, user, params }) => require('../partner/store').issueKey(params.id, await readJson(req), user));
r('POST', '/api/admin/partners/keys/:id/revoke', ADMIN, async ({ user, params }) => require('../partner/store').revokeKey(params.id, user));
r('GET', '/api/admin/partners/orders', ADMIN, async () => {
  const pgm = require('../partner/pg'); if (!pgm.enabled() || !pgm.pool()) return { enabled: false, orders: [] };
  const [list, queues, hooks] = await Promise.all([require('../partner/orders').adminList('sandbox'), require('../partner/fulfilment').adminQueues('sandbox'), require('../partner/webhooks').adminSummary('sandbox')]);
  return { enabled: true, ...list, queues, webhooks: hooks };
});
r('POST', '/api/admin/partners/orders/:id/simulate', ADMIN, async ({ req, user, params }) => {
  const b = await readJson(req); const o = (await require('../partner/pg').q('SELECT env, store_id FROM partner_order WHERE id = $1', [params.id])).rows[0];
  if (!o) throw httpError(404, 'Order not found');
  const st = db.partner_stores.get(o.store_id) || { id: o.store_id };
  const r2 = await require('../partner/fulfilment').simulate({ env: o.env, store: st, actor: `admin:${user.email || user.id}` }, params.id, { action: b.action, ...(b.ship_from ? { ship_from: b.ship_from } : {}) });
  return { id: r2.order_id, status: r2.status };
});
r('POST', '/api/admin/partners/cancellations/:id/decide', ADMIN, async ({ req, user, params }) => { const b = await readJson(req); return require('../partner/fulfilment').decideCancellation(params.id, { accept: b.accept === true, reason: b.reason, actor: user.email || user.id }); });
r('POST', '/api/admin/partners/returns/:id/decide', ADMIN, async ({ req, user, params }) => { const b = await readJson(req); return require('../partner/fulfilment').decideReturn(params.id, { action: b.action, reason: b.reason, actor: user.email || user.id }); });
// Shopify connector (Batch 4)
const shopifyOn = () => { const pgm = require('../partner/pg'); if (!pgm.enabled() || !pgm.pool()) throw httpError(503, 'Partner ordering is switched off (PARTNER_ORDERS_ENABLED)'); if (!require('../partner/connectors/shopify').enabled()) throw httpError(503, 'The Shopify connector is switched off (PARTNER_SHOPIFY_ENABLED)'); return require('../partner/connectors/shopify'); };
r('GET', '/api/admin/partners/connections', ADMIN, async () => { const pgm = require('../partner/pg'); const S = require('../partner/connectors/shopify'); if (!pgm.enabled() || !pgm.pool()) return { enabled: false, ordering: false, connections: [] }; const out = await S.adminList(); return { ...out, ordering: true }; });
r('POST', '/api/admin/partners/stores/:id/shopify/install', ADMIN, async ({ req, params }) => shopifyOn().installUrl(params.id, (await readJson(req)).shop));
r('POST', '/api/admin/partners/stores/:id/shopify/dev-store', ADMIN, async ({ req, params }) => shopifyOn().connectDevStore(params.id, (await readJson(req)).shop));
// shared by Shopify and WooCommerce connections
const connectorsOn = () => { const pgm = require('../partner/pg'); if (!pgm.enabled() || !pgm.pool()) throw httpError(503, 'Partner ordering is switched off (PARTNER_ORDERS_ENABLED)'); return require('../partner/connectors/core'); };
const wooOn = () => { connectorsOn(); if (!require('../partner/connectors/woocommerce').enabled()) throw httpError(503, 'The WooCommerce connector is switched off (PARTNER_WOOCOMMERCE_ENABLED)'); return require('../partner/connectors/woocommerce'); };
r('POST', '/api/admin/partners/stores/:id/woocommerce/connect', ADMIN, async ({ req, params }) => wooOn().connectUrl(params.id, (await readJson(req)).store_url));
r('POST', '/api/admin/partners/stores/:id/woocommerce/keys', ADMIN, async ({ req, params }) => { const b = await readJson(req); return wooOn().connectWithKeys(params.id, b.store_url, b.consumer_key, b.consumer_secret); });
r('POST', '/api/admin/partners/connections/:id', ADMIN, async ({ req, params }) => connectorsOn().adminUpdate(params.id, await readJson(req)));
r('POST', '/api/admin/partners/connections/:id/sync', ADMIN, async ({ params }) => connectorsOn().syncOnce(params.id));
r('POST', '/api/admin/partners/connections/:id/orders/:oid/retry', ADMIN, async ({ params }) => connectorsOn().adminRetryOrder(params.id, params.oid));
r('POST', '/api/admin/partners/connections/:id/disconnect', ADMIN, async ({ params }) => connectorsOn().adminDisconnect(params.id));
r('POST', '/api/admin/partners/privacy/:id/done', ADMIN, async ({ params }) => connectorsOn().adminPrivacyDone(params.id));
r('POST', '/api/admin/partners/webhooks/deliveries/:id/replay', ADMIN, async ({ params }) => require('../partner/webhooks').adminReplay(params.id));

// ERP / logistics (PostgreSQL ERP tables). Every route answers 503 unless ERP_ENABLED=1.
const erpOn = () => { if (!require('../erp/pg').enabled()) throw httpError(503, 'The ERP is not enabled on this server'); };
const erpCall = async (fn) => {
  erpOn();
  try { return await fn(); } catch (e) {
    if (e && e.code && /^(ERP|RMA|LEDGER|CARRIER)_/.test(e.code)) throw Object.assign(httpError(Number(e.status) >= 400 && Number(e.status) < 600 ? Number(e.status) : 409, e.message), { code: e.code });
    throw e;
  }
};
const RMA_DESK = ['admin', 'support'];
r('GET', '/api/admin/consolidation', ADMIN, async ({ url }) => erpCall(() => require('../services/admin/adminErpService').listConsolidation({ limit: url.searchParams.get('limit') })));
r('POST', '/api/admin/consolidation/:id/release', ADMIN, async ({ params, user }) => erpCall(() => require('../services/admin/adminErpService').forceRelease(params.id, { adminId: user.id })));
r('POST', '/api/admin/consolidation/:id/split', ADMIN, async ({ params, user }) => erpCall(() => require('../services/admin/adminErpService').splitMissing(params.id, { adminId: user.id })));
r('GET', '/api/admin/ledger', FIN, async () => erpCall(() => require('../services/admin/adminErpService').ledgerSummary()));
r('POST', '/api/admin/ledger/approvals/:id', ADMIN, async ({ req, params, user }) => { const b = await readJson(req); return erpCall(() => require('../services/admin/adminErpService').decideApproval(params.id, { approve: b.approve === true, adminId: user.id })); });
r('GET', '/api/admin/rma', RMA_DESK, async ({ url }) => erpCall(() => require('../services/orders/rmaService').listRmas({ status: url.searchParams.get('status') || null, limit: url.searchParams.get('limit') })));
r('POST', '/api/admin/rma/:id/decide', ADMIN, async ({ req, params, user }) => { const b = await readJson(req); return erpCall(() => require('../services/orders/rmaService').decideRma(params.id, String(b.action || ''), { adminId: user.id, note: b.note })); });
r('POST', '/api/admin/rma/:id/inspect', WH, async ({ req, params, user }) => { const b = await readJson(req); return erpCall(() => require('../services/orders/rmaService').recordHubInspection(params.id, { condition: b.condition, refundGbp: b.refund_gbp, note: b.note, adminId: user.id, refund: user.role === 'admin' })); });
// Customers: their own returns only
r('POST', '/api/rma', BUYER, async ({ req, user }) => {
  const b = await readJson(req); const rma = require('../services/orders/rmaService');
  return erpCall(async () => rma.customerView(await rma.openRma({ orderId: String(b.order_id || ''), customerId: user.id, type: b.type, lines: Array.isArray(b.lines) ? b.lines.map(String) : undefined, evidenceUrls: b.evidence_urls, note: b.note })));
});
r('GET', '/api/rma', BUYER, async ({ user }) => erpCall(async () => (await require('../services/orders/rmaService').listRmas({ customerId: user.id })).map(require('../services/orders/rmaService').customerView)));
r('POST', '/api/rma/:id/choose', BUYER, async ({ req, params, user }) => { const b = await readJson(req); const rma = require('../services/orders/rmaService'); return erpCall(async () => rma.customerView(await rma.chooseOffer(params.id, String(b.option || ''), { customerId: user.id }))); });
r('POST', '/api/admin/partners/orders/:id/settle', ADMIN, async ({ req, user, params }) => { const b = await readJson(req); const o = await require('../partner/orders').settle(params.id, { mode: b.mode || 'settled', actor: user.email || user.id }); return { id: o.id, payment_state: o.payment_state }; });
r('POST', '/api/admin/partners/sandbox/simulate', ADMIN, async ({ req }) => { const b = await readJson(req); return b.reset ? require('../partner/catalog').resetSandbox() : require('../partner/catalog').simulate(b.product, b); });
