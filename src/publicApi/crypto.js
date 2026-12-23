// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* API keys, encrypted secrets and request signatures.
 *
 * Key:    kn_test_<32> or kn_live_<32>. Only its SHA-256 is stored; it is shown once.
 * Secret: kns_<43>. Stored encrypted (AES-256-GCM, bound to the key id), because checking an HMAC needs the original.
 *         Encryption key: PUBLIC_API_SECRET_KEY (required for live keys). Sandbox keys may fall back to a key derived
 *         from the server's own secret so a test installation works without configuration.
 * Signature: hex HMAC-SHA256(secret, `${timestamp}.${nonce}.${METHOD}.${path?query}.${sha256(body)}`). */
'use strict';
const crypto = require('crypto');
const { fail } = require('./errors');

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
function random(n) { let out = ''; while (out.length < n) for (const b of crypto.randomBytes(n * 2)) if (b < 248 && out.length < n) out += B62[b % 62]; return out; }
const id = (prefix) => `${prefix}_${random(20)}`;
const newKey = (env) => `kn_${env === 'live' ? 'live' : 'test'}_${random(32)}`;
const newSecret = () => `kns_${random(43)}`;
const KEY_RE = /^kn_(test|live)_[0-9A-Za-z]{32}$/;

const liveSecretsReady = () => String(process.env.PUBLIC_API_SECRET_KEY || '').length >= 32;
function wrapKey(env, source) {
  if (source === 'env' || (!source && liveSecretsReady())) {
    if (!liveSecretsReady()) throw fail(503, 'TEMPORARILY_UNAVAILABLE', 'API secrets are not configured', 'PUBLIC_API_SECRET_KEY is missing on the server.');
    return { source: 'env', key: crypto.createHash('sha256').update(process.env.PUBLIC_API_SECRET_KEY).digest() };
  }
  if (env === 'live') throw fail(503, 'TEMPORARILY_UNAVAILABLE', 'API secrets are not configured', 'Live keys need PUBLIC_API_SECRET_KEY (32 characters or more) on the server.');
  return { source: 'local', key: crypto.createHash('sha256').update(`public-api:${require('../partner/catalog').secret()}`).digest() };
}
function encryptSecret(env, keyId, secret) {
  const k = wrapKey(env); const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k.key, iv); c.setAAD(Buffer.from(keyId));
  const data = Buffer.concat([c.update(secret, 'utf8'), c.final()]);
  return { v: 1, src: k.source, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
function decryptSecret(env, keyId, box) {
  const d = crypto.createDecipheriv('aes-256-gcm', wrapKey(env, box.src).key, Buffer.from(box.iv, 'base64'));
  d.setAAD(Buffer.from(keyId)); d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8');
}

/** Constant-time comparison of two strings of any length. */
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
const canonical = ({ timestamp, nonce, method, path, body }) => `${timestamp}.${nonce}.${method.toUpperCase()}.${path}.${sha256(body || '')}`;
const signature = (secret, parts) => crypto.createHmac('sha256', secret).update(canonical(parts)).digest('hex');

module.exports = { sha256, random, id, newKey, newSecret, KEY_RE, encryptSecret, decryptSecret, liveSecretsReady, same, canonical, signature };
