// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Starts Swagger UI and signs "Try it out" requests in the browser. The secret typed into "Authorize" stays in this page. */
'use strict';
(() => {
  const te = new TextEncoder(); const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  let ui = null; // the first request (the OpenAPI file) runs before the call below returns
  ui = window.SwaggerUIBundle({ url: '/api/v1/openapi.json', dom_id: '#docs', deepLinking: true, validatorUrl: null, tryItOutEnabled: false, persistAuthorization: false, defaultModelsExpandDepth: 0,
    requestInterceptor: async (req) => {
      const auth = ui && ui.authSelectors.authorized().toJS(); const value = (k) => auth && auth[k] && auth[k].value; const secret = value('ApiSecret'); const key = value('ApiKey');
      if (!key || !secret || !/\/api\/v1\//.test(req.url) || /openapi\.json/.test(req.url)) return req;
      const u = new URL(req.url, location.href); req.url = `${location.origin}${u.pathname}${u.search}`; // always this server, never another host
      const t = String(Math.floor(Date.now() / 1000)); const nonce = hex(crypto.getRandomValues(new Uint8Array(16))); const body = typeof req.body === 'string' ? req.body : '';
      const hash = hex(await crypto.subtle.digest('SHA-256', te.encode(body)));
      const k = await crypto.subtle.importKey('raw', te.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const sig = hex(await crypto.subtle.sign('HMAC', k, te.encode(`${t}.${nonce}.${req.method.toUpperCase()}.${u.pathname}${u.search}.${hash}`)));
      Object.assign(req.headers, { 'X-KINAN-API-KEY': key, 'X-KINAN-Timestamp': t, 'X-KINAN-Nonce': nonce, 'X-KINAN-Signature': sig }); delete req.headers['X-KINAN-API-SECRET'];
      return req;
    } });
  window.ui = ui;
})();
