// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: orders, supplier purchases, NextSmartShip, returns, item requests and exceptions. */
const db = require('../db');
const catalog = require('../services/catalog');
const orders = require('../services/orders');
const warehouse = require('../services/warehouse');
const admin = require('../services/admin');
const shopSvc = require('../services/shop');
const moneySvc = require('../services/money');
const messages = require('../services/messages');
const { httpError } = require('../auth');
const { r, ADMIN, STAFF, PROC, CARE, FIN, PEOPLE, OPERATOR } = require('../http/router');
const { readJson, sendImage } = require('../http/respond');
const { throttleLight } = require('../http/request');

r('GET', '/api/admin/carriers', ADMIN, async () => require('../services/carriers/catalog').adminOverview());
r('GET', '/api/admin/orders', STAFF, async ({ url }) => admin.listOrders({ status: url.searchParams.get('status') || undefined }));
r('GET', '/api/admin/orders/:id', STAFF, async ({ params }) => orders.decorate(db.orders.get(params.id)) || Promise.reject(httpError(404, 'Not found')));
r('POST', '/api/admin/orders/:id/procure', PROC, async ({ params }) => orders.decorate(await orders.procure(params.id)));
r('POST', '/api/admin/orders/:id/sync', STAFF, async ({ params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found');
  for (const s of o.sub_orders) { try { await orders.syncSub(o.id, s.outer_purchase_id); } catch { /* shown */ } }
  return orders.decorate(db.orders.get(o.id));
});
r('POST', '/api/admin/orders/:id/pay-taobao', PROC, async ({ params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found');
  const out = [];
  for (const s of o.sub_orders.filter((x) => /WAIT_BUYER_P/.test(x.status))) out.push(await orders.paySub(o.id, s.outer_purchase_id));
  return out;
});
r('POST', '/api/admin/orders/:id/manual-bought', PROC, async ({ req, params, user }) => orders.decorate(orders.markManualBought(params.id, await readJson(req), user.id)));
r('POST', '/api/admin/orders/:id/aliexpress', PROC, async ({ req, params, user }) => orders.decorate(await orders.updateDirect(params.id, await readJson(req), user.id)));
// ChinaDivision (additional China warehouse)
const cd = () => require('../services/chinadivision');
r('GET', '/api/admin/chinadivision', ADMIN, async () => cd().overview());
r('GET', '/api/admin/chinadivision/candidates', ADMIN, async ({ url }) => ({ products: cd().candidates(url.searchParams.get('q')) }));
r('GET', '/api/admin/chinadivision/categories', ADMIN, async () => cd().categories());
r('POST', '/api/admin/chinadivision/check', ADMIN, async () => cd().test());
r('POST', '/api/admin/chinadivision/products', ADMIN, async ({ req }) => cd().add(String((await readJson(req)).listing_id || '')));
r('PATCH', '/api/admin/chinadivision/products/:id', ADMIN, async ({ req, params }) => {
  const b = await readJson(req);
  if (b.action === 'details') return cd().setDetails(params.id, b.option, b.details || {});
  if (b.action === 'register') return cd().register(params.id);
  if (b.action === 'live' || b.action === 'stop') return cd().setLive(params.id, b.action === 'live');
  throw httpError(400, 'Unknown action');
});
r('DELETE', '/api/admin/chinadivision/products/:id', ADMIN, async ({ params }) => cd().remove(params.id));
r('GET', '/api/admin/chinadivision/products/:id/labels', ADMIN, async ({ params, url, res }) => {
  const html = cd().labels(params.id, url.searchParams.get('option'), url.searchParams.get('qty'));
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" });
  res.end(html);
});
r('POST', '/api/admin/chinadivision/orders/:id', ADMIN, async ({ req, params, user }) => {
  const b = await readJson(req);
  if (b.action === 'send') return cd().send(params.id, user.id);
  if (b.action === 'sync') return cd().sync(params.id);
  if (b.action === 'shipped') return cd().confirmShipped(params.id, user.id);
  if (b.action === 'absent') return cd().absent(params.id);
  if (b.action === 'release') return cd().release(params.id);
  throw httpError(400, 'Unknown action');
});
// NextSmartShip (China warehouse + international shipping)
const sfc = () => require('../services/sfcFulfil');
r('GET', '/api/admin/sfc/warehouse', ADMIN, async () => sfc().overview());
r('GET', '/api/admin/sfc/candidates', ADMIN, async ({ url }) => ({ products: sfc().candidates(url.searchParams.get('q')) }));
r('POST', '/api/admin/sfc/products', ADMIN, async ({ req }) => sfc().add(String((await readJson(req)).listing_id || '')));
r('PATCH', '/api/admin/sfc/products/:id', ADMIN, async ({ req, params }) => {
  const b = await readJson(req);
  if (b.action === 'register') return sfc().register(params.id);
  if (b.action === 'live' || b.action === 'stop') return sfc().setLive(params.id, b.action === 'live');
  throw httpError(400, 'Unknown action');
});
r('DELETE', '/api/admin/sfc/products/:id', ADMIN, async ({ params }) => sfc().remove(params.id));
r('GET', '/api/admin/sfc/products/:id/labels', ADMIN, async ({ params, url, res }) => {
  const html = sfc().labels(params.id, url.searchParams.get('option'), url.searchParams.get('qty'));
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" });
  res.end(html);
});
r('GET', '/api/admin/sfc/services', ADMIN, async () => ({ services: await sfc().serviceList() }));
r('POST', '/api/admin/sfc/inbound', ADMIN, async ({ req, user }) => sfc().announce(await readJson(req), user.id));
r('POST', '/api/admin/sfc/work', ADMIN, async ({ req, user }) => sfc().requestWork(await readJson(req), user.id));
r('POST', '/api/admin/sfc/jobs/:id', ADMIN, async ({ req, params }) => {
  const b = await readJson(req);
  if (b.action === 'sync') return sfc().syncJob(params.id);
  if (b.action === 'found') { if (!String(b.code || '').trim()) throw httpError(400, 'Enter the SFC number'); return sfc().resolveJob(params.id, String(b.code).trim()); }
  if (b.action === 'absent') return sfc().resolveJob(params.id, null);
  throw httpError(400, 'Unknown action');
});
r('POST', '/api/admin/sfc/orders/:id', ADMIN, async ({ req, params, user }) => {
  const b = await readJson(req);
  if (b.action === 'send') return sfc().send(params.id, user.id);
  if (b.action === 'sync') return sfc().sync(params.id);
  if (b.action === 'release') return sfc().release(params.id);
  if (b.action === 'found') { if (!String(b.code || '').trim()) throw httpError(400, 'Enter the SFC order number'); return sfc().resolve(params.id, String(b.code).trim()); }
  if (b.action === 'absent') return sfc().resolve(params.id, null);
  throw httpError(400, 'Unknown action');
});
r('GET', '/api/admin/nss', STAFF, async () => require('../services/nss').status());
r('GET', '/api/admin/nss/receivings', STAFF, async () => ({ list: require('../services/nss').receivings(), address: require('../services/nss').warehouseAddress() }));
r('POST', '/api/admin/nss/receivings/:id', STAFF, async ({ req, params }) => require('../services/nss').receivingDone(params.id, (await readJson(req)).done !== false));
r('PUT', '/api/admin/nss/settings', ADMIN, async ({ req }) => require('../services/nss').savePrefs(await readJson(req)));
r('POST', '/api/admin/orders/:id/nss', PROC, async ({ req, params, user }) => {
  const n = require('../services/nss'); const b = await readJson(req);
  if (b.action === 'create') await n.createOrder(params.id, { force: Boolean(b.force) });
  else if (b.action === 'options') return n.options(params.id);
  else if (b.action === 'ship') await n.ship(params.id, b, user.id);
  else if (b.action === 'sync') await n.sync(params.id);
  else if (b.action === 'short_address') await n.setShortAddress(params.id, b.value);
  else throw httpError(400, 'Unknown action');
  return orders.decorate(db.orders.get(params.id));
});
r('POST', '/api/admin/orders/:id/qc-resolved', CARE, async ({ req, params }) => {
  const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found');
  if (o.qc_requested) throw httpError(409, 'Wait for the buyer to approve inspection photos');
  const b = await readJson(req);
  return orders.decorate(db.orders.update(o.id, (x) => ({ ...x, qc_review: 'resolved', qc_resolution: String(b.note || '').slice(0, 500), timeline: [...x.timeline, { at: Date.now(), event: 'qc_resolved' }] })));
});
r('GET', '/api/admin/orders/:id/qc/:n', STAFF, async ({ params, res }) => sendImage(res, warehouse.qcPhoto(db.orders.get(params.id) || {}, params.n)));
r('GET', '/api/admin/orders/:id/messages', CARE, async ({ params }) => { const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found'); return messages.threadsFor(o, { role: 'staff' }); });
r('POST', '/api/admin/orders/:id/messages', CARE, async ({ req, user, params }) => { const o = db.orders.get(params.id); if (!o) throw httpError(404, 'Not found'); const b = await readJson(req); return messages.post(o, { role: 'staff', user }, { thread: 'kinan', text: b.text }); });
r('POST', '/api/admin/sfc/check', ADMIN, async ({ req }) => {
  throttleLight(req);
  return require('../services/carriers/sfcCheck').check(catalog.__publicListings().listings);
});
r('POST', '/api/admin/orders/:id/cancel', FIN, async ({ params, user }) => orders.decorate(await orders.cancelOrder(params.id, user.id)));
r('POST', '/api/admin/orders/:id/settle-shipping', FIN, async ({ req, params, user }) => warehouse.settleByHand(params.id, await readJson(req), user));
r('GET', '/api/admin/returns', PEOPLE, async () => moneySvc.adminReturns());
r('POST', '/api/admin/returns/:id', PEOPLE, async ({ req, params, user }) => {
  const b = await readJson(req);
  if (b.action === 'refund' && !FIN.includes(user.role)) throw httpError(403, 'Only admin or finance can issue refunds');
  return moneySvc.decideReturn(params.id, b, user);
});
r('GET', '/api/admin/requests', CARE, async () => shopSvc.adminRequests());
r('PATCH', '/api/admin/requests/:id', CARE, async ({ req, params }) => shopSvc.answerRequest(params.id, await readJson(req)));
// One queue of cross-app exceptions; derived from live records, staff can assign and note
r('GET', '/api/admin/exceptions', STAFF, async ({ url, user }) => {
  const exceptions = require('../services/exceptions');
  if (url.searchParams.get('summary') === '1') return exceptions.summary();
  const filters = Object.fromEntries(url.searchParams);
  return exceptions.list(filters, user);
});
r('POST', '/api/admin/exceptions/assign', STAFF, async ({ req, user }) => { const b = await readJson(req); return require('../services/exceptions').assign(b.key, { assignee_id: b.assignee_id, note: b.note }, user); });
r('GET', '/api/admin/team-orders', OPERATOR, async () =>
  db.orders.all().sort((a, b) => b.created_at - a.created_at).slice(0, 100)
    .map(({ id, status, created_at }) => ({ id, status, created_at })));
