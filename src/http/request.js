// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Facts about the visitor behind a request (IP, language, country) and the per-visitor limits. */
const { config } = require('../config');
const auth = require('../auth');
const { httpError } = auth;

/** Where to send a seller after Taobao authorization: our own site, or a native app's custom scheme. */
function safeReturnTo(v) {
  if (!v) return null;
  let u; try { u = new URL(v); } catch { return null; }
  if (/^(javascript|data|vbscript|file):$/i.test(u.protocol)) return null;
  if (/^https?:$/.test(u.protocol)) return u.origin === new URL(config.publicBaseUrl).origin ? u.toString() : null;
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : null;
}

/** The visitor's IP. Render puts its proxy in front, so the socket address is the proxy for everyone. */
// Cloudflare's published edge ranges (cloudflare.com/ips). Its CF-Connecting-IP header is trusted only when the request
// really came through Cloudflare; otherwise anyone could send the header and pick a new "IP" for every login attempt.
const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22']
  .map((c) => { const [ip, bits] = c.split('/'); return [ip.split('.').reduce((a, o) => a * 256 + Number(o), 0), Number(bits)]; });
const CF_V6 = /^(2400:cb00|2606:4700|2803:f800|2405:b500|2405:8100|2c0f:f248|2a06:98c[0-7]):/i;
function fromCloudflare(ip) {
  ip = String(ip || '').replace(/^::ffff:/, '');
  if (CF_V6.test(ip)) return true;
  const m = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/); if (!m) return false;
  const n = ((+m[1] * 256 + +m[2]) * 256 + +m[3]) * 256 + +m[4];
  return CF_V4.some(([base, bits]) => Math.floor(n / 2 ** (32 - bits)) === Math.floor(base / 2 ** (32 - bits)));
}
function clientIp(req) {
  const h = req.headers;
  // the last X-Forwarded-For hop is added by Render's proxy: the address that actually connected
  const xff = String(h['x-forwarded-for'] || '').split(',').map((x) => x.trim()).filter(Boolean);
  const hop = xff.length ? xff[xff.length - 1] : req.socket.remoteAddress;
  const cf = h['cf-connecting-ip'];
  if (cf && (process.env.TRUST_CF_HEADER === '1' || fromCloudflare(hop))) return String(cf).trim();
  return hop;
}

// Login throttling per IP: only FAILED sign-ins count, so people who share a network can still sign in.
const attempts = new Map();
function throttle(ip) {
  const now = Date.now(); const a = attempts.get(ip);
  if (a && now - a.t > 15 * 60e3) attempts.delete(ip);
  if ((attempts.get(ip)?.n || 0) >= 20) throw httpError(429, 'Too many attempts, try again later');
}
function recordFailure(ip) {
  const now = Date.now(); const a = attempts.get(ip) || { n: 0, t: now };
  a.n += 1; attempts.set(ip, a);
  // Entries were only dropped when the same IP came back: prune expired ones so many one-off IPs cannot grow the map forever
  if (attempts.size > 5000) for (const [k, v] of attempts) if (now - v.t > 15 * 60e3) attempts.delete(k);
}

/** Light per-IP limit for public helpers (link reading, estimates): 120 calls per 10 minutes. */
const light = new Map();
const photoHits = new Map();
/** Who a light limit counts against: the signed-in account (phones on mobile networks share IP addresses), else the IP. */
function limitKey(req) { let u = null; try { u = auth.authenticate(req); } catch { u = null; } return u ? `u:${u.id}` : clientIp(req); }
/** Search by photo asks the AI: at most 20 photos per visitor every 10 minutes. */
function photoLimit(req) {
  const ip = limitKey(req); const now = Date.now(); let a = photoHits.get(ip);
  if (!a || now - a.t > 10 * 60e3) { a = { n: 0, t: now }; photoHits.set(ip, a); }
  if (++a.n > 20) throw httpError(429, 'Too many photo searches — try again in a few minutes');
  if (photoHits.size > 5000) for (const [k, v] of photoHits) if (now - v.t > 10 * 60e3) photoHits.delete(k);
}
const reportHits = new Map();
/** Reports of content open work for the team: at most 10 per visitor every 10 minutes. */
function reportLimit(req) {
  const ip = limitKey(req); const now = Date.now(); let a = reportHits.get(ip);
  if (!a || now - a.t > 10 * 60e3) { a = { n: 0, t: now }; reportHits.set(ip, a); }
  if (++a.n > 10) throw httpError(429, 'Too many requests, try again in a few minutes');
  if (reportHits.size > 5000) for (const [k, v] of reportHits) if (now - v.t > 10 * 60e3) reportHits.delete(k);
}
function throttleLight(req) {
  const ip = limitKey(req); const now = Date.now(); let a = light.get(ip);
  if (!a || now - a.t > 10 * 60e3) { a = { n: 0, t: now }; light.set(ip, a); }
  if (++a.n > 120) throw httpError(429, 'Too many requests, try again in a few minutes');
  if (light.size > 5000) for (const [k, v] of light) if (now - v.t > 10 * 60e3) light.delete(k);
}

/** Languages Kinan Shop supports; emails and notifications not yet translated fall back to English. */
const APP_LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es'];
/** The language the app itself is set to, or null. */
const appLang = (req) => { const h = String(req.headers['x-kinan-lang'] || '').toLowerCase(); return APP_LANGS.includes(h) ? h : null; };
/** The app's language (sent by the apps) or, failing that, the browser/phone language. */
function reqLang(req) {
  if (appLang(req)) return appLang(req);
  const al = String(req.headers['accept-language'] || '').toLowerCase().slice(0, 2);
  return APP_LANGS.includes(al) ? al : /^[a-z]{2}$/.test(al) ? 'en' : null;
}
/** The page where a person chooses a new password, in the colours of the app their account belongs to. */
const resetUrl = (token, role) => `${config.publicBaseUrl}/reset${['seller', 'admin', 'warehouse'].includes(role) ? `?app=${role}` : ''}#t=${token}`;

/** The shopper's delivery country: ?country= or the X-Kinan-Country header the shop sends; only Kinan markets. */
function countryOf(req, url) {
  const raw = String((url && url.searchParams.get('country')) || req.headers['x-kinan-country'] || '').trim().toUpperCase();
  return require('../countries').isPublicMarket(raw) ? raw : null;
}

module.exports = { safeReturnTo, clientIp, throttle, recordFailure, photoLimit, reportLimit, throttleLight, APP_LANGS, appLang, reqLang, resetUrl, countryOf };
