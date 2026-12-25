// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** KINAN Reels: feed, events, preferences and administration. */
const db = require('../db');
const auth = require('../auth');
const { cached, readJson } = require('../http/respond');
const { r, BUYER, ADMIN } = require('../http/router');
const { throttleLight, countryOf } = require('../http/request');

// ---------- KINAN Reels (services/storefront/reels.js): the feed is made from live, in-stock products; one account with the shop ----------
const reelsSvc = () => require('../services/storefront/reels');
const optionalUser = (req) => { let u = null; try { u = auth.authenticate(req); } catch { u = null; } return u && u.role === 'buyer' ? u : null; };
const guestSignals = (raw) => { if (!raw) return null; try { return JSON.parse(String(raw).slice(0, 6000)); } catch { return null; } };
r('GET', '/api/reels/config', null, async () => cached(`reels-config|${db.version('listings')}|${db.version('sellers')}|${db.version('settings')}`, 30e3, () => reelsSvc().config()));
r('GET', '/api/reels/feed', null, async ({ req, url }) => {
  throttleLight(req);
  const q = url.searchParams;
  const seen = String(q.get('seen') || '').split(',').filter((x) => /^[\w-]{3,40}$/.test(x)).slice(-400);
  return reelsSvc().feed({ user: optionalUser(req), guest: guestSignals(q.get('sig')), country: countryOf(req, url), seen,
    category: q.get('cat') || null, deals: q.get('deals') === '1', query: String(q.get('q') || '').slice(0, 80), start: /^[\w-]{3,40}$/.test(q.get('start') || '') ? q.get('start') : null,
    seed: q.get('seed') || Date.now(), limit: Number(q.get('limit')) || 8 });
});
r('POST', '/api/reels/events', null, async ({ req }) => { throttleLight(req); return reelsSvc().record(optionalUser(req), (await readJson(req)).events); });
r('GET', '/api/reels/prefs', BUYER, async ({ user }) => reelsSvc().prefsView(user));
r('PUT', '/api/reels/prefs', BUYER, async ({ req, user }) => reelsSvc().setPrefs(user, await readJson(req)));
r('POST', '/api/reels/prefs/reset', BUYER, async ({ user }) => reelsSvc().resetPrefs(user));
r('POST', '/api/reels/sync', BUYER, async ({ req, user }) => reelsSvc().syncGuest(user, (await readJson(req)).signals));
r('GET', '/api/admin/reels', ADMIN, async () => reelsSvc().adminView());
r('PUT', '/api/admin/reels', ADMIN, async ({ req }) => reelsSvc().setEnabled((await readJson(req)).enabled));
r('POST', '/api/admin/reels/:id/hide', ADMIN, async ({ params }) => reelsSvc().hide(params.id));
r('POST', '/api/admin/reels/:id/show', ADMIN, async ({ params }) => reelsSvc().show(params.id));
