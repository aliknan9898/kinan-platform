// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** KINAN global core (/api/global/v1) and KINAN eSIM. The provider's webhook is in src/server.js with the others. Every path answers 404 until the owner sets KINAN_GLOBAL_ENABLED=1. */
const { httpError } = require('../auth');
const { readJson } = require('../http/respond');
const { throttleLight } = require('../http/request');
const { r, ADMIN, FIN, requireOwner } = require('../http/router');
const pg = require('../global/pg');

const ESIM = { app: 'esim', productType: 'esim_data', provider: 'roamify' };
const on = () => { if (!pg.enabled()) throw httpError(404, 'Not found'); };
const M = {
  get offers() { return require('../global/catalog/offers'); }, get decisions() { return require('../global/availability/decisions'); },
  get tracking() { return require('../global/affiliate/tracking'); }, get admin() { return require('../global/admin'); }
};
/** Country as the edge saw it. It is used only to add a refusal, so a forged header can never open anything. */
const networkCountry = (req) => req.headers['cf-ipcountry'];

r('GET', '/api/global/v1/apps', null, async () => { on(); return { apps: require('../global/apps/registry').APPS.map(({ id, name, status, path }) => ({ id, name, status, path })) }; });

r('GET', '/api/global/v1/esim/destinations', null, async ({ req }) => {
  on(); throttleLight(req);
  await M.offers.refreshIfStale(ESIM.provider);
  return { countries: await M.offers.destinations(ESIM.provider, ESIM.productType), home: [...require('../global/countries').CODES] };
});
// ?from= the customer's country, ?to= where the eSIM will be used
r('GET', '/api/global/v1/esim/offers', null, async ({ req, url }) => {
  on(); throttleLight(req);
  const d = await M.decisions.evaluate({ ...ESIM, customerCountry: url.searchParams.get('from'), useCountry: url.searchParams.get('to'), networkCountry: networkCountry(req) });
  return { availability: { status: d.status, reason: d.reason }, seller: 'Roamify', offers: d.offer ? await M.offers.list(ESIM.provider, ESIM.productType, d.use_country) : [] };
});
// The buy button: decide again, count the click, then send the traveller to the provider's own link
r('GET', '/api/global/v1/esim/go/:id', null, async ({ req, res, url, params }) => {
  on(); throttleLight(req);
  const go = (to) => { res.writeHead(302, { Location: to, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow' }); res.end(); };
  const offer = await M.offers.find(params.id);
  if (!offer) return go('/esim?notice=changed');
  const d = await M.decisions.evaluate({ ...ESIM, customerCountry: url.searchParams.get('from'), useCountry: offer.country, networkCountry: networkCountry(req) });
  if (!d.offer) return go('/esim?notice=unavailable');
  if (!req.isHead) await M.tracking.click({ app: ESIM.app, offer, decision: d });
  return go(offer.link);
});

// Administration: staff with the admin role can look; only the owner can change anything
r('GET', '/api/admin/global/overview', ADMIN, async () => { on(); return M.admin.overview(); });
r('GET', '/api/admin/global/decisions', ADMIN, async ({ url }) => { on(); return { decisions: await M.admin.decisions(url.searchParams.get('status')) }; });
r('GET', '/api/admin/global/commission', FIN, async ({ url }) => { on(); return M.tracking.report({ days: url.searchParams.get('days') }); });
r('POST', '/api/admin/global/providers/:id', ADMIN, async ({ req, user, params }) => { on(); requireOwner(user); return M.admin.setProvider(params.id, await readJson(req), user); });
r('POST', '/api/admin/global/providers/:id/refresh', ADMIN, async ({ req, user, params }) => { on(); requireOwner(user); return M.offers.refresh(params.id, { force: (await readJson(req)).force === true }); });
r('POST', '/api/admin/global/rules', ADMIN, async ({ req, user }) => { on(); requireOwner(user); return M.admin.setRule(await readJson(req), user); });
