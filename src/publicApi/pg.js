// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* PostgreSQL access for the public API. It shares the partner engine's pool, transactions and tables (orders,
   webhooks), and adds its own migrations on top. OFF until the owner sets PUBLIC_API_ENABLED=1: only then are
   migrations applied, once per process, under an advisory lock. Each file runs whole in one transaction and is
   recorded with its SHA-256; a file that changed after it was applied is refused instead of silently re-run. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const partner = require('../partner/pg');

const DIR = path.join(__dirname, 'migrations');
const LOCK_KEY = 1263554881; // "KPA1"
let ready = null; let readyFor = null;

const enabled = () => process.env.PUBLIC_API_ENABLED === '1';
const migrations = () => fs.readdirSync(DIR).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.endsWith('.down.sql')).sort();

async function migrate(pool) {
  await partner.ensureSchema();
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    try {
      await c.query('CREATE TABLE IF NOT EXISTS api_schema_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
      const done = new Map((await c.query('SELECT filename, checksum FROM api_schema_migrations')).rows.map((r) => [r.filename, r.checksum]));
      for (const file of migrations()) {
        const text = fs.readFileSync(path.join(DIR, file), 'utf8');
        const sum = crypto.createHash('sha256').update(text).digest('hex');
        if (done.has(file)) {
          if (done.get(file) !== sum) throw new Error(`Public API migration ${file} changed after it was applied; add a new migration instead`);
          continue;
        }
        await c.query('BEGIN');
        try {
          await c.query(text);
          await c.query('INSERT INTO api_schema_migrations (filename, checksum) VALUES ($1, $2)', [file, sum]);
          await c.query('COMMIT');
        } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw Object.assign(e, { migration: file }); }
      }
    } finally { await c.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {}); }
  } finally { c.release(); }
}

async function ensureSchema() {
  if (!enabled()) throw new Error('The public API is disabled (PUBLIC_API_ENABLED)');
  const pool = partner.pool();
  if (!pool) throw Object.assign(new Error('The public API needs PostgreSQL (DATABASE_URL)'), { code: 'NO_DATABASE' });
  if (!ready || readyFor !== pool) {
    readyFor = pool;
    ready = migrate(pool).catch((e) => { ready = null; throw e; });
  }
  return ready;
}
async function tx(fn) { await ensureSchema(); return partner.tx(fn); }
async function q(text, values) { await ensureSchema(); return partner.pool().query(text, values); }
const one = async (text, values) => (await q(text, values)).rows[0] || null;

module.exports = { enabled, ensureSchema, tx, q, one, migrations, DIR };
