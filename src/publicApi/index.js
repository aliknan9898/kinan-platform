// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* KINAN Public & Partner API v1 (/api/v1). Server-to-server, documented at /api/docs.
 *
 * Pipeline: kill switch → key and IP → body → signature → rate limit and quota → scope → input checks → handler → log.
 * /api/v1 is shared with the KINAN Shop app (src/routes/mobileV1.js). This module takes only the paths in its own route
 * table and leaves every other path to the server, so the app's routes are untouched.
 * The whole API is off until the owner sets PUBLIC_API_ENABLED=1. */
'use strict';
const crypto = require('crypto');
const pg = require('./pg');
const partnerPg = require('../partner/pg');
const { ApiError, fail, problemBody } = require('./errors');
const { validate } = require('./schema');

const BASE = '/api/v1';
const MAX_BODY = 256 * 1024;
const M = { kill: require('./middleware/killSwitch'), auth: require('./middleware/auth'), hmac: require('./middleware/hmac'), rate: require('./middleware/rateLimit'), scopes: require('./middleware/scopes'), log: require('./middleware/requestLog') };
let table = null; const router = () => (table ||= require('./router'));

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
    req.on('end', () => (size > MAX_BODY ? reject(fail(413, 'INVALID_INPUT', 'Body too large', 'At most 256 KB.')) : resolve(Buffer.concat(chunks))));
    req.on('error', reject);
  });
}
function parse(x) {
  if (!x.route.body) return {};
  if (!/^application\/json\b/i.test(String(x.req.headers['content-type'] || ''))) throw fail(415, 'INVALID_INPUT', 'Send application/json');
  let v; try { v = JSON.parse(x.raw.toString('utf8') || '{}'); } catch { throw fail(400, 'INVALID_INPUT', 'The body is not valid JSON'); }
  x.log.req = M.log.summarise(v);
  return validate(x.route.body, v);
}
function query(x) {
  const out = {};
  for (const p of x.route.query || []) {
    const v = x.url.searchParams.get(p.name);
    if (v === null || v === '') { if (p.required) throw fail(400, 'INVALID_INPUT', 'Invalid query parameters', undefined, { errors: [{ field: p.name, code: 'required', detail: 'Required' }] }); continue; }
    out[p.name] = p.schema.type === 'integer' && /^\d{1,9}$/.test(v) ? Number(v) : v;
  }
  try { return validate({ type: 'object', properties: Object.fromEntries((x.route.query || []).map((p) => [p.name, p.schema])) }, out); } catch (e) { if (e instanceof ApiError) e.title = 'Invalid query parameters'; throw e; }
}

function write(res, status, body, headers) {
  res.writeHead(status, { 'Content-Type': `application/${status >= 400 ? 'problem+json' : 'json'}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(body));
}

/** Handles the request when it belongs to the public API; returns false otherwise. */
async function handle(req, res, p, url, { ip } = {}) {
  if (!pg.enabled()) return false;
  if (p === '/api/docs' || p.startsWith('/api/docs/') || p === `${BASE}/openapi.json`) return require('./docs').serve(req, res, p);
  if (!p.startsWith(`${BASE}/`)) return false;
  const reel = req.method === 'GET' && p.match(/^\/api\/v1\/player\/(rel_[A-Za-z0-9]{20})$/);
  if (reel) {
    try { const r = await require('./services/reels').player(reel[1]); res.writeHead(200, r.headers); res.end(r.html); } catch (e) { res.writeHead(e.status || 500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(e.status === 404 ? 'Reel not found' : 'Error'); }
    return true;
  }
  const hit = router().match(req.method, p.slice(BASE.length));
  if (!hit) return false;
  const started = process.hrtime.bigint(); const requestId = `req_${crypto.randomBytes(12).toString('base64url')}`;
  const x = { req, url, ip, route: hit.route || {}, params: hit.params || {}, headers: { 'X-Request-Id': requestId }, idem: req.headers['idempotency-key'], log: { req: {}, res: {} } };
  let status; let body;
  try {
    if (hit.other) throw fail(405, 'METHOD_NOT_ALLOWED', 'Method not allowed');
    if (!partnerPg.pool()) throw fail(503, 'TEMPORARILY_UNAVAILABLE', 'The API database is not available');
    await M.kill(x);
    await M.auth(x);
    x.raw = await readBody(req);
    await M.hmac(x);
    await M.rate(x);
    M.scopes(x);
    x.body = parse(x); x.query = query(x);
    x.ctx = await require('./services/keys').context(x.key);
    const out = await x.route.run(x);
    if (out && out.$raw) { status = 200; res.writeHead(200, { 'Content-Type': out.$raw.type, 'Content-Disposition': `inline; filename="${out.$raw.name}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...x.headers }); res.end(out.$raw.data); } else {
      status = out?.$status || x.route.ok[0]; body = out?.$status ? out.body : out;
      if (out?.replayed) x.headers['Idempotent-Replayed'] = 'true';
      x.log.res = M.log.summarise(body);
      write(res, status, body, x.headers);
    }
  } catch (e) {
    if (!(e instanceof ApiError)) console.error('[public-api]', requestId, req.method, x.route.path, e.message);
    body = problemBody(e, requestId); status = body.status; x.log.error_code = body.code; x.log.res = { code: body.code };
    if (!req.readableEnded) req.resume();
    if (!res.headersSent) write(res, status, body, x.headers); else res.end();
  }
  M.log.add({ ...x.log, request_id: requestId, module: x.route.module, method: req.method, route: x.route.path || p.slice(BASE.length), path: p.slice(0, 300), status, duration_ms: Math.round(Number(process.hrtime.bigint() - started) / 1e6), ip: M.log.maskIp(ip), user_agent: String(req.headers['user-agent'] || '').slice(0, 120) });
  return true;
}

let workers = null;
/** Background work: import/AI jobs every 5 seconds, order money and clean-up every minute. Not in tests, which call tick(). */
function startWorkers() {
  if (workers || !pg.enabled() || process.env.NODE_ENV === 'test' || !partnerPg.pool()) return;
  require('../partner/http').startWorkers(); // orders and webhooks of both APIs share these workers
  let n = 0; let busy = false;
  workers = setInterval(async () => { if (busy) return; busy = true; try { await tick(n++ % 12 === 0); } catch (e) { console.error('[public-api] worker', e.message); } finally { busy = false; } }, 5000);
  workers.unref?.();
}
async function tick(upkeep = true) {
  await require('./services/jobs').runDue();
  if (!upkeep) return;
  await require('./services/orders').reconcile();
  await M.hmac.prune(); await M.log.prune();
  await pg.q(`DELETE FROM api_shipping_quotes q WHERE q.expires_at < now() - interval '30 days' AND NOT EXISTS (SELECT 1 FROM api_order_links l WHERE l.shipping_quote_id = q.id)`);
}
module.exports = { handle, startWorkers, tick, BASE };
