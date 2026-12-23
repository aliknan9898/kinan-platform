// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Background jobs. Import, sync and AI clean-up call suppliers and AI services with limited quotas, so the API answers
   202 with a job id at once. Progress is saved after every item: after a crash a job goes on where it stopped. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const { ApiError, notFound, conflict } = require('../errors');

const MAX_OPEN = 20;
const view = (j) => ({ job_id: j.id, type: j.type, state: j.state, total: j.total, succeeded: j.succeeded, failed: j.failed, results: j.results, ...(j.error ? { error: j.error } : {}), created_at: j.created_at.toISOString(), finished_at: j.finished_at ? j.finished_at.toISOString() : null });

async function enqueue(ctx, type, items) {
  const open = (await pg.one(`SELECT count(*)::int AS n FROM api_jobs WHERE partner_id = $1 AND state IN ('queued','running')`, [ctx.partner.id])).n;
  if (open >= MAX_OPEN) throw conflict('TOO_MANY_JOBS', 'Too many jobs are waiting', `At most ${MAX_OPEN} at a time. Wait for some to finish.`);
  const j = await pg.one('INSERT INTO api_jobs (id, partner_id, env, type, input, total) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [kc.id('job'), ctx.partner.id, ctx.env, type, JSON.stringify(items), items.length]);
  if (process.env.NODE_ENV !== 'test') setImmediate(() => runDue().catch((e) => console.error('[public-api] jobs', e.message)));
  return view(j);
}
async function get(ctx, id) {
  const j = await pg.one('SELECT * FROM api_jobs WHERE id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env]);
  if (!j) throw notFound('Job'); return view(j);
}
/** Run waiting jobs one after another. Safe in several processes: a job is claimed with a lease that each item renews. */
async function runDue(max = 20) {
  const products = require('./products'); let ran = 0;
  const handler = { 'products.import': products.importItem, 'products.sync': products.syncItem, 'products.process': products.processItem };
  for (; ran < max; ran++) {
    const j = await pg.one(`UPDATE api_jobs SET state = 'running', attempts = attempts + 1, lease_until = now() + interval '5 minutes'
      WHERE id = (SELECT id FROM api_jobs WHERE state = 'queued' OR (state = 'running' AND lease_until < now()) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`);
    if (!j) break;
    if (j.attempts > 3) { await pg.q(`UPDATE api_jobs SET state = 'failed', error = 'Stopped after three interrupted attempts', finished_at = now() WHERE id = $1`, [j.id]); continue; }
    const ctx = await require('./keys').contextFor(j.partner_id, j.env);
    let lost = false;
    for (let i = j.results.length; i < j.input.length; i++) {
      let r;
      try { r = { ok: true, ...(await handler[j.type](ctx, j.input[i])) }; } catch (e) {
        if (!(e instanceof ApiError)) console.error('[public-api] job', j.id, e.message);
        r = { ok: false, code: e instanceof ApiError ? e.code : 'INTERNAL', message: e instanceof ApiError ? e.title : 'Internal error' };
        if (j.input[i].product_id) r.product_id = j.input[i].product_id;
      }
      // attempts guards against a second worker that took the job over after our lease ran out
      const u = await pg.q(`UPDATE api_jobs SET results = results || $2::jsonb, succeeded = succeeded + $3, failed = failed + $4, lease_until = now() + interval '5 minutes' WHERE id = $1 AND attempts = $5`,
        [j.id, JSON.stringify([{ index: i, ...r }]), r.ok ? 1 : 0, r.ok ? 0 : 1, j.attempts]);
      if (!u.rowCount) { lost = true; break; }
    }
    if (!lost) await pg.q(`UPDATE api_jobs SET state = 'done', finished_at = now(), lease_until = NULL WHERE id = $1 AND attempts = $2`, [j.id, j.attempts]);
  }
  return ran;
}
module.exports = { enqueue, get, runDue };
