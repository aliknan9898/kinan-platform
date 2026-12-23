// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Request log for the admin panel. Written in batches so logging never slows an answer down.
 *
 * Request and response BODIES are never stored. From each we keep only the fields below: identifiers, counts, codes and
 * country. Anything else that was sent is listed by name as "[hidden]", so staff see the shape of a call but no recipient,
 * address, secret, link or free text. */
'use strict';
const pg = require('../pg');

const SAFE = new Set(['source', 'country', 'currency', 'incoterm', 'payment_method', 'type', 'types', 'template', 'locale', 'quantity', 'environment', 'state', 'status', 'code', 'limit',
  'product_id', 'variant_id', 'parcel_id', 'parcel_ids', 'consolidation_id', 'order_id', 'quote_id', 'shipping_quote_id', 'option_id', 'shipment_id', 'job_id', 'webhook_id', 'reel_id', 'warehouse_id', 'request_id', 'events', 'weight_grams', 'total']);
const OPEN = new Set(['items', 'destination', 'shipping_address', 'goods', 'parcels', 'dimensions_mm', 'totals', 'data', 'options', 'errors', 'field']);
function summarise(v, depth = 0) {
  if (Array.isArray(v)) return depth > 2 ? `[${v.length}]` : [...v.slice(0, 3).map((x) => summarise(x, depth + 1)), ...(v.length > 3 ? [`+${v.length - 3}`] : [])];
  if (!v || typeof v !== 'object') return typeof v === 'string' ? v.slice(0, 80) : v;
  const out = {};
  for (const [k, x] of Object.entries(v).slice(0, 30)) {
    const name = /^[a-z_0-9]{1,40}$/i.test(k) ? k : '[field]';
    if (SAFE.has(k) && (typeof x !== 'object' || Array.isArray(x))) out[name] = Array.isArray(x) ? x.slice(0, 5).map((y) => (typeof y === 'object' ? '[hidden]' : String(y).slice(0, 80))) : summarise(x);
    else if (typeof x === 'number' && /_minor$/.test(k)) out[name] = x;
    else if (OPEN.has(k) && depth < 3 && typeof x === 'object') out[name] = summarise(x, depth + 1);
    else out[name] = '[hidden]';
  }
  return out;
}
/** IPv4 without the last number, IPv6 without the last 80 bits: enough to spot a pattern, not a person. */
function maskIp(ip) {
  const s = String(ip || '').replace(/^::ffff:(?=\d+\.)/i, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) return s.replace(/\d+$/, 'x');
  return s.includes(':') ? `${s.split(':').slice(0, 3).join(':')}:…` : null;
}

let queue = []; let timer = null; let writing = Promise.resolve();
const COLS = ['request_id', 'partner_id', 'key_id', 'env', 'module', 'method', 'route', 'path', 'status', 'error_code', 'duration_ms', 'ip', 'user_agent', 'req', 'res'];
function add(e) {
  if (queue.length >= 5000) queue.shift(); // the database is unreachable: keep the newest
  queue.push({ ...e, created_at: new Date() });
  if (queue.length >= 100) void flush(); else if (!timer) { timer = setTimeout(() => void flush(), 1000); timer.unref?.(); }
}
function flush() {
  clearTimeout(timer); timer = null;
  writing = writing.then(async () => {
    while (queue.length) {
      const batch = queue.splice(0, 100); const values = [];
      const rows = batch.map((e) => `(${[...COLS.map((k) => (k === 'req' || k === 'res' ? JSON.stringify(e[k] ?? {}) : e[k] ?? null)), e.created_at].map((v) => `$${values.push(v)}`).join(',')})`);
      await pg.q(`INSERT INTO api_request_logs (${COLS.join(',')}, created_at) VALUES ${rows.join(',')} ON CONFLICT DO NOTHING`, values);
    }
  }).catch((e) => console.error('[public-api] request log not written:', e.message));
  return writing;
}
async function prune() {
  const days = (await require('../services/configs').get('limits')).log_retention_days;
  await pg.q(`DELETE FROM api_request_logs WHERE created_at < now() - ($1 || ' days')::interval`, [String(days)]);
}
module.exports = { add, flush, prune, summarise, maskIp };
