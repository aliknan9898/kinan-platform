// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Phone notifications.
 * - Web Push (RFC 8030/8291/8292) to installed Kinan apps on Android and iPhone (iOS 16.4+, app added to the
 *   home screen). VAPID keys are created once and kept in the database (or set VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY).
 * - Telegram messages to the owner (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID) for things that need attention.
 * Everything here is best effort: a failed notification never breaks an order.
 */
const crypto = require('crypto');
const db = require('./db');
const { config } = require('./config');

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const unb64u = (s) => Buffer.from(String(s), 'base64url');

// ---------------- VAPID keys ----------------
let keys = null;
function vapid() {
  if (keys) return keys;
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) keys = { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  else {
    const s = db.settings.get('set_vapid');
    if (s) keys = { publicKey: s.publicKey, privateKey: s.privateKey };
    else {
      const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
      keys = { publicKey: b64u(ecdh.getPublicKey()), privateKey: b64u(ecdh.getPrivateKey()) };
      db.settings.insert({ id: 'set_vapid', ...keys });
    }
  }
  return keys;
}

function signingKey() {
  const { publicKey, privateKey } = vapid();
  const pub = unb64u(publicKey);
  return crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: 'jwk' });
}

function vapidHeader(endpoint) {
  const aud = new URL(endpoint).origin;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const sub = config.operator.email ? `mailto:${config.operator.email}` : config.publicBaseUrl;
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: signingKey(), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${vapid().publicKey}`;
}

// ---------------- Payload encryption (aes128gcm, RFC 8291) ----------------
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));

function encrypt(sub, payload) {
  const uaPublic = unb64u(sub.keys.p256dh); const authSecret = unb64u(sub.keys.auth);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);
  const ikm = hkdf(authSecret, shared, Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]), 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, ct]);
}

async function sendOne(sub, msg) {
  const body = encrypt(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'normal', Authorization: vapidHeader(sub.endpoint) },
    body
  });
  if (r.status === 404 || r.status === 410) { db.push_subs.remove(sub.id); return 'gone'; }
  if (!r.ok) throw new Error(`push ${r.status}`);
  return 'sent';
}

// ---------------- Subscriptions ----------------
const PUSH_HOSTS = /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|windows\.com|notify\.windows\.com|push\.apple\.com)$/;

function subscribe(user, b) {
  const endpoint = String(b?.endpoint || '');
  let host; try { host = new URL(endpoint).hostname; } catch { host = ''; }
  if (!/^https:\/\//.test(endpoint) || !PUSH_HOSTS.test(host)) throw Object.assign(new Error('Unsupported push service'), { status: 400 });
  const p256dh = String(b?.keys?.p256dh || ''); const auth = String(b?.keys?.auth || '');
  if (unb64u(p256dh).length !== 65 || unb64u(auth).length !== 16) throw Object.assign(new Error('Invalid subscription'), { status: 400 });
  // One browser has one subscription for all Kinan apps: remember every app this account switched it on in
  const app = String(b.app || 'shop').slice(0, 10); const apps = new Set([app]);
  for (const s of db.push_subs.all((x) => x.endpoint === endpoint)) {
    if (s.user_id === user.id) for (const a of s.apps || [s.app || 'shop']) apps.add(a);
    db.push_subs.remove(s.id);
  }
  db.push_subs.insert({ user_id: user.id, endpoint, keys: { p256dh, auth }, app, apps: [...apps] });
  if (db.push_subs.all((x) => x.user_id === user.id).length > 10) { const old = db.push_subs.all((x) => x.user_id === user.id).sort((a, c) => a.created_at - c.created_at)[0]; db.push_subs.remove(old.id); }
  return { ok: true };
}
function unsubscribe(user, endpoint) { for (const s of db.push_subs.all((x) => x.user_id === user.id && x.endpoint === endpoint)) db.push_subs.remove(s.id); return { ok: true }; }

/**
 * Notify every device of a user (browsers and native apps) and keep the message in the bell of the app it belongs to.
 * `url` is where tapping the notification opens; `app` when the link does not say it; `silent`: the bell only, no push.
 */
function toUser(userId, { title, body, url, tag, ar, data, app, silent = false }) {
  if (!userId) return;
  try { require('./services/notificationCenter').record(userId, { app, title, body, ar, url }); } catch (e) { console.warn('[notifications]', e.message); }
  if (silent) return;
  if (ar && db.users.get(userId)?.lang === 'ar') ({ title, body } = { title: ar.title || title, body: ar.body ?? body });
  const mine = (x) => x.user_id === userId;
  deliver({ subs: db.push_subs.all(mine), devices: db.devices.all(mine) }, { title, body, url, tag, data }).catch((e) => console.warn('[push]', e.message));
}

/** Notify everyone with a role (e.g. the warehouse team). */
function toRole(role, msg) { for (const u of db.users.peek((x) => x.role === role && x.status === 'active')) toUser(u.id, msg); }

/** Send one message to these browsers and phones, at most 20 browsers at a time. Resolves to how many accepted it. */
async function deliver({ subs = [], devices = [] }, { title, body, url, tag, data }) {
  const msg = { title: String(title).slice(0, 80), body: String(body || '').slice(0, 200), url: url || '/', tag: tag || undefined };
  // `data` (native apps only): where a tap opens in the app — see services/fcm.js for the keys
  const appMsg = { ...msg, data: data || dataFromUrl(msg.url) };
  const expo = devices.filter((d) => d.provider !== 'fcm');
  const fcmDevices = devices.filter((d) => d.provider === 'fcm');
  let sent = 0;
  const browsers = async () => {
    for (let i = 0; i < subs.length; i += 20) {
      await Promise.all(subs.slice(i, i + 20).map((s) => sendOne(s, msg).then((r) => { if (r === 'sent') sent++; }).catch((e) => console.warn('[push]', e.message))));
    }
  };
  await Promise.all([
    browsers(),
    expo.length ? sendExpo(expo, msg).then((n) => { sent += n; }).catch((e) => console.warn('[push] expo', e.message)) : null,
    fcmDevices.length ? require('./services/fcm').send(fcmDevices, appMsg, { onGone: (d) => db.devices.remove(d.id) }).then((r) => { sent += r.sent; }).catch((e) => console.warn('[push] fcm', e.message)) : null
  ]);
  return sent;
}

/** Shop links that have an app screen: orders and products (`/#/orders/<id>`, `/#/p/<id>`). */
function dataFromUrl(url) {
  const m = /^\/?#\/(orders|p)\/([\w-]{1,80})/.exec(String(url || ''));
  if (!m) return { kind: 'home' };
  return m[1] === 'orders' ? { kind: 'order', order_id: m[2] } : { kind: 'product', listing_id: m[2] };
}

// ---------------- Native apps: Expo push service (earlier app) or FCM HTTP v1 (Flutter app) ----------------
// The apps register their Expo push token after the customer allows notifications. Kinan sends through Expo's push
// API (EXPO_ACCESS_TOKEN is needed only if "enhanced push security" is switched on in the Expo account).
const EXPO_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$/;
const EXPO_URL = () => process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push/send';

function registerDevice(user, b = {}) {
  const token = String(b.token || '').trim();
  // Expo tokens (earlier app) or FCM registration tokens (Flutter app: provider "fcm", Android and iOS)
  const provider = b.provider === 'fcm' ? 'fcm' : 'expo';
  const valid = provider === 'fcm' ? require('./services/fcm').FCM_TOKEN.test(token) : EXPO_TOKEN.test(token);
  if (!valid) throw Object.assign(new Error('Unsupported push token'), { status: 400 });
  const platform = ['ios', 'android'].includes(b.platform) ? b.platform : null;
  // One token belongs to one phone: if someone else signed in on it before, it moves to this account
  for (const d of db.devices.all((x) => x.token === token)) db.devices.remove(d.id);
  db.devices.insert({ user_id: user.id, token, provider, platform, app: String(b.app || 'shop').slice(0, 10), app_version: String(b.app_version || '').slice(0, 20) || null });
  const mine = db.devices.all((x) => x.user_id === user.id).sort((a, c) => a.created_at - c.created_at);
  while (mine.length > 10) db.devices.remove(mine.shift().id);
  return { ok: true };
}
function removeDevice(user, token) {
  for (const d of db.devices.all((x) => x.user_id === user.id && x.token === String(token || ''))) db.devices.remove(d.id);
  return { ok: true };
}

/** Send one message to several app devices; tokens Expo reports as no longer registered are removed. */
async function sendExpo(devices, msg) {
  const tokenOf = new Map(devices.map((d) => [d.token, d]));
  const list = [...tokenOf.keys()]; let sent = 0;
  for (let i = 0; i < list.length; i += 100) {
    const batch = list.slice(i, i + 100);
    const body = batch.map((to) => ({ to, title: msg.title, body: msg.body, sound: 'default', data: { url: msg.url, tag: msg.tag || null } }));
    const r = await fetch(EXPO_URL(), {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}) },
      body: JSON.stringify(body)
    });
    if (!r.ok) { console.warn('[push] expo HTTP', r.status); continue; }
    const j = await r.json().catch(() => ({}));
    (j.data || []).forEach((t, k) => {
      if (t && t.status === 'ok') sent++;
      if (t && t.status === 'error' && t.details && t.details.error === 'DeviceNotRegistered') { const d = tokenOf.get(batch[k]); if (d) db.devices.remove(d.id); }
    });
  }
  return sent;
}

// ---------------- Telegram (owner alerts) ----------------
// The chat is TELEGRAM_CHAT_ID, or the one linked from the admin (the owner sends the bot a one-time code)
const tgChat = () => process.env.TELEGRAM_CHAT_ID || db.settings.get('telegram')?.chat_id || null;
const tgToken = () => String(process.env.TELEGRAM_BOT_TOKEN || '').replace(/\s+/g, '').replace(/^bot/i, '');
const tgOn = () => Boolean(tgToken() && tgChat());
const tgQueue = []; let tgTimer = null;
const TG_RETRY = [30e3, 120e3, 600e3]; // a dropped connection or a busy Telegram: try again later, 3 times
// Telegram HTML → plain text, for a message too long to cut safely (a cut tag makes Telegram refuse the whole message)
const tgPlain = (html) => String(html).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/**
 * Telegram allows about one message per second to a chat: queue and send in order. Resolves true once delivered.
 * opts.html: the text is Telegram HTML (b, i, a; everything else escaped by the caller).
 */
function telegram(text, opts = {}) {
  if (!tgOn()) return Promise.resolve(false);
  if (tgQueue.length > 50) return Promise.resolve(false); // something is flooding — drop extras
  let body = String(text); let html = Boolean(opts.html);
  if (html && body.length > 3500) { body = tgPlain(body); html = false; }
  return new Promise((resolve) => {
    tgQueue.push({ text: body.slice(0, 3500), html, tries: 0, resolve });
    if (!tgTimer) drain(); else tgTimer.ref?.(); // a message is waiting: keep the timer alive
  });
}
async function sendTg(text, html = false) {
  try {
    const r = await fetch(`https://api.telegram.org/bot${tgToken()}/sendMessage`, {
      method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: tgChat(), text, disable_web_page_preview: true, ...(html ? { parse_mode: 'HTML' } : {}) })
    });
    if (r.ok) return 'ok';
    console.warn('[telegram]', r.status);
    return r.status === 429 || r.status >= 500 ? 'retry' : 'fail';
  } catch (e) { console.warn('[telegram]', e.message); return 'retry'; }
}
function drain() {
  const job = tgQueue.shift();
  if (job === undefined) { tgTimer = null; return; }
  sendTg(job.text, job.html).then((res) => {
    if (res === 'ok') return job.resolve(true);
    if (res === 'retry' && job.tries < TG_RETRY.length) {
      const t = setTimeout(() => { job.tries++; tgQueue.push(job); if (!tgTimer) drain(); }, TG_RETRY[job.tries]); t.unref?.();
      return null;
    }
    return job.resolve(false);
  });
  tgTimer = setTimeout(drain, tgQueue.length ? 1050 : 0); tgTimer.unref?.();
}
module.exports = { dataFromUrl, tgChat, vapid, subscribe, unsubscribe, registerDevice, removeDevice, sendExpo, toUser, toRole, deliver, telegram, tgPlain, tgOn, encrypt, vapidHeader, sendOne };
