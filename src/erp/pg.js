// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* PostgreSQL access for the ERP / logistics tables (src/erp/migrations). Like the partner tables, these need real
   transactions and constraints, so they never use the in-memory document store.
   OFF until the owner sets ERP_ENABLED=1: only then are migrations applied, once per process, under an advisory lock.
   Each migration file runs whole in one transaction and is recorded with its SHA-256 in erp_schema_migrations;
   a file that changed after it was applied stops start-up instead of being silently re-run. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, 'migrations');
const LOCK_KEY = 1163023696; // "ERPP"
let override = null; let ready = null;

const enabled = () => process.env.ERP_ENABLED === '1';
function setPool(p) { override = p; ready = null; }
function pool() {
  const p = override || require('../db').pgPool();
  if (!p) throw Object.assign(new Error('ERP needs PostgreSQL (DATABASE_URL)'), { code: 'ERP_NO_DATABASE' });
  return p;
}

/** Forward migrations in order (001_…, 002_…). */
const migrations = () => fs.readdirSync(DIR).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.endsWith('.down.sql')).sort();
const checksum = (text) => crypto.createHash('sha256').update(text).digest('hex');

async function ensureSchema() {
  if (!enabled()) throw Object.assign(new Error('ERP is disabled (set ERP_ENABLED=1 with owner approval)'), { code: 'ERP_DISABLED' });
  if (ready) return ready;
  ready = (async () => {
    const c = await pool().connect();
    try {
      await c.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
      try {
        const exists = (await c.query("SELECT to_regclass('erp_schema_migrations') IS NOT NULL AS ok")).rows[0].ok;
        const done = new Map(exists ? (await c.query('SELECT filename, checksum FROM erp_schema_migrations')).rows.map((r) => [r.filename, r.checksum]) : []);
        const applied = [];
        for (const file of migrations()) {
          const text = fs.readFileSync(path.join(DIR, file), 'utf8');
          const sum = checksum(text);
          if (done.has(file)) {
            if (done.get(file) !== sum) throw Object.assign(new Error(`ERP migration ${file} changed after it was applied; add a new migration instead`), { code: 'ERP_MIGRATION_CHANGED' });
            continue;
          }
          await c.query('BEGIN');
          try {
            await c.query(text); // simple-query protocol: the whole file, $$ blocks included
            await c.query('INSERT INTO erp_schema_migrations (filename, checksum) VALUES ($1, $2)', [file, sum]);
            await c.query('COMMIT');
          } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw Object.assign(e, { migration: file }); }
          applied.push(file);
        }
        if (applied.length) console.log(`[erp] migrations applied: ${applied.join(', ')}`);
        return { applied };
      } finally { await c.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {}); }
    } catch (e) { ready = null; throw e; } finally { c.release(); }
  })();
  return ready;
}

/** Run fn(client) inside BEGIN/COMMIT; ROLLBACK on any error. */
async function tx(fn, { isolation = 'READ COMMITTED' } = {}) {
  await ensureSchema();
  if (!['READ COMMITTED', 'REPEATABLE READ', 'SERIALIZABLE'].includes(isolation)) throw new RangeError('bad isolation level');
  const c = await pool().connect();
  try {
    await c.query(`BEGIN ISOLATION LEVEL ${isolation}`);
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

module.exports = { enabled, setPool, pool, ensureSchema, tx, migrations, checksum };
