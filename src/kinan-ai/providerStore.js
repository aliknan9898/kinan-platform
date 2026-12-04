'use strict';

const { randomUUID } = require('node:crypto');

class ProviderStore {
  constructor(pool) {
    this.pool = pool;
  }

  async transaction(work) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async candidates(provider) {
    const { rows } = await this.pool.query(
      `SELECT k.provider, k.scope_id, k.key_id, k.secret_ref, s.model, k.consecutive_failures,
              s.rate_failures AS scope_rate_failures
       FROM ai_quota_scopes s JOIN ai_provider_keys k USING (provider, scope_id)
       WHERE s.provider = $1 AND s.enabled AND s.free_only_verified AND k.enabled
       ORDER BY k.cooldown_until NULLS FIRST, k.consecutive_failures, k.scope_id, k.key_id`,
      [provider]
    );
    return rows;
  }

  async reserve(key, tokens) {
    return this.transaction(async (client) => {
      const identity = [key.provider, key.scope_id, key.key_id];
      const { rows: [scope] } = await client.query(
        `SELECT * FROM ai_quota_scopes WHERE provider = $1 AND scope_id = $2 FOR UPDATE`,
        identity.slice(0, 2)
      );
      if (!scope?.enabled || !scope.free_only_verified || scope.model !== key.model) return null;
      const { rows: [credential] } = await client.query(
        `SELECT * FROM ai_provider_keys
         WHERE provider = $1 AND scope_id = $2 AND key_id = $3 FOR UPDATE`, identity
      );
      if (!credential?.enabled || credential.secret_ref !== key.secret_ref) return null;
      // Use the database clock after locks are acquired. Every replica shares it.
      const { rows: [clock] } = await client.query('SELECT clock_timestamp() AS now');
      if (scope.cooldown_until > clock.now || credential.cooldown_until > clock.now) return null;
      const { rows: [usage] } = await client.query(
        `SELECT count(*) AS day_requests, COALESCE(sum(reserved_tokens), 0) AS day_tokens,
                count(*) FILTER (WHERE started_at > $3::timestamptz - INTERVAL '1 minute') AS minute_requests,
                COALESCE(sum(reserved_tokens) FILTER
                  (WHERE started_at > $3::timestamptz - INTERVAL '1 minute'), 0) AS minute_tokens
         FROM ai_provider_attempts WHERE provider = $1 AND scope_id = $2
           AND started_at > $3::timestamptz - INTERVAL '24 hours'`,
        [key.provider, key.scope_id, clock.now]
      );
      if (Number(usage.day_requests) >= scope.requests_per_day ||
          Number(usage.minute_requests) >= scope.requests_per_minute ||
          Number(usage.day_tokens) + tokens > scope.tokens_per_day ||
          Number(usage.minute_tokens) + tokens > scope.tokens_per_minute) return null;

      const id = randomUUID();
      await client.query(
        `INSERT INTO ai_provider_attempts
         (id, provider, scope_id, key_id, reserved_tokens, started_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, ...identity, tokens, clock.now]
      );
      await client.query(
        `INSERT INTO ai_provider_metrics (day,provider,scope_id,key_id,requests)
         VALUES (($1::timestamptz AT TIME ZONE 'UTC')::date,$2,$3,$4,1)
         ON CONFLICT (day,provider,scope_id,key_id) DO UPDATE
         SET requests = ai_provider_metrics.requests + 1`,
        [clock.now, ...identity]
      );
      return id;
    });
  }

  async finish(id, { outcome, duration, cooldownMs }) {
    return this.transaction(async (client) => {
      const { rows: [attempt] } = await client.query(
        `UPDATE ai_provider_attempts SET outcome = $2, duration_ms = $3
         WHERE id = $1 AND outcome = 'reserved'
         RETURNING provider, scope_id, key_id, started_at`, [id, outcome, duration]
      );
      if (!attempt) return;
      const { provider, scope_id: scope, key_id: key, started_at: started } = attempt;
      if (outcome === 'rate_limit') {
        await client.query(
          `UPDATE ai_quota_scopes SET rate_failures = LEAST(rate_failures + 1, 16),
             cooldown_until = GREATEST(cooldown_until,
             clock_timestamp() + $3::integer * INTERVAL '1 millisecond')
           WHERE provider = $1 AND scope_id = $2`, [provider, scope, cooldownMs]
        );
      }
      if (outcome === 'transient' || outcome === 'unavailable') {
        await client.query(
          `UPDATE ai_provider_keys SET consecutive_failures = LEAST(consecutive_failures + 1, 16),
             cooldown_until = GREATEST(cooldown_until,
               clock_timestamp() + $4::integer * INTERVAL '1 millisecond')
           WHERE provider = $1 AND scope_id = $2 AND key_id = $3`, [provider, scope, key, cooldownMs]
        );
      }
      if (outcome === 'success') {
        await client.query(`UPDATE ai_quota_scopes SET rate_failures = 0
          WHERE provider = $1 AND scope_id = $2
          AND (cooldown_until IS NULL OR cooldown_until <= clock_timestamp())`, [provider, scope]);
        await client.query(`UPDATE ai_provider_keys SET consecutive_failures = 0
          WHERE provider = $1 AND scope_id = $2 AND key_id = $3
          AND (cooldown_until IS NULL OR cooldown_until <= clock_timestamp())`, [provider, scope, key]);
      }
      await client.query(
        `UPDATE ai_provider_metrics SET completed = completed + 1,
           succeeded = succeeded + $5, rate_limited = rate_limited + $6,
           failed = failed + $7, total_duration_ms = total_duration_ms + $8
         WHERE day = ($1::timestamptz AT TIME ZONE 'UTC')::date
         AND provider = $2 AND scope_id = $3 AND key_id = $4`,
        [started, provider, scope, key, Number(outcome === 'success'),
          Number(outcome === 'rate_limit'), Number(!['success', 'rate_limit'].includes(outcome)), duration]
      );
    });
  }
}

module.exports = { ProviderStore };
