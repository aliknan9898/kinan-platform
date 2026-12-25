// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** KINAN Libya: the separate Libyan store and its administration. */
const { config } = require('../config');
const db = require('../db');
const auth = require('../auth');
const google = require('../googleAuth');
const { httpError } = auth;
const libya = require('../services/libya/libya');
const lyInbound = require('../services/libya/libyaInbound');
const { r, BUYER, LYR, requireOwner, ADMIN } = require('../http/router');
const { readJson } = require('../http/respond');
const { throttleLight } = require('../http/request');

// ---------------- Libya market (services/libya/libya.js) ----------------
// The customers' shop at /ly. While it is closed only Libya staff see it, as a preview without ordering.
const lyView = (req) => ({ preview: !libya.open() && libya.funcsOf(auth.authenticate(req)).length > 0 });
r('GET', '/api/ly/info', null, async ({ req }) => ({ ...libya.storefront(lyView(req)), google: google.enabled() }));
r('GET', '/api/ly/products', null, async ({ req, url }) => libya.browse(Object.fromEntries(url.searchParams), lyView(req)));
r('GET', '/api/ly/products/:id', null, async ({ req, url, params }) => libya.offerView(params.id, url.searchParams.get('city') || '', lyView(req)));
r('POST', '/api/ly/quote', null, async ({ req }) => { throttleLight(req); return libya.customerQuote(await readJson(req), lyView(req)); });
r('POST', '/api/ly/checkout', BUYER, async ({ req, user }) => {
  throttleLight(req);
  const out = libya.customerCheckout(user, await readJson(req));
  await db.flush();
  if (out.created) {
    const sum = `${out.order.totals.total_lyd} LYD · ${out.order.recipient.city}`; // no name, phone or address
    try { require('../push').telegram(`🇱🇾 New Libya order to confirm: ${sum}\n${config.publicBaseUrl}/admin#section/libya/orders`); } catch { /* optional */ }
    try { require('../services/admin/adminNotifications').notify({ type: 'task', priority: 'warning', title: 'New Libya order to confirm', message: sum, action_url: '/admin#section/libya/orders', key: 'libya:new-order' }); } catch { /* optional */ }
  }
  return out.order;
});
r('GET', '/api/ly/orders', BUYER, async ({ user }) => libya.buyerOrders(user));
r('POST', '/api/ly/orders/:id/cancel', BUYER, async ({ user, params }) => { const o = libya.customerCancel(user, params.id); await db.flush(); return o; });
r('POST', '/api/admin/ly/quote', LYR, async ({ req, user }) => {
  libya.need(user, 'orders');
  return libya.quote(await readJson(req), { preview: true });
});
r('POST', '/api/admin/ly/orders', LYR, async ({ req, user }) => {
  const result = libya.createStaffOrder(user, await readJson(req));
  await db.flush();
  return result;
});
r('GET', '/api/admin/ly/overview', LYR, async ({ user, url }) => libya.overview(user, Object.fromEntries(url.searchParams)));
r('GET', '/api/admin/ly/config', LYR, async ({ user }) => { if (!libya.funcsOf(user).length) throw httpError(403, 'No Libya access'); return { ...libya.config(), categories: libya.CATEGORIES, enabled: libya.open(), operations_available: libya.operationsAvailable(), online_payment: false, functions: libya.funcsOf(user) }; });
r('PATCH', '/api/admin/ly/config', LYR, async ({ req, user }) => {
  const b = await readJson(req);
  if (!libya.funcsOf(user).some((f) => ['coverage', 'finance'].includes(f))) throw httpError(403, 'Your account cannot change Libya settings');
  // opening Libya to customers and payment rules: the owner; COD/payment settings: owner or authorised finance
  if (b.enabled !== undefined) {
    requireOwner(user);
    if (b.enabled === true && !libya.operationsAvailable()) throw httpError(409, 'Libya operations are locked for preparation');
  }
  if (['online_payment', 'cod', 'cod_imported', 'cod_max_lyd'].some((k) => b[k] !== undefined)) libya.need(user, 'finance');
  if (b.online_payment === true) throw httpError(409, 'Online payment is not available for Libya yet');
  if (['reservation_hours', 'route_limits'].some((k) => b[k] !== undefined)) libya.need(user, 'coverage');
  return libya.saveConfig(b);
});
r('GET', '/api/admin/ly/offers', LYR, async ({ user, url }) => { libya.need(user, 'catalog'); return libya.searchOffers(Object.fromEntries(url.searchParams)).slice(0, 500).map((o) => libya.viewForStaff(o, user)); });
r('POST', '/api/admin/ly/offers', LYR, async ({ req, user }) => libya.saveOffer(user, await readJson(req)));
r('GET', '/api/admin/ly/offers/:id', LYR, async ({ user, params }) => { libya.need(user, 'catalog'); const o = db.ly_offers.get(params.id); if (!o) throw httpError(404, 'Offer not found'); return libya.viewForStaff(o, user); });
r('PATCH', '/api/admin/ly/offers/:id', LYR, async ({ req, user, params }) => libya.saveOffer(user, await readJson(req), params.id));
r('POST', '/api/admin/ly/offers/:id/review', LYR, async ({ req, user, params }) => libya.reviewOffer(user, params.id, await readJson(req)));
r('POST', '/api/admin/ly/offers/:id/status', LYR, async ({ req, user, params }) => libya.setStatus(user, params.id, (await readJson(req)).status));
r('POST', '/api/admin/ly/offers-bulk', LYR, async ({ req, user }) => libya.bulk(user, await readJson(req)));
r('GET', '/api/admin/ly/cities', LYR, async ({ user }) => { if (!libya.funcsOf(user).length) throw httpError(403, 'No Libya access'); return db.ly_cities.all(); });
r('POST', '/api/admin/ly/cities', LYR, async ({ req, user }) => libya.saveCity(user, await readJson(req)));
r('PATCH', '/api/admin/ly/cities/:id', LYR, async ({ req, user, params }) => libya.saveCity(user, await readJson(req), params.id));
r('GET', '/api/admin/ly/carriers', LYR, async ({ user }) => { if (!libya.funcsOf(user).length) throw httpError(403, 'No Libya access'); return db.ly_carriers.all(); });
r('POST', '/api/admin/ly/carriers', LYR, async ({ req, user }) => libya.saveCarrier(user, await readJson(req)));
r('PATCH', '/api/admin/ly/carriers/:id', LYR, async ({ req, user, params }) => libya.saveCarrier(user, await readJson(req), params.id));
r('GET', '/api/admin/ly/locations', LYR, async ({ user }) => { if (!libya.funcsOf(user).length) throw httpError(403, 'No Libya access'); return db.ly_locations.all(); });
r('POST', '/api/admin/ly/locations', LYR, async ({ req, user }) => libya.saveLocation(user, await readJson(req)));
r('PATCH', '/api/admin/ly/locations/:id', LYR, async ({ req, user, params }) => libya.saveLocation(user, await readJson(req), params.id));
r('GET', '/api/admin/ly/stock', LYR, async ({ user, url }) => { libya.need(user, 'stock'); const off = url.searchParams.get('offer_id'); return db.ly_stock.all((x) => !off || x.offer_id === off).map((x) => ({ ...x, free: libya.free(x) })); });
r('POST', '/api/admin/ly/stock', LYR, async ({ req, user }) => libya.adjustStock(user, await readJson(req)));
r('GET', '/api/admin/ly/moves', LYR, async ({ user, url }) => { libya.need(user, 'stock'); const sid = url.searchParams.get('stock_id'); return db.ly_moves.all((m) => !sid || m.stock_id === sid).sort((a, b) => b.at - a.at).slice(0, 500); });
r('GET', '/api/admin/ly/orders', LYR, async ({ user, url }) => libya.searchOrders(user, Object.fromEntries(url.searchParams)));
r('GET', '/api/admin/ly/orders/export', LYR, async ({ user, url, res }) => { const csv = libya.exportOrders(user, Object.fromEntries(url.searchParams)); res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kinan-libya-orders.csv"' }); res.end(csv); });
r('GET', '/api/admin/ly/orders/:id', LYR, async ({ user, params }) => { libya.need(user, 'orders'); const o = db.ly_orders.get(params.id); if (!o) throw httpError(404, 'Order not found'); return libya.staffOrder(o, user); });
r('POST', '/api/admin/ly/orders/:id/events', LYR, async ({ req, user, params }) => libya.orderEvent(user, params.id, await readJson(req)));
r('POST', '/api/admin/ly/orders/:id/returns', LYR, async ({ req, user, params }) => libya.openReturn(user, params.id, await readJson(req)));
r('GET', '/api/admin/ly/returns', LYR, async ({ user }) => { libya.need(user, 'orders'); return db.ly_returns.all().sort((a, b) => b.created_at - a.created_at); });
r('POST', '/api/admin/ly/returns/:id/inspect', LYR, async ({ req, user, params }) => libya.inspectReturn(user, params.id, await readJson(req)));
r('POST', '/api/admin/ly/returns/:id/refund', LYR, async ({ req, user, params }) => libya.refund(user, params.id, await readJson(req)));
r('GET', '/api/admin/ly/cash', LYR, async ({ user, url }) => libya.cashSummary(user, { from: Number(url.searchParams.get('from')) || 0, to: Number(url.searchParams.get('to')) || Infinity }));
r('POST', '/api/admin/ly/cash/remit', LYR, async ({ req, user }) => libya.remit(user, await readJson(req)));
r('GET', '/api/admin/ly/cash/export', LYR, async ({ user, res }) => { const s = libya.cashSummary(user); const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kinan-libya-cash.csv"' }); res.end(['order,kind,amount_lyd,carrier_fee_lyd,settlement_ref,at', ...s.entries.map((e) => [e.order_id, e.kind, e.amount_lyd, e.carrier_fee_lyd, e.settlement_ref || '', new Date(e.at).toISOString()].map(esc).join(','))].join('\n')); });
// Owner: what each Libya employee may do
r('GET', '/api/admin/ly/staff', ADMIN, async ({ user }) => {
  requireOwner(user);
  return db.users.peek((u) => u.role === 'ly_staff').map(({ id, name, email, ly_perms }) => ({ id, name, email, ly_perms }));
});
r('PATCH', '/api/admin/ly/staff/:id', ADMIN, async ({ req, user, params }) => {
  requireOwner(user);
  const u = db.users.get(params.id); if (!u || u.role !== 'ly_staff') throw httpError(404, 'Libya employee not found');
  const perms = (Array.isArray((await readJson(req)).ly_perms) ? req._json.ly_perms : []).filter((f) => libya.FUNCS.includes(f));
  db.users.update(u.id, { ly_perms: perms });
  return { id: u.id, ly_perms: perms };
});
r('POST', '/api/admin/ly/inbound', LYR, async ({ req, user }) => lyInbound.register(user, await readJson(req)));
r('GET', '/api/admin/ly/inbound/scan', LYR, async ({ user, url }) => lyInbound.scan(user, url.searchParams.get('code')));
r('POST', '/api/admin/ly/inbound/receive', LYR, async ({ req, user }) => {
  const body = await readJson(req);
  return lyInbound.receive(user, body.code, body.quantities);
});
