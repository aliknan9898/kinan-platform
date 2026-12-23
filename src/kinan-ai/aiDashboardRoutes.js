'use strict';

const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { ProviderStore } = require('./providerStore');

const PREFIX = '/api/admin/kinan-ai';
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const STATUSES = new Set(['pending_ai','processing','approved','needs_review','failed','published']);
const asset = (name) => readFile(join(__dirname, 'ui', name));

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}
function requireValue(value, status, code) {
  if (!value) throw new HttpError(status, code);
}
function send(res, status, data, mime = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"
  });
  res.end(mime.startsWith('application/json') ? JSON.stringify(data) : data);
}
async function body(req) {
  requireValue(req.headers['content-type']?.split(';')[0] === 'application/json', 415, 'JSON_REQUIRED');
  let size = 0;
  let exceeded = false;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    exceeded ||= size > 20000;
    if (!exceeded) chunks.push(chunk);
  }
  requireValue(!exceeded, 413, 'REQUEST_TOO_LARGE');
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new HttpError(400, 'INVALID_JSON');
  }
}
async function audit(client, actor, kind, details) {
  await client.query('INSERT INTO ai_dashboard_events (actor,kind,details) VALUES ($1,$2,$3::jsonb)',
    [actor, kind, JSON.stringify(details)]);
}
async function jobAudit(client, id, actor, kind) {
  await client.query('INSERT INTO ai_job_events (job_id,actor,kind) VALUES ($1,$2,$3)', [id, actor, kind]);
}
function editable(payload, edits) {
  const clean = (key, max) => {
    const value = edits[key];
    requireValue(typeof value === 'string' && value.trim() && value.length <= max && !/[<>]/.test(value), 400, 'INVALID_COPY');
    return value.trim();
  };
  return { ...payload,
    title: { ...payload.title, en: clean('title_en', 160), ar: clean('title_ar', 160) },
    description: { en: [clean('description_en', 2400)], ar: [clean('description_ar', 2400)] },
    reviewed_copy: true
  };
}

function createAiDashboardRoutes({ pool, authorize, origin, secrets, publishListing }) {
  const expectedOrigin = new URL(origin).origin;
  const store = new ProviderStore(pool);
  const capabilities = { read: 'ai:read', review: 'ai:review', manage: 'ai:manage', publish: 'ai:publish' };
  const views = {
    '/control': ['index.html', 'text/html; charset=utf-8'],
    '/control.js': ['control.js', 'text/javascript; charset=utf-8'],
    '/control.css': ['control.css', 'text/css; charset=utf-8']
  };
  const query = async (sql, params = []) => (await pool.query(sql, params)).rows;

  async function jobAction(id, action, actor, input) {
    return store.transaction(async (client) => {
      const { rows: [job] } = await client.query('SELECT * FROM ai_processing_jobs WHERE id=$1 FOR UPDATE', [id]);
      requireValue(job, 404, 'JOB_NOT_FOUND');
      requireValue(typeof input.revision === 'string' && input.revision === String(job.revision), 409, 'JOB_CHANGED');
      let status = job.status;
      let review = job.review_payload;
      let draft = job.processed_payload;
      requireValue(!['processing', 'published'].includes(status), 409, 'JOB_LOCKED');
      if (action === 'edit') {
        requireValue(draft, 409, 'NO_DRAFT');
        review = editable(draft, input);
        status = 'needs_review';
      } else if (action === 'reprocess') {
        status = 'pending_ai';
        review = null;
        draft = null;
        await client.query('DELETE FROM ai_job_images WHERE job_id=$1', [id]);
      } else {
        requireValue(draft && ['approved','needs_review'].includes(status), 409, 'NO_REVIEWABLE_DRAFT');
        requireValue(!job.flags.some((entry) => entry.severity === 'critical'), 409, 'CRITICAL_FLAGS');
        const candidate = review ?? draft;
        requireValue(candidate.category_id && candidate.source_image_ids?.length &&
          candidate.title?.en?.trim() && candidate.title?.ar?.trim() &&
          candidate.description?.en?.some((part) => part.trim()) &&
          candidate.description?.ar?.some((part) => part.trim()), 409, 'DRAFT_INCOMPLETE');
        if (action === 'approve') {
          status = 'approved';
        } else {
          const { rows: [rules] } = await client.query('SELECT publish_enabled FROM ai_rules_config WHERE active FOR SHARE');
          requireValue(rules?.publish_enabled && typeof publishListing === 'function', 409, 'PUBLICATION_DISABLED');
          requireValue(status === 'approved', 409, 'APPROVAL_REQUIRED');
          // This adapter verifies the source fingerprint and writes with this exact SQL client.
          const published = await publishListing(client, { job, payload: review ?? draft, actor });
          requireValue(published === true, 409, 'PUBLICATION_NOT_CONFIRMED');
          status = 'published';
        }
      }
      const { rows: [saved] } = await client.query(
        `UPDATE ai_processing_jobs SET status=$2,review_payload=$3::jsonb,processed_payload=$4::jsonb,
           attempts=CASE WHEN $2='pending_ai' THEN 0 ELSE attempts END,
           flags=CASE WHEN $2='pending_ai' THEN '[]'::jsonb ELSE flags END,
           quality_score=CASE WHEN $2='pending_ai' THEN NULL ELSE quality_score END,
           provider_used=CASE WHEN $2='pending_ai' THEN NULL ELSE provider_used END,
           duration_ms=CASE WHEN $2='pending_ai' THEN NULL ELSE duration_ms END,
           error_message=CASE WHEN $2='pending_ai' THEN NULL ELSE error_message END,
           next_run_at=clock_timestamp(),updated_at=clock_timestamp(),revision=revision+1
         WHERE id=$1 RETURNING id,status,revision::text`,
        [id, status, review ? JSON.stringify(review) : null, draft ? JSON.stringify(draft) : null]);
      await jobAudit(client, id, actor, action);
      return saved;
    });
  }

  async function batchAction(id, action, actor) {
    await store.transaction(async (client) => {
      const { rows: [batch] } = await client.query(
        `UPDATE ai_processing_batches SET paused=CASE WHEN $2='retry' THEN paused ELSE ($2='pause') END,
           updated_at=clock_timestamp() WHERE id=$1 RETURNING id`, [id, action]);
      requireValue(batch, 404, 'BATCH_NOT_FOUND');
      if (action === 'retry') {
        await client.query(`WITH retried AS (
          UPDATE ai_processing_jobs SET status='pending_ai',attempts=0,error_message=NULL,
             next_run_at=clock_timestamp(),updated_at=clock_timestamp(),revision=revision+1
          WHERE batch_id=$1 AND status='failed' RETURNING id
        ) INSERT INTO ai_job_events (job_id,kind,actor)
          SELECT id,'retry_failed',$2 FROM retried`, [id, actor]);
      }
      await audit(client, actor, `batch_${action}`, { batch_id: id });
    });
    return { ok: true };
  }

  async function changeRules(input, actor) {
    requireValue(Array.isArray(input.blocked_terms) && input.blocked_terms.length <= 200 &&
      input.blocked_terms.every((term) => typeof term === 'string' && term.trim() && term.length <= 120) &&
      Number.isInteger(input.approval_threshold) && input.approval_threshold >= 85 && input.approval_threshold <= 100 &&
      typeof input.prompt_instructions === 'string' && input.prompt_instructions.length <= 4000 &&
      typeof input.auto_approve === 'boolean' && typeof input.version === 'string', 400, 'INVALID_RULES');
    return store.transaction(async (client) => {
      const { rowCount } = await client.query('UPDATE ai_rules_config SET active=false WHERE active AND version::text=$1',
        [input.version]);
      requireValue(rowCount, 409, 'RULES_CHANGED');
      const { rows: [saved] } = await client.query(
        `INSERT INTO ai_rules_config (active,blocked_terms,approval_threshold,prompt_instructions,auto_approve,publish_enabled,updated_by)
         SELECT true,$2::jsonb,$3,$4,$5,publish_enabled,$6 FROM ai_rules_config WHERE version::text=$1
         RETURNING version::text`,
        [input.version, JSON.stringify(input.blocked_terms), input.approval_threshold,
          input.prompt_instructions, input.auto_approve, actor]);
      await audit(client, actor, 'rules_updated', saved);
      return saved;
    });
  }

  async function rotate(input, actor) {
    requireValue(secrets, 409, 'KEY_ROTATION_UNAVAILABLE');
    requireValue(['gemini','groq'].includes(input.provider) && typeof input.scope_id === 'string' &&
      input.scope_id.length <= 120 && typeof input.key_id === 'string' && input.key_id.length <= 120 &&
      typeof input.value === 'string' && /^[!-~]{12,512}$/.test(input.value), 400, 'INVALID_KEY');
    await store.transaction(async (client) => {
      const { rows: [scope] } = await client.query('SELECT provider FROM ai_quota_scopes WHERE provider=$1 AND scope_id=$2 FOR UPDATE',
        [input.provider, input.scope_id]);
      requireValue(scope, 404, 'SCOPE_NOT_FOUND');
      const args = [input.provider, input.scope_id, input.key_id];
      const { rows: [key] } = await client.query(
        `UPDATE ai_provider_keys SET cooldown_until=NULL, consecutive_failures=0
         WHERE provider=$1 AND scope_id=$2 AND key_id=$3 RETURNING secret_ref`, args);
      requireValue(key, 404, 'KEY_NOT_FOUND');
      await secrets.rotate(client, key.secret_ref, input.value);
      await audit(client, actor, 'key_rotated', { provider: input.provider, scope_id: input.scope_id, key_id: input.key_id });
    });
    return { ok: true };
  }

  async function read(path, queryString) {
    if (path === '/overview') {
      const [counts, speed, quotas, metrics] = await Promise.all([
        query('SELECT status,count(*)::integer AS count FROM ai_processing_jobs GROUP BY status'),
        query('SELECT round(avg(duration_ms))::integer AS average_ms FROM ai_processing_jobs WHERE updated_at > now()-INTERVAL \'24 hours\''),
        query(`SELECT s.provider,s.scope_id,s.model,s.enabled,s.requests_per_day,s.tokens_per_day,
            count(a.id)::integer AS used, COALESCE(sum(a.reserved_tokens),0)::text AS tokens_used
          FROM ai_quota_scopes s LEFT JOIN ai_provider_attempts a
            ON a.provider=s.provider AND a.scope_id=s.scope_id AND a.started_at>now()-INTERVAL '24 hours'
          GROUP BY s.provider,s.scope_id ORDER BY s.provider,s.scope_id`),
        query(`SELECT provider,scope_id,key_id,requests::text,succeeded::text,rate_limited::text,failed::text,
            round(total_duration_ms::numeric/NULLIF(completed,0))::integer AS average_ms
          FROM ai_provider_metrics WHERE day=(now() AT TIME ZONE 'UTC')::date ORDER BY provider,scope_id,key_id`)
      ]);
      return { counts, average_ms: speed[0].average_ms, quotas, metrics };
    }
    if (path === '/batches') return query(`SELECT b.id,b.paused,b.created_at,count(j.id)::integer AS total,
      count(j.id) FILTER (WHERE j.status IN ('approved','needs_review','failed','published'))::integer AS completed
      FROM ai_processing_batches b LEFT JOIN ai_processing_jobs j ON j.batch_id=b.id
      GROUP BY b.id ORDER BY b.created_at DESC LIMIT 100`);
    if (path === '/jobs') {
      const status = queryString.get('status');
      requireValue(!status || STATUSES.has(status), 400, 'INVALID_STATUS');
      return query(`SELECT id,product_id,status,quality_score,updated_at FROM ai_processing_jobs
        WHERE ($1::text IS NULL OR status=$1) ORDER BY updated_at DESC,id LIMIT 100`, [status]);
    }
    if (path === '/audit') {
      const filter = queryString.get('kind') || null;
      requireValue(!filter || /^[\w-]{1,80}$/.test(filter), 400, 'INVALID_FILTER');
      return query(`SELECT * FROM (
        SELECT created_at,kind,actor,job_id::text AS job_id,details FROM ai_job_events
        UNION ALL SELECT created_at,kind,actor,NULL,details FROM ai_dashboard_events
        ) a WHERE ($1::text IS NULL OR kind=$1 OR details->>'code'=$1
          OR COALESCE(details->'flags','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('code',$1::text)))
        ORDER BY created_at DESC LIMIT 150`, [filter]);
    }
    if (path === '/rules') return (await query('SELECT * FROM ai_rules_config WHERE active'))[0] ?? null;
    if (path === '/keys') return query(`SELECT provider,scope_id,key_id,enabled,cooldown_until
      FROM ai_provider_keys ORDER BY provider,scope_id,key_id LIMIT 100`);
    const match = /^\/jobs\/([^/]+)$/.exec(path);
    if (!match) throw new HttpError(404, 'NOT_FOUND');
    requireValue(UUID.test(match[1]), 400, 'INVALID_ID');
    const [job] = await query('SELECT * FROM ai_processing_jobs WHERE id=$1', [match[1]]);
    requireValue(job, 404, 'JOB_NOT_FOUND');
    const images = await query('SELECT image_id FROM ai_job_images WHERE job_id=$1 ORDER BY image_id', [job.id]);
    delete job.lease_token;
    return { ...job, images };
  }

  return async function handle(req, res) {
    if (!req.url?.startsWith(PREFIX + '/')) return false;
    try {
      const url = new URL(req.url, expectedOrigin);
      const path = url.pathname.slice(PREFIX.length);
      const write = req.method === 'POST';
      requireValue(write || req.method === 'GET', 405, 'METHOD_NOT_ALLOWED');
      if (write) requireValue(req.headers.origin === expectedOrigin, 403, 'ORIGIN_MISMATCH');
      const admin = path === '/rules' || path === '/keys' || path === '/keys/rotate';
      const capability = admin ? capabilities.manage : path.endsWith('/publish') ? capabilities.publish
        : write ? capabilities.review : capabilities.read;
      const actor = await authorize(req, capability);
      requireValue(typeof actor?.id === 'string' && actor.id, 403, 'FORBIDDEN');
      if (!write && Object.hasOwn(views, path)) {
        const [file, mime] = views[path];
        send(res, 200, await asset(file), mime);
        return true;
      }
      const image = /^\/jobs\/([^/]+)\/images\/([\w.:-]+)$/.exec(path);
      if (!write && image) {
        requireValue(UUID.test(image[1]), 400, 'INVALID_ID');
        const [row] = await query('SELECT webp FROM ai_job_images WHERE job_id=$1 AND image_id=$2', image.slice(1));
        requireValue(row, 404, 'IMAGE_NOT_FOUND');
        send(res, 200, row.webp, 'image/webp');
        return true;
      }
      let result;
      if (!write) result = await read(path, url.searchParams);
      else {
        const input = await body(req);
        const job = /^\/jobs\/([^/]+)\/(edit|approve|publish|reprocess)$/.exec(path);
        const batch = /^\/batches\/([^/]+)\/(pause|resume|retry)$/.exec(path);
        if (job || batch) requireValue(UUID.test((job ?? batch)[1]), 400, 'INVALID_ID');
        if (job) result = await jobAction(job[1], job[2], actor.id, input);
        else if (batch) result = await batchAction(batch[1], batch[2], actor.id);
        else if (path === '/rules') result = await changeRules(input, actor.id);
        else if (path === '/keys/rotate') result = await rotate(input, actor.id);
        else throw new HttpError(404, 'NOT_FOUND');
      }
      send(res, 200, result);
    } catch (error) {
      send(res, error instanceof HttpError ? error.status : 500,
        { error: error instanceof HttpError ? error.message : 'SERVER_ERROR' });
    }
    return true;
  };
}

module.exports = { createAiDashboardRoutes, PREFIX };
