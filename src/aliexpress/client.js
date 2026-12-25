// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * AliExpress Open Platform client (IOP gateway, same signing scheme as the Taobao Global platform).
 *  - Business APIs:  POST {apiUrl}/sync   with `method=aliexpress.ds.…`, signature over sorted params only.
 *  - System APIs:    POST {apiUrl}/rest{path} (e.g. /auth/token/create), signature prefixed with the path.
 * Names marked VERIFY come from public SDKs/docs; confirm against the console once the app is approved.
 */
const crypto = require('crypto');
const { config } = require('../config');

const API = {
  AUTHORIZE: '/oauth/authorize',
  TOKEN_CREATE: '/auth/token/create',
  TOKEN_REFRESH: '/auth/token/refresh',
  PRODUCT_GET: 'aliexpress.ds.product.get',          // product_id, ship_to_country, target_currency, target_language
  ORDER_CREATE: 'aliexpress.ds.order.create',        // param_place_order_request4_open_api_d_t_o (VERIFY)
  ORDER_GET: 'aliexpress.trade.ds.order.get',        // single_order_query { order_id } (VERIFY)
  ORDER_CREATE_PARAM: 'param_place_order_request4_open_api_d_t_o',
  ORDER_GET_PARAM: 'single_order_query'
};

class AliExpressError extends Error {
  constructor(message, { code, requestId } = {}) { super(message); this.name = 'AliExpressError'; this.code = code; this.requestId = requestId; }
}

const enabled = () => Boolean(config.aliexpress.appKey && config.aliexpress.appSecret);

function sign(params, path = '') {
  const base = path + Object.keys(params).filter((k) => k !== 'sign' && params[k] !== undefined && params[k] !== null).sort().map((k) => k + params[k]).join('');
  return crypto.createHmac('sha256', config.aliexpress.appSecret).update(base, 'utf8').digest('hex').toUpperCase();
}

const ser = (v) => (v === undefined || v === null ? undefined : typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Unwrap both response styles: { <method>_response: { result } } and IOP { code, result }. */
function unwrap(j) {
  const key = Object.keys(j || {}).find((k) => k.endsWith('_response'));
  const body = key ? j[key] : j;
  // success is "0", and "00" ("Call succeeds") for the dropshipping search / feed calls
  const ok = (c) => ['0', '00', '200'].includes(String(c));
  const err = j.error_response || (body && body.code && !ok(body.code) && !/succe/i.test(String(body.msg || '')) ? body : null);
  if (err) throw new AliExpressError(err.msg || err.message || err.sub_msg || `AliExpress error ${err.code}`, { code: err.code || err.sub_code, requestId: err.request_id });
  const r = body?.result ?? (body?.data !== undefined ? body : body);
  if (r && r.rsp_code !== undefined && String(r.rsp_code) !== '200' && String(r.rsp_code) !== '0' && r.rsp_msg) throw new AliExpressError(r.rsp_msg, { code: r.rsp_code });
  return r;
}

async function post(url, params) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams(params), signal: AbortSignal.timeout(25000) });
  const text = await res.text();
  let j; try { j = JSON.parse(text); } catch { throw new AliExpressError(`AliExpress returned an unexpected response (${res.status})`); }
  return unwrap(j);
}

/** Business API call (method-style). */
// AliExpress bans an app that calls too often ("Api access frequency exceeds the limit"), and does not publish the limit.
// Calls *start* a gap apart and up to MAX_OPEN wait for their answers together (a slow answer no longer blocks the next
// call). The gap narrows slowly while AliExpress accepts the calls and doubles at the first refusal.
//   ALIEXPRESS_MIN_GAP_MS   gap at start-up (default 1200)
//   ALIEXPRESS_FAST_GAP_MS  the shortest gap it may reach (default 400)
const START_GAP = () => Number(process.env.ALIEXPRESS_MIN_GAP_MS ?? (process.env.NODE_TEST_CONTEXT ? 0 : 1200));
const FAST_GAP = () => Math.min(START_GAP(), Number(process.env.ALIEXPRESS_FAST_GAP_MS ?? 400));
const MAX_GAP = 10000; const MAX_OPEN = 6; const STEP_AFTER = 10;
let gap = null; let last = 0; let open = 0; let good = 0; let refused = 0; let calls = 0; let timer = null;
// people first: orders and product look-ups go before background imports (same rule as src/cj/client.js)
const queues = { hi: [], lo: [] };
const currentGap = () => gap ?? START_GAP();
function pump() {
  if (timer || open >= MAX_OPEN || !(queues.hi.length || queues.lo.length)) return;
  const wait = currentGap() - (Date.now() - last);
  if (wait > 0) { timer = setTimeout(() => { timer = null; pump(); }, wait); return; }
  const job = queues.hi.shift() || queues.lo.shift();
  last = Date.now(); open++; calls++;
  Promise.resolve().then(job.fn).then(job.resolve, job.reject).finally(() => { open--; pump(); });
  pump();
}
function paced(fn) {
  const background = require('../cj/client').isBackground();
  return new Promise((resolve, reject) => { queues[background ? 'lo' : 'hi'].push({ fn, resolve, reject }); pump(); });
}
function accepted() {
  if (++good % STEP_AFTER === 0) gap = Math.max(FAST_GAP(), currentGap() * 0.8);
}
function tooFast() {
  // several calls in flight are refused together: that is one refusal, not several
  if (Date.now() - refused > 3000) gap = Math.min(MAX_GAP, Math.max(currentGap(), FAST_GAP(), 1) * 2);
  refused = Date.now(); good = 0;
}
const pace = () => ({ gap_ms: Math.round(currentGap()), open, waiting: queues.hi.length + queues.lo.length, calls, last_refusal: refused || null });
// AliExpress checks the token before it does anything, so a call refused for its token can safely be sent again with a
// new one (orders included). services/suppliers/aliexpress.js supplies the replacement.
let tokenRefused = null;
const onTokenRefused = (fn) => { tokenRefused = fn; };
const isTokenError = (e) => /^IllegalAccessToken$/i.test(String(e.code || '')) || /access token is (invalid|expired)|invalid session/i.test(e.message);
async function call(method, params = {}, accessToken) {
  try { return await callPaced(method, params, accessToken); } catch (e) {
    const next = accessToken && tokenRefused && isTokenError(e) ? await tokenRefused(accessToken) : null;
    if (!next || next === accessToken) throw e;
    return callPaced(method, params, next);
  }
}
async function callPaced(method, params, accessToken) {
  try { const r = await paced(() => call1(method, params, accessToken)); accepted(); return r; } catch (e) {
    if (!/frequency|exceeds the limit|SEARCH_ERROR/i.test(e.message)) throw e;
    if (!/SEARCH_ERROR/i.test(e.message)) tooFast();
    await new Promise((r) => setTimeout(r, process.env.NODE_TEST_CONTEXT ? 0 : 3000));
    return paced(() => call1(method, params, accessToken));
  }
}
async function call1(method, params = {}, accessToken) {
  if (!enabled()) throw new AliExpressError('AliExpress API is not set up');
  const all = { app_key: config.aliexpress.appKey, method, timestamp: String(Date.now()), sign_method: 'sha256', ...(accessToken ? { session: accessToken, access_token: accessToken } : {}) };
  for (const [k, v] of Object.entries(params)) { const s = ser(v); if (s !== undefined) all[k] = s; }
  all.sign = sign(all);
  return post(`${config.aliexpress.apiUrl}/sync`, all);
}

/** System API call (path-style), used for OAuth tokens. */
async function system(path, params = {}) {
  if (!enabled()) throw new AliExpressError('AliExpress API is not set up');
  const all = { app_key: config.aliexpress.appKey, timestamp: String(Date.now()), sign_method: 'sha256' };
  for (const [k, v] of Object.entries(params)) { const s = ser(v); if (s !== undefined) all[k] = s; }
  all.sign = sign(all, path);
  return post(`${config.aliexpress.apiUrl}/rest${path}`, all);
}

module.exports = { onTokenRefused, pace, _resetPace() { gap = null; good = 0; refused = 0; last = 0; }, _unwrap: unwrap, API, call, system, sign, enabled, AliExpressError };
