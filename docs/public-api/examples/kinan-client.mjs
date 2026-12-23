// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Minimal Node.js (18+) client for the KINAN API: signs every request. Use it on your server only.
import crypto from 'node:crypto';

export function kinan({ key, secret, base = 'https://kinan.shop' }) {
  return async function call(method, path, body, { idempotencyKey } = {}) {
    const full = `/api/v1${path}`; const raw = body === undefined ? '' : JSON.stringify(body);
    const ts = String(Math.floor(Date.now() / 1000)); const nonce = crypto.randomBytes(16).toString('hex');
    const hash = crypto.createHash('sha256').update(raw).digest('hex');
    const signature = crypto.createHmac('sha256', secret).update([ts, nonce, method, full, hash].join('.')).digest('hex');
    const res = await fetch(base + full, {
      method, body: raw || undefined,
      headers: { 'X-KINAN-API-KEY': key, 'X-KINAN-Timestamp': ts, 'X-KINAN-Nonce': nonce, 'X-KINAN-Signature': signature, ...(raw ? { 'Content-Type': 'application/json' } : {}), ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) }
    });
    if (/pdf/.test(res.headers.get('content-type'))) return Buffer.from(await res.arrayBuffer());
    const json = await res.json();
    if (!res.ok) throw Object.assign(new Error(`${res.status} ${json.code}: ${json.title}${json.detail ? ` (${json.detail})` : ''}`), { status: res.status, problem: json });
    return json;
  };
}

/** Check a webhook: pass the KINAN-Signature header and the raw body, before parsing it. */
export function verifyWebhook(header, rawBody, signingSecret, toleranceSeconds = 300) {
  const [, t, v1] = String(header).match(/^t=(\d+),v1=([0-9a-f]{64})$/) || [];
  if (!v1 || Math.abs(Date.now() / 1000 - Number(t)) > toleranceSeconds) return false;
  const good = crypto.createHmac('sha256', signingSecret).update(`${t}.${rawBody}`).digest();
  return crypto.timingSafeEqual(good, Buffer.from(v1, 'hex'));
}
