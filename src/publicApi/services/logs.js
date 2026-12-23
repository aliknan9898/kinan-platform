// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Usage figures and the request log for the admin panel. */
'use strict';
const pg = require('../pg');
const { flush } = require('../middleware/requestLog');
const { invalid } = require('../errors');

const envOf = (e) => (e === 'production' ? 'live' : e === 'sandbox' ? 'sandbox' : null);
function filters(q) {
  const where = []; const v = []; const add = (sql, x) => { v.push(x); where.push(sql.replace('?', `$${v.length}`)); };
  if (q.key_id) add('l.key_id = ?', q.key_id);
  if (q.partner_id) add('l.partner_id = ?', q.partner_id);
  if (envOf(q.environment)) add('l.env = ?', envOf(q.environment));
  if (q.path) add('l.path ILIKE ?', `%${String(q.path).slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`);
  if (q.status) { if (/^[1-5]xx$/.test(q.status)) add('l.status / 100 = ?', Number(q.status[0])); else if (/^\d{3}$/.test(q.status)) add('l.status = ?', Number(q.status)); else throw invalid('status', '404 or 4xx'); }
  for (const [k, op] of [['from', '>='], ['to', '<']]) if (q[k]) { const d = new Date(q[k]); if (Number.isNaN(+d)) throw invalid(k, 'A date'); if (k === 'to' && /^\d{4}-\d\d-\d\d$/.test(q[k])) d.setUTCDate(d.getUTCDate() + 1); add(`l.created_at ${op} ?`, d); }
  return { sql: where.length ? `WHERE ${where.join(' AND ')}` : '', v };
}
async function list(q = {}) {
  await flush();
  const f = filters(q); const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
  if (q.before) { if (!/^\d{1,18}$/.test(q.before)) throw invalid('before', 'A number'); f.v.push(q.before); f.sql += `${f.sql ? ' AND' : 'WHERE'} l.id < $${f.v.length}`; }
  f.v.push(limit + 1);
  const rows = (await pg.q(`SELECT l.*, p.name AS partner_name, k.label AS key_label, k.key_prefix FROM api_request_logs l LEFT JOIN api_partners p ON p.id = l.partner_id LEFT JOIN api_keys k ON k.id = l.key_id ${f.sql} ORDER BY l.id DESC LIMIT $${f.v.length}`, f.v)).rows;
  return { data: rows.slice(0, limit).map((r) => ({ ...r, id: String(r.id) })), next_before: rows.length > limit ? String(rows[limit - 1].id) : null };
}
async function stats({ days = 7, environment } = {}) {
  await flush();
  const d = Math.min(90, Math.max(1, Math.floor(Number(days)) || 7)); const env = envOf(environment);
  const v = [String(d), ...(env ? [env] : [])]; const w = `WHERE l.created_at > now() - ($1 || ' days')::interval ${env ? 'AND l.env = $2' : ''}`;
  const [total, routes, partners, daily, errors] = await Promise.all([
    pg.one(`SELECT count(*)::int AS requests, count(*) FILTER (WHERE status < 400)::int AS ok, count(*) FILTER (WHERE status BETWEEN 400 AND 499)::int AS client_errors, count(*) FILTER (WHERE status >= 500)::int AS server_errors, COALESCE(round(avg(duration_ms)), 0)::int AS avg_ms, COALESCE(round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)), 0)::int AS p95_ms FROM api_request_logs l ${w}`, v),
    pg.q(`SELECT method, route, count(*)::int AS requests, round(avg(duration_ms))::int AS avg_ms, round(percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms))::int AS p95_ms, count(*) FILTER (WHERE status >= 400)::int AS errors FROM api_request_logs l ${w} GROUP BY 1, 2 ORDER BY p95_ms DESC, requests DESC LIMIT 10`, v),
    pg.q(`SELECT p.id, p.name, count(*)::int AS requests, count(*) FILTER (WHERE l.status >= 400)::int AS errors, max(l.created_at) AS last_at FROM api_request_logs l JOIN api_partners p ON p.id = l.partner_id ${w} GROUP BY 1, 2 ORDER BY requests DESC LIMIT 10`, v),
    pg.q(`SELECT to_char(l.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day, count(*)::int AS requests, count(*) FILTER (WHERE status >= 400)::int AS errors FROM api_request_logs l ${w} GROUP BY 1 ORDER BY 1`, v),
    pg.q(`SELECT error_code AS code, status, count(*)::int AS n FROM api_request_logs l ${w} AND status >= 400 GROUP BY 1, 2 ORDER BY n DESC LIMIT 8`, v)
  ]);
  return { days: d, ...total, success_rate: total.requests ? Math.round((total.ok / total.requests) * 1000) / 10 : null, slowest: routes.rows, top_partners: partners.rows, daily: daily.rows, top_errors: errors.rows };
}
module.exports = { list, stats };
