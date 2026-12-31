// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* PostgreSQL access for the KINAN global core. OFF until the owner sets KINAN_GLOBAL_ENABLED=1: only then are the
   migrations applied, once per process, under an advisory lock. Each file runs whole in one transaction and is recorded
   with its SHA-256; a file that changed after it was applied is refused. It shares the app's pool and nothing else: it
   does not apply or need the partner, public API or ERP migrations. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIR = path.join(__dirname, 'migrations');
const LOCK_KEY = 1263948617; // "KVGI"
let override = null; let ready = null; let readyFor = null;

const enabled = () => process.env.KINAN_GLOBAL_ENABLED === '1';
/** Tests inject a pool; the app uses its own (DATABASE_URL). */
function setPool(p) { override = p; ready = null; }
const pool = () => override || require('../db').pgPool();
const migrations = () => fs.readdirSync(DIR).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.endsWith('.down.sql')).sort();

async function migrate(p) {
  const c = await p.connect();
  try {
    await c.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    try {
      await c.query('CREATE TABLE IF NOT EXISTS kg_schema_migrations (filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
      const done = new Map((await c.query('SELECT filename, checksum FROM kg_schema_migrations')).rows.map((r) => [r.filename, r.checksum]));
      for (const file of migrations()) {
        const text = fs.readFileSync(path.join(DIR, file), 'utf8');
        const sum = crypto.createHash('sha256').update(text).digest('hex');
        if (done.has(file)) {
          if (done.get(file) !== sum) throw new Error(`Global migration ${file} changed after it was applied; add a new migration instead`);
          continue;
        }
        await c.query('BEGIN');
        try {
          await c.query(text);
          await c.query('INSERT INTO kg_schema_migrations (filename, checksum) VALUES ($1, $2)', [file, sum]);
          await c.query('COMMIT');
        } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
      }
    } finally { await c.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {}); }
  } finally { c.release(); }
}

async function ensureSchema() {
  if (!enabled()) throw Object.assign(new Error('Not found'), { status: 404 });
  const p = pool();
  if (!p) throw Object.assign(new Error('This service needs its database'), { status: 503 });
  if (!ready || readyFor !== p) {
    readyFor = p;
    ready = migrate(p).catch((e) => { ready = null; throw e; });
  }
  return ready;
}
/** Run fn(client) in one transaction; any error undoes all of it. */
async function tx(fn) {
  await ensureSchema();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}
async function q(text, values) { await ensureSchema(); return pool().query(text, values); }
const one = async (text, values) => (await q(text, values)).rows[0] || null;

module.exports = { enabled, setPool, ensureSchema, tx, q, one, migrations, DIR };
