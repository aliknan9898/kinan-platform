// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Per-key limits: requests per minute and requests per UTC day. Counted in PostgreSQL with one statement, so the limits
   hold across processes and survive a restart. Requests over the minute limit do not use up the daily quota. */
'use strict';
const pg = require('../pg');
const { fail } = require('../errors');

module.exports = async function rateLimit(x) {
  const { id, rate_per_min: rate, daily_quota: quota } = x.key;
  const r = await pg.one(`
    WITH m AS (
      INSERT INTO api_rate_counters AS c (key_id, window_start, used) VALUES ($1, date_trunc('minute', now()), 1)
      ON CONFLICT (key_id) DO UPDATE SET used = CASE WHEN c.window_start = EXCLUDED.window_start THEN c.used + 1 ELSE 1 END, window_start = EXCLUDED.window_start
      RETURNING used, window_start),
    d AS (
      INSERT INTO api_usage_daily AS u (key_id, day, requests) SELECT $1, (now() AT TIME ZONE 'UTC')::date, 1 FROM m WHERE m.used <= $2
      ON CONFLICT (key_id, day) DO UPDATE SET requests = u.requests + 1
      RETURNING requests)
    SELECT m.used, extract(epoch FROM m.window_start)::bigint + 60 AS reset, (SELECT requests FROM d) AS today FROM m`, [id, rate]);
  const reset = Number(r.reset); const wait = Math.max(1, reset - Math.floor(Date.now() / 1000));
  Object.assign(x.headers, { 'X-RateLimit-Limit': String(rate), 'X-RateLimit-Remaining': String(Math.max(0, rate - r.used)), 'X-RateLimit-Reset': String(reset) });
  if (r.used > rate) { x.headers['Retry-After'] = String(wait); throw fail(429, 'RATE_LIMITED', 'Too many requests', `This key may send ${rate} requests per minute.`); }
  Object.assign(x.headers, { 'X-Quota-Limit': String(quota), 'X-Quota-Remaining': String(Math.max(0, quota - r.today)) });
  if (r.today > quota) {
    const midnight = new Date(); midnight.setUTCHours(24, 0, 0, 0);
    x.headers['Retry-After'] = String(Math.ceil((midnight - Date.now()) / 1000));
    throw fail(429, 'QUOTA_EXCEEDED', 'Daily quota used up', `This key may send ${quota} requests per day (UTC).`);
  }
};
