// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Firebase Cloud Messaging (HTTP v1) for the Flutter app. iOS devices are reached through FCM as well: the APNs
 * authentication key is uploaded once in the Firebase console, so the server never holds an APNs key.
 *
 * Credentials: FCM_SERVICE_ACCOUNT_JSON — the Firebase service-account JSON (raw or base64), a SERVER SECRET set only
 * in the Render environment. Without it, FCM is off and nothing is sent.
 *
 * Data payload (all strings) read by the app's deep-link router (mobile/lib/core/deep_link):
 *   kind: order | group | tracking | rma | product
 *   order_id, group_code (GRP-…), carrier (EUB | SFC | 4PX), tracking_number, rma_code (RMA-…), listing_id, url
 */
const crypto = require('crypto');

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const FCM_TOKEN = /^[A-Za-z0-9_:-]{20,4096}$/;
let cachedAccount; let cachedRaw; let access = null;

function account(env = process.env) {
  const raw = String(env.FCM_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;
  if (raw === cachedRaw) return cachedAccount;
  let j = null;
  try { j = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')); } catch { j = null; }
  const ok = j && j.client_email && j.private_key && j.project_id;
  cachedRaw = raw; cachedAccount = ok ? { email: j.client_email, key: j.private_key, project: j.project_id, tokenUri: j.token_uri || 'https://oauth2.googleapis.com/token' } : null;
  access = null;
  return cachedAccount;
}
const enabled = (env = process.env) => Boolean(account(env));

const b64u = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

/** OAuth2 access token for the service account (JWT bearer grant), cached until a minute before it expires. */
async function accessToken(acc) {
  if (access && access.email === acc.email && access.exp > Date.now() + 60e3) return access.token;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64u({ alg: 'RS256', typ: 'JWT' })}.${b64u({ iss: acc.email, scope: SCOPE, aud: acc.tokenUri, iat: now, exp: now + 3600 })}`;
  const jwt = `${unsigned}.${crypto.sign('RSA-SHA256', Buffer.from(unsigned), acc.key).toString('base64url')}`;
  const r = await fetch(acc.tokenUri, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }).toString()
  });
  if (!r.ok) throw new Error(`FCM auth HTTP ${r.status}`);
  const j = await r.json();
  access = { email: acc.email, token: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return access.token;
}

/** FCM data values must be strings; only known keys, short values. */
const DATA_KEYS = ['kind', 'order_id', 'group_code', 'carrier', 'tracking_number', 'rma_code', 'listing_id', 'url', 'tag'];
function cleanData(data = {}) {
  const out = {};
  for (const k of DATA_KEYS) if (data[k] !== undefined && data[k] !== null && data[k] !== '') out[k] = String(data[k]).slice(0, 300);
  return out;
}

function message(token, msg) {
  const data = cleanData({ ...(msg.data || {}), url: msg.url, tag: msg.tag });
  return {
    message: {
      token,
      notification: { title: msg.title, body: msg.body },
      data,
      android: { priority: 'HIGH', notification: { channel_id: 'kinan_orders', ...(msg.tag ? { tag: String(msg.tag).slice(0, 64) } : {}) } },
      apns: { headers: msg.tag ? { 'apns-collapse-id': String(msg.tag).slice(0, 64) } : {}, payload: { aps: { sound: 'default' } } }
    }
  };
}

/**
 * Sends `msg` ({title, body, url, tag, data}) to each device ({id, token}); `onGone(device)` is called for tokens FCM
 * reports as no longer registered. Errors for one device never stop the others.
 */
async function send(devices, msg, { onGone = () => {}, env = process.env } = {}) {
  const acc = account(env);
  if (!acc) return { sent: 0, skipped: devices.length };
  const token = await accessToken(acc);
  let sent = 0;
  for (const d of devices) {
    try {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(acc.project)}/messages:send`, {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(message(d.token, msg))
      });
      if (r.ok) { sent++; continue; }
      const j = await r.json().catch(() => ({}));
      const codes = (j.error?.details || []).map((x) => x.errorCode);
      if (r.status === 404 || codes.includes('UNREGISTERED') || (r.status === 400 && codes.includes('INVALID_ARGUMENT') && /token/i.test(j.error?.message || ''))) onGone(d);
      else console.warn('[push] fcm HTTP', r.status);
    } catch (e) { console.warn('[push] fcm', e.message); }
  }
  return { sent };
}

module.exports = { FCM_TOKEN, enabled, send, message, cleanData, _reset: () => { cachedRaw = undefined; cachedAccount = undefined; access = null; } };
