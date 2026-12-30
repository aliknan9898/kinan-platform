// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * ChinaDivision open API v2.0: sign-in, products (SKU), orders and signed webhooks. Kinan's own data is turned into
 * these requests in services/chinadivision.js.
 *
 * Contract: ChinaDivision's API document read on 2026-12-26. Not verified against the live service yet.
 * What that document does NOT have: shipping prices, stock levels, a choice of warehouse or shipping method when an order
 * is created, and a test environment. An order created here is therefore a real order: every call that changes something
 * also needs CHINADIVISION_WRITES=true.
 */
const crypto = require('crypto');

const BASE = 'https://openapi.chinadivision.com';
const REQUIRED = ['CHINADIVISION_APP_ID', 'CHINADIVISION_APP_SECRET'];
const fail = (code, message, extra = {}) => Object.assign(new Error(`ChinaDivision: ${message}`), { code, ...extra });

/** Names (never values) of the settings that are missing. */
const missingSettings = (env = process.env) => REQUIRED.filter((k) => !String(env[k] || '').trim());
/** A key pasted into Render with a space or line end around it still works. */
const keyOf = (env, k) => String(env[k] || '').trim();
const writesOn = (env = process.env) => env.CHINADIVISION_WRITES === 'true';

// Refused before the request reached their order system, or refused for what it says: nothing was created.
// 401xx-405xx and 407xx name a field of the address that is wrong. 406xx ("may be incorrect") and 41xxx are not clear refusals.
// Should one ever have created the order after all, sending it again gives 20006 (duplicate), which is unclear and gets checked.
const REFUSED = (n) => (n >= 10000 && n <= 10006) || n === 20001 || n === 20002 || (n >= 20033 && n < 30000) || (n >= 40100 && n < 40600) || (n >= 40700 && n < 40800);

let token = null; // { key, value, until }
const hide = (s, env) => { let out = String(s || ''); for (const v of [keyOf(env, 'CHINADIVISION_APP_SECRET'), token?.value]) if (v) out = out.split(v).join('[hidden]'); return out.slice(0, 200); };

async function http(method, path, { headers = {}, query, body, env, send, timeoutMs, write }) {
  // After a write was sent, any unclear answer may still have created something: look it up before trying again.
  const unclear = (code, message) => fail(code, `${message}${write ? '; it may have been accepted, check before trying again' : ''}`, write ? { unconfirmed: true } : {});
  const url = `${BASE}${path}${query ? `?${new URLSearchParams(query)}` : ''}`;
  let r; let data;
  try {
    r = await send(url, { method, redirect: 'error', signal: AbortSignal.timeout(timeoutMs), headers: { 'Content-Type': 'application/json', ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) });
  } catch (e) { throw unclear('CD_UNREACHABLE', e?.name === 'TimeoutError' ? 'timed out' : 'could not be reached'); }
  try { data = JSON.parse(await r.text()); } catch { throw unclear('CD_BAD_RESPONSE', `was not answered correctly (HTTP ${r.status})`); }
  if (!data || typeof data !== 'object' || !Number.isInteger(data.error_code)) throw unclear('CD_BAD_RESPONSE', `was not answered correctly (HTTP ${r.status})`);
  if (data.error_code !== 0) {
    const n = data.error_code; const why = `${hide(data.msg || 'no reason given', env)} (${n})`;
    if (write && !REFUSED(n)) throw Object.assign(unclear('CD_UNCLEAR', why), { error_code: n });
    throw fail('CD_REFUSED', why, { error_code: n });
  }
  if (!r.ok) throw unclear('CD_BAD_RESPONSE', `HTTP ${r.status}`);
  return data.data;
}

/** One call. io: { env, send, timeoutMs } for tests. */
async function call(method, path, { query, body, write = false } = {}, io = {}) {
  const { env = process.env, timeoutMs = 20000 } = io; const send = io.send || fetch;
  const missing = missingSettings(env);
  if (missing.length) throw fail('CD_NOT_CONFIGURED', `set ${missing.join(', ')}`, { missing });
  if (write && !writesOn(env)) throw fail('CD_WRITES_OFF', 'sending is switched off (CHINADIVISION_WRITES)');
  const key = crypto.createHash('sha256').update(`${keyOf(env, 'CHINADIVISION_APP_ID')}\n${keyOf(env, 'CHINADIVISION_APP_SECRET')}`).digest('hex');
  const signIn = async () => {
    const d = await http('POST', '/api/oauth/token', { body: { app_id: keyOf(env, 'CHINADIVISION_APP_ID'), app_secret: keyOf(env, 'CHINADIVISION_APP_SECRET') }, env, send, timeoutMs });
    if (typeof d?.accessToken !== 'string' || !d.accessToken) throw fail('CD_BAD_RESPONSE', 'sign-in gave no token');
    token = { key, value: d.accessToken, until: Date.now() + Math.max(60, (Number(d.expiresIn) || 7200) - 300) * 1000 };
  };
  if (token?.key !== key || token.until < Date.now()) await signIn();
  const go = () => http(method, path, { headers: { token: token.value }, query, body, env, send, timeoutMs, write });
  // 10002 = token missing or expired: refused at their gateway, so one repeat cannot do anything twice
  try { return await go(); } catch (e) { if (e.error_code !== 10002) throw e; await signIn(); return go(); }
}

const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
/** Proves the App ID and secret work without changing anything. */
async function check(io) { await call('GET', '/v1/product/attribute', {}, io); return { ok: true }; }
async function categories(io) { return call('GET', '/v1/product/category', {}, io); }

/** Is this SKU registered? */
async function findSku(sku, io) {
  const d = await call('GET', '/v1/product/sku/list', { query: { sku, page: 1, limit: 30 } }, io);
  const row = (Array.isArray(d?.list) ? d.list : []).find((x) => str(x.sku) === sku);
  return row ? { product_id: str(row.product_id), sku } : null;
}
async function createSku(product, io) {
  const d = await call('POST', '/v1/product/sku', { body: product, write: true }, io);
  return { product_id: str(d?.product_id) || null, sku: product.sku };
}

/** Correct the EU identifiers of a registered product. pids: { s_pid, ns_pids, m_pids } */
async function updatePids(productId, pids, io) {
  const d = await call('POST', '/v1/product/sku/pid', { body: { list: [{ product_id: productId, ...pids }] }, write: true }, io);
  if (d?.success_count !== 1) throw fail('CD_REFUSED', `the identifiers were refused: ${str(d?.failed_list?.[0]?.errors?.[0]?.msg).slice(0, 200) || 'no reason given'}`);
}

/** Our own order ID is theirs too, so an order can always be looked up after an unclear answer. */
async function createOrder(order, io) {
  const d = await call('POST', '/v1/order/create', { body: order, write: true }, io);
  if (d?.order_id !== undefined && str(d.order_id) !== order.order_id) throw fail('CD_BAD_RESPONSE', 'the answer names another order; check before trying again', { unconfirmed: true });
  return { sys_order_id: str(d?.sys_order_id) || null };
}
async function orderInfo(orderId, io) {
  const o = (await call('GET', '/v1/order/info', { query: { order_id: orderId } }, io))?.order;
  if (!o || str(o.order_id) !== orderId) throw fail('CD_NOT_FOUND', 'the order was not in the answer');
  const fee = str(o.freight);
  return { reference: orderId, sys_order_id: str(o.sys_order_id) || null, status: Number.isInteger(o.status) ? o.status : null, status_name: str(o.status_name) || null, track_status_name: str(o.track_status_name) || null,
    tracking: str(o.tracking_number) || null, last_mile: str(o.last_mile_tracking) || null, carrier: str(o.carrier) || null, method: str(o.shipping_method) || null,
    fee: /^\d+(\.\d+)?$/.test(fee) ? Number(fee) : null, charged: str(o.order_deduction_status) === '1' };
}
/** error_code 0 = cancelled. An order they already pack or shipped is refused. */
async function cancelOrder(orderId, io) { await call('POST', '/v1/order/cancel', { body: { order_id: orderId }, write: true }, io); return { cancelled: true }; }

// ---------------- webhooks ----------------
const same = (a, b) => { const x = Buffer.from(String(a || '')); const y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };
/**
 * Signed, encrypted push → the event, or null when it is not genuine. Their document describes two signatures: SHA-1 of
 * the four sorted values (diagram, PHP sample) and HMAC-SHA256 (text, Python sample). Both need the webhook token, so
 * either is accepted until a real push shows which one they send.
 */
function openWebhook(raw, env = process.env, now = Date.now()) {
  const secret = str(env.CHINADIVISION_WEBHOOK_TOKEN); const aes = str(env.CHINADIVISION_WEBHOOK_AES_KEY); const app = str(env.CHINADIVISION_APP_ID);
  if (!secret || !aes || !app) return null;
  try {
    const b = JSON.parse(raw); const [ts, nonce, encrypt] = [b.timestamp, b.nonce, b.encrypt].map(str);
    if (str(b.app_id) !== app || !nonce || !encrypt || !/^\d{10}$/.test(ts) || Math.abs(now / 1000 - Number(ts)) > 3600) return null; // they retry for about 15 minutes
    const sha1 = crypto.createHash('sha1').update([secret, ts, nonce, encrypt].sort().join('')).digest('hex');
    const hmac = crypto.createHmac('sha256', secret).update(secret + ts + nonce + encrypt).digest('hex');
    if (!same(b.signature, sha1) && !same(b.signature, hmac)) return null;
    const data = Buffer.from(encrypt, 'base64');
    const d = crypto.createDecipheriv('aes-256-cbc', crypto.createHash('sha256').update(aes).digest(), data.subarray(0, 16));
    const event = JSON.parse(Buffer.concat([d.update(data.subarray(16)), d.final()]).toString('utf8'));
    return event && typeof event === 'object' && str(event.event_id) && str(event.event) ? event : null;
  } catch { return null; }
}

module.exports = { missingSettings, writesOn, check, categories, findSku, createSku, updatePids, createOrder, orderInfo, cancelOrder, openWebhook, _reset: () => { token = null; } };
