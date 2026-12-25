// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Return (RMA) evidence storage: customers' photos and videos go straight from the phone to a PRIVATE Cloudflare R2
 * bucket with short-lived pre-signed URLs, so large videos never pass through (or block) the Node.js server.
 *
 *   upload  PUT  pre-signed for 15 min; Content-Type and Content-Length are signed, so the phone can only send the
 *                file type and size the server accepted.
 *   view    GET  pre-signed for 5 min, only through the staff route (GET /api/v1/rma/evidence/:file).
 *
 * Off until configured (owner action): RMA_R2_BUCKET (a private bucket, no public URL) + R2_ACCOUNT_ID + keys
 * (RMA_R2_ACCESS_KEY_ID / RMA_R2_SECRET_ACCESS_KEY, or the shared R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY).
 * Keys are server secrets: they never reach the app; the app only receives one-off signed URLs.
 */
const crypto = require('crypto');

const t = (k) => String(process.env[k] || '').trim();
const env = () => ({
  account: t('R2_ACCOUNT_ID'), bucket: t('RMA_R2_BUCKET'),
  keyId: t('RMA_R2_ACCESS_KEY_ID') || t('R2_ACCESS_KEY_ID'), secret: t('RMA_R2_SECRET_ACCESS_KEY') || t('R2_SECRET_ACCESS_KEY')
});
const enabled = () => { const e = env(); return Boolean(/^[a-f0-9]{32}$/i.test(e.account) && /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(e.bucket) && e.keyId && e.secret); };

const sha256hex = (b) => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
/** RFC 3986 encoding as SigV4 wants it (encodeURIComponent leaves !'()* alone). */
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const amzDateOf = (now) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/**
 * AWS Signature V4, query-string form (a pre-signed URL). `headers` (besides host) become signed headers: the client
 * must send exactly these values. Payload is UNSIGNED-PAYLOAD (the body is streamed by the phone).
 */
function presignUrl({ method, host, path, headers = {}, region, service, keyId, secret, now = new Date(), expires }) {
  const amzDate = amzDateOf(now);
  const date = amzDate.slice(0, 8);
  const scope = `${date}/${region}/${service}/aws4_request`;
  const h = { host, ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])) };
  const names = Object.keys(h).sort();
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${keyId}/${scope}`, 'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires), 'X-Amz-SignedHeaders': names.join(';')
  };
  const query = Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k])}`).join('&');
  const canonical = [method, path, query, names.map((k) => `${k}:${h[k]}\n`).join(''), names.join(';'), 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  const kSign = hmac(hmac(hmac(hmac(`AWS4${secret}`, date), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', kSign).update(toSign).digest('hex');
  return `https://${host}${path}?${query}&X-Amz-Signature=${signature}`;
}

const target = (key) => {
  const e = env();
  if (!/^[A-Za-z0-9/_.-]{1,200}$/.test(key) || key.includes('..')) throw new Error('bad object key');
  return { e, host: `${e.account}.r2.cloudflarestorage.com`, path: `/${e.bucket}/${key.split('/').map(enc).join('/')}` };
};

/** One-off upload URL for exactly this type and size. */
function uploadUrl(key, { contentType, size, expires = 900, now = new Date() }) {
  const { e, host, path } = target(key);
  return presignUrl({ method: 'PUT', host, path, headers: { 'content-type': contentType, 'content-length': String(size) }, region: 'auto', service: 's3', keyId: e.keyId, secret: e.secret, now, expires });
}

/** Short-lived read link for staff reviewing a return. */
function viewUrl(key, { expires = 300, now = new Date() } = {}) {
  const { e, host, path } = target(key);
  return presignUrl({ method: 'GET', host, path, region: 'auto', service: 's3', keyId: e.keyId, secret: e.secret, now, expires });
}

/** Did the phone finish the upload? (HEAD through a pre-signed URL; false when missing or R2 is unreachable.) */
async function exists(key, { fetchImpl = fetch } = {}) {
  const { e, host, path } = target(key);
  const url = presignUrl({ method: 'HEAD', host, path, region: 'auto', service: 's3', keyId: e.keyId, secret: e.secret, expires: 60 });
  try { return (await fetchImpl(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) })).ok; } catch { return false; }
}

module.exports = { enabled, presignUrl, uploadUrl, viewUrl, exists };
