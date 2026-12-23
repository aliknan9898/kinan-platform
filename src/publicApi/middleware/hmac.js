// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Proof that the caller holds the secret.
 *   - Sensitive routes (route.signed): an HMAC signature is required. It covers method, path, query, body, time and a
 *     one-time nonce, so a captured request can be neither changed nor sent again.
 *   - Other routes: the signature, or simply the secret in X-KINAN-API-SECRET. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const { fail } = require('../errors');

const TOLERANCE_SEC = 300;
const refuse = (detail) => fail(401, 'INVALID_SIGNATURE', 'Request signature refused', detail);
module.exports = async function hmac(x) {
  const h = x.req.headers; const given = h['x-kinan-signature'];
  const secret = kc.decryptSecret(x.key.env, x.key.id, x.key.secret_enc);
  if (!given) {
    if (x.route.signed) throw refuse('This operation needs X-KINAN-Timestamp, X-KINAN-Nonce and X-KINAN-Signature. See /api/docs.');
    if (!h['x-kinan-api-secret'] || !kc.same(h['x-kinan-api-secret'], secret)) throw fail(401, 'INVALID_CREDENTIAL', 'Missing or invalid API secret', 'Send X-KINAN-API-SECRET, or sign the request.');
    return;
  }
  const timestamp = String(h['x-kinan-timestamp'] || ''); const nonce = String(h['x-kinan-nonce'] || '');
  if (!/^\d{10}$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > TOLERANCE_SEC) throw refuse('X-KINAN-Timestamp must be the current Unix time in seconds (5 minutes tolerance).');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(nonce)) throw refuse('X-KINAN-Nonce must be 16 to 64 letters, digits, "_" or "-", new for every request.');
  if (!kc.same(String(given).toLowerCase(), kc.signature(secret, { timestamp, nonce, method: x.req.method, path: x.url.pathname + x.url.search, body: x.raw }))) throw refuse('The signature does not match this request.');
  const fresh = await pg.q('INSERT INTO api_request_nonces (key_id, nonce) VALUES ($1, $2) ON CONFLICT DO NOTHING', [x.key.id, nonce]);
  if (!fresh.rowCount) throw refuse('This nonce was already used. Sign every request, retries included, with a new nonce.');
};
/** Nonces only matter while their timestamp is acceptable. */
module.exports.prune = () => pg.q(`DELETE FROM api_request_nonces WHERE seen_at < now() - interval '15 minutes'`);
