// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* "Try it" in the admin panel. Staff pick a sandbox key; the server signs and sends the request to itself, so neither the
   key nor its secret ever reaches the browser. The request goes through the whole public pipeline, limits and log included. */
'use strict';
const crypto = require('crypto');
const pg = require('../pg'); const kc = require('../crypto'); const { invalid, notFound } = require('../errors');
const SELF = crypto.randomBytes(32); // proves inside this process that a request comes from this console
const tag = (keyId, nonce) => crypto.createHmac('sha256', SELF).update(`${keyId}:${nonce}`).digest('hex');
/** The key a console request stands for, or null. Checked by middleware/auth.js. */
const consoleKey = (h) => { const [id, nonce, mac] = String(h['x-kinan-console'] || '').split('.'); return mac && kc.same(mac, tag(id, nonce)) ? id : null; };
async function run({ key_id: keyId, method, path, body, idempotency_key: idem }, port) {
  const k = await pg.one(`SELECT * FROM api_keys WHERE id = $1 AND env = 'sandbox' AND status = 'active'`, [keyId]); if (!k) throw notFound('Active sandbox key');
  if (!['GET', 'POST', 'DELETE'].includes(method)) throw invalid('method', 'GET, POST or DELETE');
  if (typeof path !== 'string' || !/^\/api\/v1\/[A-Za-z0-9/_\-?=&%.,:+]{1,600}$/.test(path) || path.includes('..') || path.includes('//')) throw invalid('path', 'A path that starts with /api/v1/');
  if (!require('../router').match(method, new URL(path, 'http://x').pathname.slice(7))?.route) throw notFound('Endpoint');
  const raw = method === 'GET' || method === 'DELETE' ? '' : JSON.stringify(body ?? {}); const timestamp = String(Math.floor(Date.now() / 1000)); const nonce = kc.random(32);
  const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, ...(raw ? { body: raw } : {}), signal: AbortSignal.timeout(30000), headers: { ...(raw ? { 'content-type': 'application/json' } : {}), 'user-agent': 'KINAN admin console', 'x-kinan-console': `${k.id}.${nonce}.${tag(k.id, nonce)}`, 'x-kinan-timestamp': timestamp, 'x-kinan-nonce': nonce, 'x-kinan-signature': kc.signature(kc.decryptSecret(k.env, k.id, k.secret_enc), { timestamp, nonce, method, path, body: raw }), 'idempotency-key': idem ? String(idem).slice(0, 128) : `console-${nonce}` } });
  const type = r.headers.get('content-type') || ''; const text = /json/.test(type) ? await r.text() : `(${type}, ${(await r.arrayBuffer()).byteLength} bytes)`;
  let json; try { json = JSON.parse(text); } catch { json = text.slice(0, 2000); }
  return { status: r.status, headers: Object.fromEntries([...r.headers].filter(([h]) => /^(x-|retry-after|idempotent)/.test(h))), body: json };
}
module.exports = { run, consoleKey };
