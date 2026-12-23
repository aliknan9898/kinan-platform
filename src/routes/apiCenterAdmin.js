// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Admin → API Control Center (/api/admin/api-center/*). Admins only; every change also lands in the staff audit trail
 * that the server keeps for admin routes. Answers never contain key hashes, encrypted secrets or supplier costs. */
'use strict';
const pg = require('../publicApi/pg');
const { httpError } = require('../auth');
const S = (name) => require(`../publicApi/services/${name}`);

module.exports = function register(r, { readJson, ADMIN }) {
  /** Public API errors carry their field list; the admin panel shows one readable line. */
  const on = (method, path, run) => r(method, `/api/admin/api-center${path}`, ADMIN, async (x) => {
    if (!pg.enabled()) { if (path === '') return { enabled: false, reason: 'off' }; throw httpError(503, 'The public API is switched off (PUBLIC_API_ENABLED)'); }
    try {
      const body = method === 'GET' ? {} : await readJson(x.req);
      return await run({ ...x, body, q: Object.fromEntries(x.url.searchParams) });
    } catch (e) {
      if (e.code === 'NO_DATABASE') { if (path === '') return { enabled: false, reason: 'database' }; throw httpError(503, e.message); }
      if (e.title && e.status) throw httpError(e.status, [e.title, e.detail, ...(e.extra?.errors || []).map((f) => `${f.field}: ${f.detail || f.code}`)].filter(Boolean).join(' · '));
      throw e;
    }
  });
  on('GET', '', async () => {
    await require('../publicApi/seed').base();
    return { enabled: true, ...(await S('keys').overview()), configs: await S('configs').all(), countries: [...S('configs').ISO], docs_url: '/api/docs', openapi_url: '/api/v1/openapi.json' };
  });
  // 1. Partners and keys
  on('POST', '/partners', ({ body, user }) => S('keys').createPartner(body, user));
  on('PATCH', '/partners/:id', ({ body, params }) => S('keys').updatePartner(params.id, body));
  on('DELETE', '/partners/:id', ({ params }) => S('keys').deletePartner(params.id));
  on('POST', '/partners/:id/keys', ({ body, params, user }) => S('keys').createKey(params.id, body, user));
  on('POST', '/partners/:id/wallet', ({ body, params, user }) => S('wallet').adminEntry(params.id, body, user.id));
  on('GET', '/partners/:id/wallet', async ({ params, q }) => { const c = await S('keys').contextFor(params.id, q.environment === 'production' ? 'live' : 'sandbox'); return { ...(await S('wallet').balance(c)), ...(await S('wallet').transactions(c, { limit: 20 })) }; });
  on('PATCH', '/keys/:id', ({ body, params }) => S('keys').updateKey(params.id, body));
  on('DELETE', '/keys/:id', ({ params }) => S('keys').deleteKey(params.id));
  on('POST', '/keys/:id/rotate', ({ params }) => S('keys').rotateSecret(params.id));
  // 2. Analytics and logs
  on('GET', '/stats', ({ q }) => S('logs').stats(q));
  on('GET', '/logs', ({ q }) => S('logs').list(q));
  // 3. Configuration, warehouses, shipping providers, webhooks
  on('PUT', '/configs/:key', ({ body, params, user }) => S('configs').set(params.key, body, user.id));
  on('GET', '/warehouse', ({ q }) => S('warehouse').adminView(q.environment === 'production' ? 'live' : 'sandbox'));
  on('POST', '/warehouses', ({ body }) => S('warehouse').saveLocation(null, body));
  on('PATCH', '/warehouses/:id', ({ body, params }) => S('warehouse').saveLocation(params.id, body));
  on('POST', '/parcels/:id/arrive', ({ body, params }) => S('warehouse').arrive(params.id, body));
  on('POST', '/service-requests/:id/finish', ({ body, params }) => S('warehouse').finishRequest(params.id, body));
  on('POST', '/consolidations/:id/finish', ({ body, params }) => S('warehouse').finishConsolidation(params.id, body));
  on('GET', '/shipping', () => S('shipping').adminView());
  on('POST', '/shipping-providers', ({ body }) => S('shipping').saveProvider(null, body));
  on('PATCH', '/shipping-providers/:id', ({ body, params }) => S('shipping').saveProvider(params.id, body));
  on('GET', '/webhooks', () => S('webhooks').adminView());
  on('POST', '/webhooks/replay', ({ body }) => S('webhooks').replayFailed(body));
  on('POST', '/webhooks/:id/test', ({ body, params }) => S('webhooks').test(params.id, body.type));
  // 4. Developers
  on('GET', '/endpoints', () => { const d = require('../publicApi/openapi').build(); return { endpoints: require('../publicApi/router').routes.map((x) => ({ method: x.method, path: `/api/v1${x.path}`, module: x.module, summary: x.summary, scope: x.scope, signed: !!x.signed, idem: !!x.idem, example: x.body ? example(x.body) : null })), version: d.info.version }; });
  on('POST', '/try', ({ body, req }) => S('console').run(body, req.socket.localPort));
};
/** A sample body from a schema: required fields and those with an example. */
function example(s) {
  if (s.example !== undefined) return s.example; if (s.enum) return s.enum[0];
  if (s.type === 'array') return [example(s.items)];
  if (s.type === 'object') return Object.fromEntries(Object.entries(s.properties || {}).filter(([k, v]) => (s.required || []).includes(k) || (v.example !== undefined && !['line2', 'carrier'].includes(k))).map(([k, v]) => [k, example(v)]));
  return s.type === 'integer' || s.type === 'number' ? s.minimum || 1 : s.type === 'boolean' ? true : 'text';
}
