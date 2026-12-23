// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Route table and matching. A route is data, and the OpenAPI document is generated from the same data:
 *   { method, path: '/orders/:order_id', module, scope, signed, idem, summary, description, params, query, body, ok: [status, schema], run(x) } */
'use strict';
const ID = '[A-Za-z0-9_-]{1,80}';
const TRACKING = '[A-Za-z0-9-]{4,60}';
const routes = [];
function compile(r) {
  const names = [];
  const re = new RegExp(`^${r.path.replace(/:(\w+)/g, (_, n) => { names.push(n); return `(${n === 'tracking_number' ? TRACKING : ID})`; })}$`);
  return { ...r, re, names };
}
for (const f of ['products', 'warehouse', 'orders', 'shipping', 'reels', 'wallet', 'webhooks', 'sandbox']) for (const r of require(`./routes/${f}`)) routes.push(compile({ module: f, ...r }));

/** The route for a request; { other: true } when the path exists with another method; null when it is not ours. */
function match(method, sub) {
  let other = false;
  for (const r of routes) {
    const m = sub.match(r.re); if (!m) continue;
    if (r.method !== method) { other = true; continue; }
    return { route: r, params: Object.fromEntries(r.names.map((n, i) => [n, m[i + 1]])) };
  }
  return other ? { other: true } : null;
}
module.exports = { routes, match };
