// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Document store with a synchronous, in-memory API (every service uses it synchronously).
 *  - DATABASE_URL set → PostgreSQL is the source of truth: everything is loaded at start-up,
 *    and every change is written to table kinan_docs in the background (write-behind, in order).
 *  - Otherwise → one JSON file per collection in DATA_DIR (local development and tests).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { config } = require('./config');

const COLLECTIONS = [['users', 'usr'], ['sessions', 'ses'], ['sellers', 'sel'], ['listings', 'lst'], ['orders', 'ord'], ['parcels', 'pcl'],
  ['shipments', 'shp'], ['ledger', 'led'], ['inbox', 'msg'], ['oauth_states', 'st'], ['wallet', 'wal'], ['requests', 'req'], ['settings', 'set'],
  ['payouts', 'pay'], ['returns', 'ret'], ['tokens', 'tok'], ['mail', 'mail'],
  ['coupons', 'cpn'], ['reviews', 'rev'], ['wishlist', 'wsh'], ['carts', 'crt'], ['push_subs', 'psh'], ['messages', 'chat'], ['views', 'vw'], ['kyc_docs', 'kyc'], ['questions', 'qst'], ['giftcards', 'gc'], ['devices', 'dev'], ['media', 'med'], ['user_photos', 'uph'], ['product_review_feedback', 'prf'], ['audit', 'aud'], ['activity', 'act'], ['exceptions_meta', 'exm'],
  // delivery eligibility: one document per listing × destination country (services/eligibility.js)
  ['eligibility', 'elg'],
  // Libya market (services/libya.js)
  ['ly_offers', 'lyo'], ['ly_cities', 'lyc'], ['ly_locations', 'lyl'], ['ly_carriers', 'lycr'], ['ly_stock', 'lys'], ['ly_moves', 'lym'], ['ly_reservations', 'lyr'], ['ly_orders', 'lyord'], ['ly_inbound', 'lyp'], ['ly_cash', 'lyk'], ['ly_returns', 'lyt'],
  // Partner API (B2B): organisations, stores, hashed keys, projected state, change feed, synthetic sandbox catalogue
  ['partner_orgs', 'por'], ['partner_stores', 'pst'], ['partner_keys', 'pky'], ['partner_state', 'pps'], ['partner_changes', 'pch'], ['partner_sandbox', 'psb'],
  // Partner self-service: applications, one-time key links, the products a store picked
  ['partner_applications', 'pap'], ['partner_reveals', 'prv'], ['partner_selections', 'psl'],
  // Kinan Ship: price quotes kept 30 minutes so a booking pays exactly what was shown, and the bookings (src/ship/bookings.js)
  ['ship_quotes', 'shq'], ['ship_bookings', 'shb'],
  // Kinan Ship: carrier documents returned as files (DHL label and customs invoice PDFs), one record per document
  ['ship_docs', 'shd'],
  // Paid services on stored parcels (inspection, combining) and their photos (services/parcelCare.js)
  ['parcel_jobs', 'pjb'], ['parcel_photos', 'pph'],
  // KINAN Reels: each signed-in viewer's feed preferences (interests, learned taste, likes, "not interested")
  ['reel_prefs', 'rlp'],
  // KINAN Reels: how many times each product's reel was shared (likes and saves are counted from reel_prefs and wishlist)
  ['reel_counts', 'rlc'],
  // Shoppers following shops (services/follows.js)
  ['shop_follows', 'sfl'],
  // Admin operations centre: the notification feed and the task queue (services/adminNotifications.js, adminTasks.js)
  ['admin_notifications', 'ntf'], ['admin_tasks', 'tsk'],
  // Kinan Ship companies with a price list, and their lines (src/ship/companies.js); customers' plans to collect parcels in one box (services/collect.js)
  ['ship_companies', 'shc'], ['ship_lines', 'shl'], ['collect_plans', 'cpl'],
  // Every app's bell: personal notifications, messages written in Admin, and which of those each person has read (services/notificationCenter.js)
  ['user_notifications', 'unt'], ['broadcasts', 'bcs'], ['notification_state', 'nst']];

let pool = null;          // pg Pool when DATABASE_URL is used
const cache = new Map();

if (!config.databaseUrl) {
  try {
    fs.mkdirSync(config.dataDir, { recursive: true });
    fs.accessSync(config.dataDir, fs.constants.W_OK);
  } catch (e) {
    // Typical cause on Render: DATA_DIR=/var/data set without an attached disk (Free plan has no disks)
    console.error(`[db] DATA_DIR "${config.dataDir}" is not writable (${e.code || e.message}). ` +
      'Remove DATA_DIR from the environment, or attach a persistent disk mounted at that path.');
    process.exit(1);
  }
}

function file(name) { return path.join(config.dataDir, `${name}.json`); }
function load(name) {
  if (!cache.has(name)) {
    let v = [];
    if (!pool) {
      let text = null;
      try { text = fs.readFileSync(file(name), 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; /* new collection */ }
      // A damaged file is an error, not an empty collection: the next write would replace everything in it
      if (text !== null) { try { v = JSON.parse(text); } catch (e) { throw new Error(`[db] ${file(name)} is damaged (${e.message}); repair or move it, it was not changed`); } }
    }
    cache.set(name, v);
  }
  return cache.get(name);
}

/** A document as JSON text that PostgreSQL's jsonb accepts. jsonb refuses U+0000 and half of a surrogate pair (an emoji cut
    by slice(), or typed by a visitor); one refused document would fail its whole batch, retried forever, and nothing at all
    would be saved any more. JSON.stringify writes both as escapes: NUL is dropped, a lone half becomes U+FFFD. The first
    alternative steps over escaped backslashes, so the literal text \\u0000 is kept as typed. */
const jsonForPg = (doc) => JSON.stringify(doc).replace(/\\\\|\\u0000|\\ud[89a-f][0-9a-f]{2}/g, (m) => (m === '\\\\' ? m : m === '\\u0000' ? '' : '\ufffd'));

// ---- write-behind queue (PostgreSQL) ----
const pending = new Map(); // `${coll}\u0000${id}` → { coll, id } ; latest state is read from the cache at flush time
let flushing = null; let timer = null; let failures = 0;
function schedule() { if (!timer && !flushing) timer = setTimeout(() => { timer = null; flush().catch(() => {}); }, 15); }
async function flush() {
  if (!pool) return;
  if (flushing) { await flushing; if (pending.size) return flush(); return; }
  flushing = (async () => {
    while (pending.size) {
      const batch = [...pending.values()]; pending.clear();
      // One transaction per batch: a crash or a failed statement never leaves half of a change saved
      // (e.g. a seller's ledger line without the order marked paid). Pools without connect() (test doubles) write directly.
      let client;
      try {
        if (typeof pool.connect === 'function') client = await pool.connect();
        const q = (sql, params) => (client || pool).query(sql, params);
        if (client) await q('BEGIN');
        // Index only collections touched by this batch: avoid a full scan per document.
        const batchIndexes = new Map();
        for (const { coll, id } of batch) {
          const indexed = batchIndexes.get(coll);
          if (!indexed || indexed.version !== version(coll)) {
            batchIndexes.set(coll, { version: version(coll), docs: new Map(load(coll).map((d) => [d.id, d])) });
          }
          const doc = batchIndexes.get(coll).docs.get(id);
          if (doc) await q('INSERT INTO kinan_docs (coll, id, doc, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (coll, id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()', [coll, id, jsonForPg(doc)]);
          else await q('DELETE FROM kinan_docs WHERE coll = $1 AND id = $2', [coll, id]);
        }
        if (client) await q('COMMIT');
        failures = 0;
      } catch (e) {
        if (client) await client.query('ROLLBACK').catch(() => {});
        for (const x of batch) { const key = `${x.coll}\u0000${x.id}`; if (!pending.has(key)) pending.set(key, x); } // preserve newer writes
        failures += 1;
        console.error(`[db] write to PostgreSQL failed (${failures}): ${e.message}`);
        await new Promise((r) => setTimeout(r, Math.min(30000, 500 * 2 ** failures)));
      } finally {
        if (client) client.release();
      }
    }
  })();
  try { await flushing; } finally {
    flushing = null;
    // A write that landed after the loop's last pending check but before `flushing` was cleared was refused a timer by
    // schedule() (it saw a flush in progress). Pick it up now so it is not stranded until some unrelated later write.
    if (pending.size) schedule();
  }
}
/** A change counter per collection (caches of public lists use it to know when to refresh). */
const versions = {};
const version = (name) => versions[name] || 0;
function persist(name, docId) {
  versions[name] = (versions[name] || 0) + 1;
  if (pool) { pending.set(`${name}\u0000${docId}`, { coll: name, id: docId }); schedule(); return; }
  const f = file(name);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cache.get(name)), { mode: 0o600 });
  fs.renameSync(tmp, f);
}

/** Connect to PostgreSQL (when configured) and load everything into memory. Call before serving requests. */
async function init({ Pool } = {}) {
  if (!config.databaseUrl) return { mode: 'json' };
  const PgPool = Pool || require('pg').Pool;
  const url = new URL(config.databaseUrl);
  const sslMode = url.searchParams.get('sslmode');
  // Never disable certificate validation. PostgreSQL internal/private endpoints may use plaintext.
  const external = /\.render\.com$/.test(url.hostname) || sslMode === 'require' || sslMode === 'verify-full' || sslMode === 'verify-ca';
  const candidate = new PgPool({ connectionString: config.databaseUrl, ssl: external ? { rejectUnauthorized: true } : false, max: 5 });
  let rows;
  try {
    await candidate.query('CREATE TABLE IF NOT EXISTS kinan_docs (coll text NOT NULL, id text NOT NULL, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (coll, id))');
    ({ rows } = await candidate.query('SELECT coll, doc FROM kinan_docs'));
  } catch (error) {
    // Do not leave a failed connection pool active or accept writes before startup succeeds.
    await candidate.end().catch(() => {});
    throw error;
  }
  pool = candidate;
  cache.clear();
  for (const [name] of COLLECTIONS) cache.set(name, []);
  for (const r of rows) { const d = typeof r.doc === 'string' ? JSON.parse(r.doc) : r.doc; (cache.get(r.coll) || cache.set(r.coll, []).get(r.coll)).push(d); }
  for (const list of cache.values()) list.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
  console.log(`[db] PostgreSQL connected — ${rows.length} records loaded`);
  return { mode: 'postgres', records: rows.length };
}

async function close() { await flush(); if (pool) await pool.end(); }

const id = (prefix) => `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

function collection(name, prefix) {
  const guard = name === 'listings' ? require('./services/smartImportPolicy').gateListing : (doc) => doc;
  return {
    all: (pred) => clone(pred ? load(name).filter(pred) : load(name)),
    /** Like all(), without copying: the live documents. READ ONLY — never modify what this returns (hot read paths only). */
    peek: (pred) => (pred ? load(name).filter(pred) : load(name).slice()),
    get: (key) => clone(load(name).find((d) => d.id === key)),
    find: (pred) => clone(load(name).find(pred)),
    insert(doc) {
      const d = { id: doc.id || id(prefix), created_at: Date.now(), updated_at: Date.now(), ...doc };
      const next = guard(d);
      load(name).push(next); persist(name, next.id); return clone(next);
    },
    /** Insert a stable ID once, including across processes sharing PostgreSQL. */
    async insertOnce(doc) {
      const rows = load(name);
      if (rows.some((d) => d.id === doc.id)) return null;
      const next = guard({ created_at: Date.now(), updated_at: Date.now(), ...doc });
      if (pool) {
        const result = await pool.query(
          'INSERT INTO kinan_docs (coll, id, doc, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (coll, id) DO NOTHING',
          [name, next.id, jsonForPg(next)]
        );
        if (!result.rowCount) return null;
        rows.push(next);
        versions[name] = version(name) + 1;
      } else {
        rows.push(next);
        try { persist(name, next.id); } catch (error) {
          rows.pop();
          throw error;
        }
      }
      return clone(next);
    },
    // Refresh a cached record from a read of PostgreSQL without writing it back.
    refreshCached(key, doc) {
      const rows = load(name);
      const index = rows.findIndex((row) => row.id === key);
      if (index < 0) return;
      if (doc) rows[index] = doc;
      else rows.splice(index, 1);
    },
    update(key, patch) {
      const list = load(name);
      const i = list.findIndex((d) => d.id === key);
      if (i < 0) return null;
      const next = typeof patch === 'function' ? patch(clone(list[i])) : { ...list[i], ...patch };
      list[i] = { ...guard(next, list[i]), id: list[i].id, updated_at: Date.now() };
      persist(name, list[i].id); return clone(list[i]);
    },
    remove(key) {
      const list = load(name); const i = list.findIndex((d) => d.id === key);
      if (i >= 0) { list.splice(i, 1); persist(name, key); }
    }
  };
}

/** Everything except sign-in sessions and one-time tokens, for backups. */
function exportAll() {
  const skip = new Set(['sessions', 'tokens', 'oauth_states', 'inbox']);
  return Object.fromEntries(COLLECTIONS.filter(([n]) => !skip.has(n)).map(([n]) => [n, clone(load(n))]));
}

module.exports = {
  id, init, flush, close, exportAll, version,
  get mode() { return pool ? 'postgres' : 'json'; },
  pgPool: () => pool, // for the scheduled-jobs lock (src/jobOwner.js); null in JSON mode
  pendingWrites: () => pending.size,
  ...Object.fromEntries(COLLECTIONS.map(([name, prefix]) => [name === 'oauth_states' ? 'oauthStates' : name, collection(name, prefix)])),
  _reset() { cache.clear(); }
};
