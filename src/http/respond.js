// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Reading request bodies and sending answers: JSON, compressed text, PDFs, images, and the session cookie. */
const { performance } = require('node:perf_hooks');
const zlib = require('zlib');
const { config } = require('../config');
const auth = require('../auth');
const { httpError } = auth;

const MAX_BODY = 4 * 1024 * 1024; // manual listings carry up to 6 resized photos
/** Send text compressed (brotli or gzip, whichever the browser accepts) when it is worth it — pages and lists shrink ~8×. */
function endCompressed(res, status, headers, text) {
  if (res.destroyed || res.writableEnded) return;
  const buf = Buffer.isBuffer(text) ? text : Buffer.from(String(text));
  const ae = String(res.req?.headers?.['accept-encoding'] || '');
  const h = { ...headers, Vary: 'Accept-Encoding' };
  if (buf.length < 1024 || res.req?.isHead) {
    res.writeHead(status, h);
    return res.end(buf);
  }
  // Compression runs in libuv's worker pool rather than blocking the event loop.
  const encoding = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : null;
  if (!encoding) { res.writeHead(status, h); return res.end(buf); }
  const done = (err, compressed) => {
    if (res.destroyed || res.writableEnded) return;
    if (err) {
      console.error('[http] response compression failed:', err.message);
      res.writeHead(status, h);
      return res.end(buf);
    }
    res.writeHead(status, { ...h, 'Content-Encoding': encoding });
    res.end(compressed);
  };
  if (encoding === 'br') {
    return zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }, done);
  }
  return zlib.gzip(buf, { level: 6 }, done);
}
function send(res, status, body, headers = {}) {
  const json = typeof body !== 'string';
  endCompressed(res, status, { 'Content-Type': json ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', ...headers }, json ? JSON.stringify(body) : body);
}
/** Short-lived memory cache for public lists (shop catalogue, categories): many visitors, same answer for a few seconds. */
const memo = new Map();
function cached(key, ms, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value;
  const started = performance.now();
  const value = fn();
  const category = key.split(/[?|:]/, 1)[0];
  const duration = Math.round(performance.now() - started);
  if (duration >= 250) console.warn('[perf] slow cache fill', { category, ms: duration });
  memo.delete(key);
  if (memo.size >= 96) memo.delete(memo.keys().next().value);
  memo.set(key, { at: Date.now(), value });
  return value;
}
function readRaw(req) {
  return new Promise((resolve, reject) => {
    let n = 0; const c = [];
    req.on('data', (d) => { n += d.length; if (n > MAX_BODY) { reject(httpError(413, 'Body too large')); req.destroy(); } else c.push(d); });
    req.on('end', () => resolve(Buffer.concat(c).toString('utf8')));
    req.on('error', reject);
  });
}
async function readJson(req) {
  const raw = await readRaw(req);
  if (!raw) return {};
  let j; try { j = JSON.parse(raw); } catch { throw httpError(400, 'Invalid JSON'); }
  if (!j || typeof j !== 'object') throw httpError(400, 'Invalid JSON'); // null, a number or a text: every handler reads fields
  req._json = j; // field names (never values) go to the admin audit trail
  return j;
}
/** Send a stored photo ({ type, body }) as an image response. */
function sendImage(res, img) {
  if (!img) throw httpError(404, 'Photo not found');
  res.writeHead(200, { 'Content-Type': img.type, 'Content-Length': img.body.length, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
  res.end(img.body);
}
// SameSite=Lax so the cookie is kept after the redirect back from Google; still not sent on cross-site POSTs.
// Seller Center sessions use their own cookie (ssid), so one email can be signed in as customer and seller at once.
const setSession = (res, token, role) => {
  const secure = config.publicBaseUrl.startsWith('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${auth.cookieName(role)}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 86400}${secure}`);
};
const sendPdf = (res, f) => { res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${f.name}"`, 'Content-Length': f.body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }); res.end(f.body); };

module.exports = { endCompressed, send, cached, readRaw, readJson, sendImage, setSession, sendPdf };
