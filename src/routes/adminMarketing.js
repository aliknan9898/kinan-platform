// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: coupons, campaigns, deals, reviews, keywords, trends and notices. */
const db = require('../db');
const growth = require('../services/growth');
const { httpError } = require('../auth');
const weeklyCatalogue = require('../services/weeklyCatalogue');
const { readJson, cached } = require('../http/respond');
const { throttleLight } = require('../http/request');
const { r, ADMIN, requireOwner, CARE } = require('../http/router');

r('POST', '/api/admin/catalogue/test-email', ADMIN, async ({ user, req }) => {
  requireOwner(user);
  throttleLight(req);
  const body = await readJson(req);
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  const prefs = weeklyCatalogue.readerPreferences({ lang });
  const edition = weeklyCatalogue.personalize(weeklyCatalogue.current(), prefs);
  const file = await weeklyCatalogue.download(edition, prefs, { sample: true });
  const result = await weeklyCatalogue.deliver({ ...user, lang }, file, edition, true);
  return { status: result?.status || 'not_sent', edition: edition.week };
});
r('POST', '/api/admin/test-cart-mail', ADMIN, async ({ user }) => { const m = await require('../services/growth').testCartMail(user.email); return { status: m?.status, to: user.email }; });
r('GET', '/api/admin/advertising', ADMIN, async ({ url }) => {
  const advertising = require('../services/advertising');
  const platform = url.searchParams.get('platform');
  if (!platform) return advertising.connections();
  const from = url.searchParams.get('from'), to = url.searchParams.get('to');
  if (!['meta', 'tiktok', 'google'].includes(platform) || !advertising.validRange(from, to)) {
    throw httpError(400, 'Choose an ad platform and a valid date range of up to 90 days');
  }
  return cached(`advertising|${platform}|${from}|${to}`, 60e3, () => advertising.report(platform, from, to));
});
r('GET', '/api/admin/instagram/status', ADMIN, async () => require('../services/instagram').checkConnection());
// Post a product to Kinan's Facebook Pages and Instagram accounts (owner only: it is public at once)
r('GET', '/api/admin/social', ADMIN, async () => require('../services/social').status());
r('GET', '/api/admin/social/draft/:id', ADMIN, async ({ params, url }) => require('../services/social').draft(params.id, url.searchParams.get('lang') || 'en'));
r('POST', '/api/admin/social/posts', ADMIN, async ({ req, user }) => { requireOwner(user); throttleLight(req); return require('../services/social').publish(await readJson(req), user.id); });
r('POST', '/api/admin/social/posts/:id/release', ADMIN, async ({ params, user }) => { requireOwner(user); return require('../services/social').release(params.id); });
r('GET', '/api/admin/trends', ADMIN, async () => require('../services/trends').status());
r('POST', '/api/admin/trends/run', ADMIN, async () => { require('../services/trends').tick({ force: true }).catch((e) => console.warn('[trends]', e.message)); return { started: true }; });
r('GET', '/api/admin/keywords', ADMIN, async () => require('../services/keywords').status());
r('GET', '/api/admin/keywords/connect', ADMIN, async () => ({ url: require('../services/keywords').authUrl() }));
r('POST', '/api/admin/keywords/disconnect', ADMIN, async () => { require('../services/keywords').disconnect(); return require('../services/keywords').status(); });
r('POST', '/api/admin/keywords/run', ADMIN, async () => { const k = require('../services/keywords'); k.unblock(); require('../cj/client').background(() => k.tick({ max: 100 })).catch(() => {}); return { started: true }; });
r('POST', '/api/admin/keywords/ideas', ADMIN, async ({ req }) => { const b = await readJson(req); return { ideas: (await require('../services/keywords').ideas(String(b.seeds || '').split(/[,\n]+/))).sort((a, c) => c.volume - a.volume).slice(0, 100) }; });
r('POST', '/api/admin/keywords/product/:id', ADMIN, async ({ params }) => require('../services/keywords').improve(params.id));
r('GET', '/api/admin/welcome-code', ADMIN, async () => growth.welcomeSettings());
r('PUT', '/api/admin/welcome-code', ADMIN, async ({ req }) => growth.setWelcome(await readJson(req)));
r('GET', '/api/admin/coupons', ADMIN, async () => db.coupons.all((c) => !c.welcome).sort((a, b) => b.created_at - a.created_at).map(({ used_by, ...c }) => c));
r('POST', '/api/admin/coupons', ADMIN, async ({ req }) => growth.saveCoupon(await readJson(req)));
r('PATCH', '/api/admin/coupons/:id', ADMIN, async ({ req, params }) => { const c = db.coupons.get(params.id); if (!c) throw httpError(404, 'Not found'); const b = await readJson(req); return Object.keys(b).length === 1 && 'active' in b ? db.coupons.update(c.id, { active: Boolean(b.active) }) : growth.saveCoupon({ ...c, ...b }, c.id); });
// Reviews: nothing is public until Kinan approves it (text and photos); pending first
r('GET', '/api/admin/reviews', CARE, async ({ url }) => {
  const want = url.searchParams.get('status');
  const rank = { pending: 0 };
  return db.reviews.all((x) => !want || (x.status || 'published') === want).sort((a, b) => (rank[a.status] ?? 1) - (rank[b.status] ?? 1) || b.created_at - a.created_at).slice(0, 300).map(growth.adminReview);
});
r('GET', '/api/admin/reviews/:id/photo/:n', CARE, async ({ params, res }) => {
  const img = growth.adminPhoto(params.id, params.n); if (!img) throw httpError(404, 'Photo not found');
  res.writeHead(200, { 'Content-Type': img.type, 'Content-Length': img.body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(img.body);
});
r('PATCH', '/api/admin/reviews/:id', CARE, async ({ req, params, user }) => growth.adminReview(growth.moderate(params.id, await readJson(req), user.id)));
// Admin → Deals & sales: today's deals, their settings, and sale campaigns
r('GET', '/api/admin/deals', ADMIN, async () => require('../services/deals').adminView());
r('PUT', '/api/admin/deals/settings', ADMIN, async ({ req }) => { const D = require('../services/deals'); D.setPrefs(await readJson(req)); return D.adminView(); });
r('POST', '/api/admin/deals/refresh', ADMIN, async () => { const D = require('../services/deals'); await D.tick({ force: true }); return D.adminView(); });
r('POST', '/api/admin/deals/items', ADMIN, async ({ req }) => { const D = require('../services/deals'); const b = await readJson(req); const out = D.addItem(b?.id, b?.pct); return { ...out, view: D.adminView() }; });
r('DELETE', '/api/admin/deals/items/:id', ADMIN, async ({ params }) => { const D = require('../services/deals'); D.removeItem(params.id); return D.adminView(); });
r('POST', '/api/admin/campaigns', ADMIN, async ({ req }) => { require('../services/campaigns').create(await readJson(req)); return require('../services/deals').adminView(); });
r('DELETE', '/api/admin/campaigns/:id', ADMIN, async ({ params }) => { require('../services/campaigns').remove(params.id); return require('../services/deals').adminView(); });
// Admin → Send notification: a message to the people of one app or several, now or at a chosen time
r('GET', '/api/admin/broadcasts', ADMIN, async () => require('../services/notificationCenter').adminList());
r('POST', '/api/admin/broadcasts', ADMIN, async ({ req, user }) => { throttleLight(req); return require('../services/notificationCenter').create(await readJson(req), user); });
r('DELETE', '/api/admin/broadcasts/:id', ADMIN, async ({ params }) => require('../services/notificationCenter').remove(params.id));
// One-off notices to all sellers (owner only; each seller gets each notice once)
r('GET', '/api/admin/notices/:id', ADMIN, async ({ user, params }) => { if (!user.owner) throw httpError(403, 'Owner only'); return require('../services/notices').preview(params.id) || Promise.reject(httpError(404, 'Unknown notice')); });
r('POST', '/api/admin/notices/:id/send', ADMIN, async ({ user, params }) => { if (!user.owner) throw httpError(403, 'Owner only'); return require('../services/notices').send(params.id) || Promise.reject(httpError(404, 'Unknown notice')); });
