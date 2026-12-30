// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Shipping hub (Admin), departures for the warehouse, collection plans and weekly offers for customers. */
const auth = require('../auth');
const { httpError } = auth;
const db = require('../db');
const { r, ADMIN, WH, BUYER } = require('../http/router');
const { readJson } = require('../http/respond');
const { throttleLight, clientIp, throttle, recordFailure } = require('../http/request');
const { shipFor } = require('./ship');

const hub = () => require('../services/logisticsHub');
const companies = () => require('../ship/companies');
const collect = () => require('../services/collect');
const offers = () => require('../services/weeklyOffers');
const A = '/api/admin/logistics';
/** Saved before the answer: a restart right after must not lose a price or a departure. */
const saved = async () => { await db.flush(); return hub().view(); };

r('GET', A, ADMIN, async () => hub().view());
r('POST', `${A}/compare`, ADMIN, async ({ req }) => hub().compare(await readJson(req)));
r('POST', `${A}/companies`, ADMIN, async ({ req, user }) => { companies().saveCompany(null, await readJson(req), user); return saved(); });
r('PATCH', `${A}/companies/:id`, ADMIN, async ({ req, params, user }) => { companies().saveCompany(params.id, await readJson(req), user); return saved(); });
r('DELETE', `${A}/companies/:id`, ADMIN, async ({ params }) => { companies().removeCompany(params.id); return saved(); });
r('POST', `${A}/lines`, ADMIN, async ({ req, user }) => { await companies().saveLine(null, await readJson(req), user); return saved(); });
r('PATCH', `${A}/lines/:id`, ADMIN, async ({ req, params, user }) => { await companies().saveLine(params.id, await readJson(req), user); return saved(); });
r('DELETE', `${A}/lines/:id`, ADMIN, async ({ params }) => { companies().removeLine(params.id); return saved(); });
r('PUT', `${A}/closures`, ADMIN, async ({ req }) => { companies().saveClosures((await readJson(req)).closures); return saved(); });
r('PATCH', `${A}/parcels/:id`, ADMIN, async ({ req, params, user }) => hub().relocate(params.id, await readJson(req), user));
r('PUT', `${A}/capacity`, ADMIN, async ({ req }) => hub().setCapacity(await readJson(req)));
r('PUT', `${A}/collect`, ADMIN, async ({ req }) => { collect().saveSettings(await readJson(req)); return saved(); });
r('PUT', `${A}/steps`, ADMIN, async ({ req }) => { const b = await readJson(req); require('../services/journey').set(b.step, b.way, b.on); return saved(); });
r('PUT', `${A}/offers`, ADMIN, async ({ req }) => { offers().saveSettings(await readJson(req)); return saved(); });
r('POST', `${A}/offers/test`, ADMIN, async ({ user }) => offers().test(db.users.get(user.id)));

// The warehouse app and page: when each line leaves and until when it takes parcels. No prices
r('GET', '/api/warehouse/schedule', WH, async () => ({ departures: companies().schedule({ days: 14 }) }));

// The signed-in customer's collection plans. Same gate as Kinan Ship
const customer = (req) => {
  if (!shipFor(req)) throw httpError(404, 'Not found');
  let u = null; try { u = auth.authenticate(req); } catch { u = null; }
  if (!u) throw httpError(401, 'Sign in to collect your parcels'); return u;
};
r('GET', '/api/ship/collect', null, async ({ req }) => collect().forCustomer(customer(req)));
r('POST', '/api/ship/collect', null, async ({ req }) => { const u = customer(req); throttleLight(req); return collect().start(await readJson(req), u); });
r('POST', '/api/ship/collect/:id/confirm', null, async ({ req, params }) => { const u = customer(req); return collect().confirm(params.id, u, (await readJson(req)).price_minor); });
r('POST', '/api/ship/collect/:id/stop', null, async ({ req, params }) => collect().stop(params.id, customer(req)));

// Weekly offers: the customer's choice, and the link in the email. Opening the link changes nothing (mail scanners open links); the button does
r('GET', '/api/buyer/weekly-offers', BUYER, async ({ user }) => offers().preference(user));
r('PUT', '/api/buyer/weekly-offers', BUYER, async ({ req, user }) => { const out = offers().setPreference(user, await readJson(req)); await db.flush(); return out; });
const link = (req, url) => { const ip = clientIp(req); throttle(ip); try { return offers().byLink(url.searchParams.get('u'), url.searchParams.get('t')); } catch (e) { recordFailure(ip); throw e; } };
const page = (res, ar, title, body) => {
  const html = `<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${title}</title><link rel="stylesheet" href="/assets/fonts.css"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f7f4;color:#172923;font:17px/1.6 "Instrument Sans","IBM Plex Sans Arabic",system-ui,sans-serif}main{max-width:420px;padding:28px 22px;text-align:center}h1{font-size:23px;line-height:1.35;margin:0 0 10px}button,a{display:inline-block;margin-top:14px;padding:13px 24px;border:0;border-radius:12px;background:#016744;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'", 'Content-Length': Buffer.byteLength(html) }); res.end(html);
};
r('GET', '/api/offers/stop', null, async ({ req, url, res }) => {
  const ar = link(req, url).lang === 'ar';
  page(res, ar, ar ? 'إيقاف رسائل العروض الأسبوعية؟' : 'Stop the weekly offers emails?', `<p>${ar ? 'ستستمر رسائل طلباتك وشحناتك كالمعتاد.' : 'Emails about your orders and shipments continue as before.'}</p><form method="post"><button>${ar ? 'إيقاف الرسائل' : 'Stop the emails'}</button></form>`);
});
r('POST', '/api/offers/stop', null, async ({ req, url, res }) => {
  const u = link(req, url); const ar = u.lang === 'ar'; offers().setPreference(u, { email: false }); await db.flush();
  page(res, ar, ar ? 'توقفت رسائل العروض' : 'The offers emails are stopped', `<a href="/shop">${ar ? 'العودة إلى المتجر' : 'Back to the shop'}</a>`);
});
