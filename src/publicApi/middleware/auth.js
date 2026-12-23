// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Who is calling: X-KINAN-API-KEY → key, partner and store; then the key's IP list. Wrong keys are throttled per address. */
'use strict';
const keys = require('../services/keys');
const { consoleKey } = require('../services/console');
const { fail } = require('../errors');

const misses = new Map(); const WINDOW = 60e3; const MAX_MISSES = 30;
const denied = () => fail(401, 'INVALID_CREDENTIAL', 'Missing or invalid API key', 'Send your key in the X-KINAN-API-KEY header. Unknown, suspended, deleted and expired keys are refused.');
module.exports = async function auth(x) {
  const m = misses.get(x.ip);
  if (m && Date.now() - m.at < WINDOW && m.n >= MAX_MISSES) { x.headers['Retry-After'] = '60'; throw fail(429, 'RATE_LIMITED', 'Too many failed attempts'); }
  const k = await keys.find(x.req.headers['x-kinan-api-key'], consoleKey(x.req.headers));
  if (!k) {
    if (misses.size > 10000) misses.clear();
    misses.set(x.ip, m && Date.now() - m.at < WINDOW ? { n: m.n + 1, at: m.at } : { n: 1, at: Date.now() });
    throw denied();
  }
  Object.assign(x.log, { partner_id: k.partner_id, key_id: k.id, env: k.env });
  if (k.status !== 'active' || k.partner_status !== 'active' || (k.expires_at && new Date(k.expires_at) <= new Date())) throw denied();
  if (k.env === 'live' && !keys.liveEnabled()) throw fail(403, 'PRODUCTION_LOCKED', 'Production is not open yet', 'Use a sandbox key. KINAN will tell you when production opens.');
  // The admin console calls from this server itself, so the partner's IP list does not apply to it
  if (!consoleKey(x.req.headers) && !keys.ipAllowed(k.ip_allowlist, x.ip)) throw fail(403, 'IP_NOT_ALLOWED', 'This address is not on the key’s IP list');
  x.key = k;
};
module.exports._misses = misses;
