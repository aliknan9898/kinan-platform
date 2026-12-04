'use strict';

const { randomUUID, createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { ProviderStore } = require('./providerStore');

const MAX_ATTEMPTS = 5;
const LEASE_SECONDS = 90;

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

async function enqueue(pool, { batchId, productId, raw }) {
  if (typeof productId !== 'string' || !productId.trim() || productId.length > 200 ||
      !raw || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Invalid source product');
  const content = JSON.stringify(canonical(raw));
  if (Buffer.byteLength(content) > 96000) throw new RangeError('Source payload too large');
  const fingerprint = createHash('sha256').update(content).digest('hex');
  return new ProviderStore(pool).transaction(async (client) => {
    await client.query('INSERT INTO ai_processing_batches (id) VALUES ($1) ON CONFLICT DO NOTHING', [batchId]);
    const { rows: [job] } = await client.query(
      `INSERT INTO ai_processing_jobs (id,batch_id,product_id,source_fingerprint,rules_version,raw_payload)
       SELECT $1,$2,$3,$4,version,$5::jsonb FROM ai_rules_config WHERE active
       ON CONFLICT (batch_id,product_id,source_fingerprint,rules_version)
       DO UPDATE SET source_fingerprint = EXCLUDED.source_fingerprint RETURNING id,status,revision`,
      [randomUUID(), batchId, productId, fingerprint, content]);
    if (!job) throw new Error('No active AI rules');
    return job;
  });
}

function createQueueWorker({ pool, pipeline, concurrency = 2, reportError = () => {} }) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) throw new RangeError('Invalid concurrency');
  const store = new ProviderStore(pool);

  async function claim() {
    return store.transaction(async (client) => {
      const { rows: [batch] } = await client.query(
        `SELECT b.id FROM ai_processing_batches b WHERE NOT b.paused AND EXISTS (
          SELECT 1 FROM ai_processing_jobs j WHERE j.batch_id=b.id AND
          ((j.status='pending_ai' AND j.next_run_at<=clock_timestamp()) OR
           (j.status='processing' AND j.lease_expires_at<=clock_timestamp()))
        ) ORDER BY b.created_at,b.id LIMIT 1 FOR SHARE OF b SKIP LOCKED`);
      if (!batch) return null;
      const { rows: [job] } = await client.query(
        `WITH candidate AS (
          SELECT j.id FROM ai_processing_jobs j
          WHERE j.batch_id=$4 AND (
            (j.status = 'pending_ai' AND j.next_run_at <= clock_timestamp()) OR
            (j.status = 'processing' AND j.lease_expires_at <= clock_timestamp())
          )
          ORDER BY j.next_run_at, j.id
          LIMIT 1 FOR UPDATE OF j SKIP LOCKED
        )
        UPDATE ai_processing_jobs j SET
          status = CASE WHEN j.attempts >= $3 THEN 'failed' ELSE 'processing' END,
          lease_token = CASE WHEN j.attempts < $3 THEN $1::uuid END,
          lease_expires_at = CASE WHEN j.attempts < $3 THEN clock_timestamp() + $2::integer * INTERVAL '1 second' END,
          error_message = CASE WHEN j.attempts >= $3 THEN 'LEASE_ATTEMPTS_EXHAUSTED' END,
          attempts = CASE WHEN j.attempts < $3 THEN j.attempts + 1 ELSE j.attempts END,
          revision = j.revision + 1, updated_at = clock_timestamp()
        FROM candidate WHERE j.id = candidate.id RETURNING j.*`,
        [randomUUID(), LEASE_SECONDS, MAX_ATTEMPTS, batch.id]);
      if (!job) return null;
      await client.query(
        'INSERT INTO ai_job_events (job_id,kind,actor) VALUES ($1,$2,\'worker\')',
        [job.id, job.status === 'failed' ? 'lease_attempts_exhausted' : 'claimed']);
      return job.status === 'processing' ? job : null;
    });
  }

  async function complete(job, result, duration) {
    return store.transaction(async (client) => {
      const { rowCount } = await client.query(
        `UPDATE ai_processing_jobs SET status=$3, processed_payload=$4::jsonb,
           quality_score=$5, flags=$6::jsonb, provider_used=$7, duration_ms=$8,
           error_message=$9, next_run_at=clock_timestamp()+$10::integer*INTERVAL '1 millisecond',
           attempts=attempts-$11, lease_token=NULL, lease_expires_at=NULL,
           revision=revision+1, updated_at=clock_timestamp()
         WHERE id=$1 AND lease_token=$2 AND lease_expires_at>clock_timestamp()`,
        [job.id, job.lease_token, result.status, result.payload ? JSON.stringify(result.payload) : null,
          result.score ?? null, JSON.stringify(result.flags ?? []), result.provider ?? null, duration,
          result.error ?? null, result.delay ?? 0, result.capacityWait ? 1 : 0]);
      if (!rowCount) return false;
      await client.query('DELETE FROM ai_job_images WHERE job_id=$1', [job.id]);
      for (const image of result.images ?? []) {
        await client.query('INSERT INTO ai_job_images (job_id,image_id,webp) VALUES ($1,$2,$3)',
          [job.id, image.id, image.data]);
      }
      await client.query(
        'INSERT INTO ai_job_events (job_id,kind,actor,details) VALUES ($1,$2,\'worker\',$3::jsonb)',
        [job.id, result.status, JSON.stringify({ code: result.error, flags: result.flags ?? [] })]);
      return true;
    });
  }

  function failure(error, job) {
    const code = /^AI_[A-Z_]{1,60}$/.test(error?.code ?? '') ? error.code : 'PROCESSING_ERROR';
    const capacityWait = code === 'AI_NO_CAPACITY';
    if (error?.retryable === false) {
      return { status: 'needs_review', error: code, flags: [{ code, severity: 'warning' }] };
    }
    const eligible = capacityWait || job.attempts < MAX_ATTEMPTS;
    const backoff = Math.min(86400000, Math.max(Number(error?.retryAfterMs) || 0, 1000 * 2 ** job.attempts));
    return { status: eligible ? 'pending_ai' : 'failed', error: code, capacityWait, delay: eligible ? backoff : 0 };
  }

  async function runJob(job, signal) {
    const controller = new AbortController();
    const active = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
    let renewing;
    const timer = setInterval(() => {
      if (renewing) return;
      renewing = pool.query(`UPDATE ai_processing_jobs
        SET lease_expires_at=clock_timestamp()+$3::integer*INTERVAL '1 second'
        WHERE id=$1 AND lease_token=$2 AND lease_expires_at>clock_timestamp()`,
      [job.id, job.lease_token, LEASE_SECONDS])
        .then(({ rowCount }) => { if (!rowCount) controller.abort(); })
        .catch(() => { controller.abort(); })
        .finally(() => { renewing = undefined; });
    }, 25000);
    const started = Date.now();
    try {
      let result;
      try {
        const { rows: [rules] } = await pool.query('SELECT * FROM ai_rules_config WHERE version=$1', [job.rules_version]);
        result = await pipeline(job, rules, active);
      } catch (error) {
        result = failure(error, job);
      }
      if (!active.aborted) await complete(job, result, Math.max(0, Date.now() - started));
    } finally {
      clearInterval(timer);
      await renewing;
    }
  }

  async function run(signal) {
    async function consume() {
      while (!signal?.aborted) {
        try {
          const job = await claim();
          if (job) {
            await runJob(job, signal);
            continue;
          }
        } catch {
          reportError('AI_WORKER_LOOP_FAILED');
        }
        await delay(800, undefined, { signal }).catch((error) => {
          if (error.name !== 'AbortError') throw error;
        });
      }
    }
    await Promise.all(Array.from({ length: concurrency }, consume));
  }
  return { run };
}

module.exports = { createQueueWorker, enqueue };
