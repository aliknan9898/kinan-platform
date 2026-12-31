// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Roamify affiliate API: one read-only call, GET /api/esim/affiliate/packages (docs.getroamify.com, read 2026-12-31).
 * It places no orders and moves no money. ROAMIFY_AFFILIATE_TOKEN stays on the server and is never logged.
 */
const HOSTS = { sandbox: 'https://api-dev.getroamify.com', live: 'https://api.getroamify.com' };
const TIMEOUT_MS = 30e3; const MAX_BYTES = 60 * 1024 * 1024;

const fail = (code, message) => Object.assign(new Error(message), { code, status: 502 });
const configured = () => !!process.env.ROAMIFY_AFFILIATE_TOKEN;
/** Only the two documented hosts can receive the token; anything but "live" is the sandbox. */
const host = () => HOSTS[process.env.ROAMIFY_ENV === 'live' ? 'live' : 'sandbox'];

async function readLimited(res) {
  const chunks = []; let n = 0;
  for await (const c of res.body) { n += c.length; if (n > MAX_BYTES) throw fail('too_large', 'Roamify sent too much data'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

async function packages({ fetchFn = fetch } = {}) {
  if (!configured()) throw Object.assign(fail('not_configured', 'Roamify is not configured (ROAMIFY_AFFILIATE_TOKEN)'), { status: 409 });
  let res; let text;
  try {
    res = await fetchFn(`${host()}/api/esim/affiliate/packages`, {
      headers: { Authorization: `Bearer ${process.env.ROAMIFY_AFFILIATE_TOKEN}`, Accept: 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    text = await readLimited(res);
  } catch (e) { throw e.code === 'too_large' ? e : fail('unreachable', 'Roamify did not answer'); }
  if (res.status === 401 || res.status === 403) throw fail('refused', `Roamify refused the token (${res.status})`);
  if (!res.ok) throw fail('http_error', `Roamify answered ${res.status}`);
  let j; try { j = JSON.parse(text); } catch { throw fail('bad_answer', 'Roamify did not send JSON'); }
  if (j?.status !== 'success' || !Array.isArray(j?.data?.packages)) throw fail('bad_answer', 'Roamify sent an answer in an unknown shape');
  return j.data.packages;
}
module.exports = { packages, configured, HOSTS };
