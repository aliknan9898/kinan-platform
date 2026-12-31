// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Document store with a synchronous, in-memory API (every service uses it synchronously).
 *  - DATABASE_URL set → PostgreSQL is the source of truth: everything is loaded at start-up,
 *    and every change is written to table kinan_docs in the background (write-behind, in order).
 *    Several processes may share it (a deploy runs the old and the new server together for some minutes): each tells the
 *    others what it saved (src/dbListener.js), and a write never replaces a version it has not seen (see flush()).
 *  - Otherwise → one JSON file per collection in DATA_DIR (local development and tests).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { config } = require('./config');
const { mergeDocs } = require('./dbMerge');
const listener = require('./dbListener');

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

// ---- revisions: which saved version of each document this process has ----
// PostgreSQL's own xmin (the transaction that wrote the row) changes with every write, whoever made it, so the table needs
// no extra column and writes of an older release are noticed too.
const revs = new Map(); // coll → Map(id → xmin)
const revOf = (coll, id) => revs.get(coll)?.get(id);
function setRev(coll, id, rev) {
  if (rev === undefined || rev === null) { revs.get(coll)?.delete(id); return; }
  if (!revs.has(coll)) revs.set(coll, new Map());
  revs.get(coll).set(id, Number(rev));
}
const keyOf = (coll, id) => `${coll}\u0000${id}`;
const bump = (coll) => { versions[coll] = version(coll) + 1; };
/** Put a document read from PostgreSQL into the cache (in place: callers may hold the array). Lists stay in created_at order. */
function place(coll, doc, index = load(coll).findIndex((d) => d.id === doc.id)) {
  const list = load(coll);
  if (index >= 0) { list[index] = doc; return; }
  let at = list.length;
  while (at > 0 && (list[at - 1].created_at || 0) > (doc.created_at || 0)) at -= 1;
  list.splice(at, 0, doc);
}
function drop(coll, id) { const list = load(coll); const i = list.findIndex((d) => d.id === id); if (i >= 0) list.splice(i, 1); }

// ---- write-behind queue (PostgreSQL) ----
const pending = new Map(); // key → { coll, id, base } ; latest state is read from the cache at flush time. base: the document before the first unsaved change
let inflight = new Set(); // keys being written now
let flushing = null; let timer = null; let failures = 0;
function schedule() { if (!timer && !flushing) timer = setTimeout(() => { timer = null; flush().catch(() => {}); }, 15); }

/** Write one document. Another process saved it since this one last saw it → merge both changes instead of replacing theirs. */
async function writeDoc(q, { coll, id, base }, doc) {
  const rev = revOf(coll, id);
  const saved = rev === undefined
    ? await q('INSERT INTO kinan_docs (coll, id, doc, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (coll, id) DO NOTHING RETURNING xmin::text AS rev', [coll, id, jsonForPg(doc)])
    : await q('UPDATE kinan_docs SET doc = $3, updated_at = now() WHERE coll = $1 AND id = $2 AND xmin::text = $4 RETURNING xmin::text AS rev', [coll, id, jsonForPg(doc), String(rev)]);
  if (saved.rowCount !== 0) return { coll, id, rev: saved.rows?.[0]?.rev };
  const { rows: [row] } = await q('SELECT doc FROM kinan_docs WHERE coll = $1 AND id = $2 FOR UPDATE', [coll, id]);
  if (!row) {
    if (rev === undefined) throw new Error(`${coll} document changed while it was written`); // retried
    return { coll, id, gone: true }; // deleted by the other process: a late edit does not bring it back
  }
  const { doc: merged, conflicts } = mergeDocs(base && JSON.parse(jsonForPg(base)), JSON.parse(jsonForPg(doc)), row.doc);
  const { rows: [now] } = await q('UPDATE kinan_docs SET doc = $3, updated_at = now() WHERE coll = $1 AND id = $2 RETURNING xmin::text AS rev', [coll, id, jsonForPg(merged)]);
  return { coll, id, rev: now?.rev, written: doc, merged, conflicts };
}
/** After COMMIT: remember the new revisions and show merged documents to this process. */
function settle(result) {
  const { coll, id } = result; const key = keyOf(coll, id);
  setRev(coll, id, result.rev);
  if (result.gone) { drop(coll, id); pending.delete(key); bump(coll); console.warn(`[db] ${coll}/${id}: changed here, deleted by another process; deletion kept`); return; }
  if (!result.merged) return;
  const at = load(coll).findIndex((d) => d.id === id);
  if (at >= 0) {
    const current = load(coll)[at]; const newer = pending.get(key);
    // Changed again here while the merge was being saved: carry that newer change over to the merged document
    place(coll, current === result.written ? result.merged : mergeDocs(result.written, current, result.merged).doc, at);
    if (newer) newer.base = result.merged;
    bump(coll);
  }
  console.warn(`[db] ${coll}/${id}: merged with a change from another process${result.conflicts.length ? `; both changed ${result.conflicts.join(', ')} (last write kept)` : ''}`);
}
async function flush() {
  if (!pool) return;
  if (flushing) { await flushing; if (pending.size) return flush(); return; }
  flushing = (async () => {
    while (pending.size) {
      const batch = [...pending.values()]; inflight = new Set(pending.keys()); pending.clear();
      // One transaction per batch: a crash or a failed statement never leaves half of a change saved
      // (e.g. a seller's ledger line without the order marked paid). Pools without connect() (test doubles) write directly.
      let client; let failed;
      try {
        if (typeof pool.connect === 'function') client = await pool.connect();
        const q = (sql, params) => (client || pool).query(sql, params);
        if (client) await q('BEGIN');
        // Index only collections touched by this batch: avoid a full scan per document.
        const batchIndexes = new Map(); const results = [];
        for (const item of batch) {
          const { coll, id } = item;
          const indexed = batchIndexes.get(coll);
          if (!indexed || indexed.version !== version(coll)) {
            batchIndexes.set(coll, { version: version(coll), docs: new Map(load(coll).map((d) => [d.id, d])) });
          }
          const doc = batchIndexes.get(coll).docs.get(id);
          if (doc) results.push(await writeDoc(q, item, doc));
          else { await q('DELETE FROM kinan_docs WHERE coll = $1 AND id = $2', [coll, id]); results.push({ coll, id }); }
        }
        if (listening) for (const text of listener.payloads(INSTANCE, batch)) await q('SELECT pg_notify($1, $2)', [listener.CHANNEL, text]);
        if (client) await q('COMMIT');
        results.forEach(settle);
        failures = 0;
      } catch (e) {
        failed = e;
        if (client) await client.query('ROLLBACK').catch(() => {});
        for (const x of batch) { // preserve newer writes, but compare them with what was last saved
          const newer = pending.get(keyOf(x.coll, x.id));
          if (newer) newer.base = x.base; else pending.set(keyOf(x.coll, x.id), x);
        }
      } finally {
        inflight = new Set();
        if (client) client.release(failed && client._queryable === false ? failed : undefined); // a dead connection is not reused
      }
      if (failed) {
        failures += 1;
        console.error(`[db] write to PostgreSQL failed (${failures}): ${failed.message}`);
        await new Promise((r) => setTimeout(r, Math.min(30000, 500 * 2 ** failures)));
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

// ---- changes saved by other processes ----
const INSTANCE = crypto.randomBytes(6).toString('hex');
let listening = null; // the listener (src/dbListener.js) when this process shares its changes
const remote = new Map(); // key → { coll, id } still to be read again
let pulling = null; const catchUps = [];
function remoteChanged(coll, ids) {
  for (const id of ids) remote.set(keyOf(coll, id), { coll, id });
  pull();
}
const wait = (ms) => new Promise((r) => { setTimeout(r, ms).unref?.(); });
function pull() {
  if (!pool || pulling || !remote.size) return;
  pulling = (async () => {
    while (remote.size && listening) {
      const batch = [...remote.values()].slice(0, 500).map((x) => ({ ...x, seen: revOf(x.coll, x.id) }));
      for (const x of batch) remote.delete(keyOf(x.coll, x.id));
      const again = () => batch.forEach((x) => remote.set(keyOf(x.coll, x.id), { coll: x.coll, id: x.id }));
      let rows;
      try {
        ({ rows } = await pool.query('SELECT coll, id, doc, xmin::text AS rev FROM kinan_docs WHERE (coll, id) IN (SELECT * FROM unnest($1::text[], $2::text[]))', [batch.map((x) => x.coll), batch.map((x) => x.id)]));
      } catch (e) { again(); console.warn(`[db] reading another process's changes failed: ${e.message}`); await wait(1000); continue; }
      const found = new Map(rows.map((x) => [keyOf(x.coll, x.id), x]));
      const indexes = new Map(); let busy = false;
      for (const { coll, id, seen } of batch) {
        const key = keyOf(coll, id);
        if (!cache.has(coll)) continue; // not a collection of this release
        // Being written here right now, or written since this read: what was read may be the older version → read again
        if (inflight.has(key) || revOf(coll, id) !== seen) { remote.set(key, { coll, id }); busy = true; continue; }
        if (pending.has(key)) continue; // unsaved change here: its write notices the other version and merges both
        const row = found.get(key);
        if (!row) { if (seen !== undefined) { drop(coll, id); indexes.delete(coll); setRev(coll, id); bump(coll); } continue; }
        if (Number(row.rev) === seen) continue;
        if (!indexes.has(coll)) indexes.set(coll, new Map(load(coll).map((d, i) => [d.id, i])));
        const at = indexes.get(coll).get(id) ?? -1;
        place(coll, row.doc, at); if (at < 0) indexes.delete(coll); // positions moved
        setRev(coll, id, row.rev); bump(coll);
      }
      if (busy) await wait(25);
    }
  })().finally(() => { pulling = null; if (listening) pull(); });
}
/** Read again whatever was saved in the last `ms` by anyone: for changes nobody announced (an older release, a lost connection). */
async function catchUp(ms) {
  if (!pool || !listening) return;
  try {
    const { rows } = await pool.query("SELECT coll, id, xmin::text AS rev FROM kinan_docs WHERE updated_at > now() - $1 * interval '1 second'", [Math.ceil(ms / 1000) + 120]);
    for (const x of rows) if (cache.has(x.coll) && Number(x.rev) !== revOf(x.coll, x.id)) remote.set(keyOf(x.coll, x.id), { coll: x.coll, id: x.id });
    pull();
  } catch (e) { console.warn(`[db] catching up with other processes failed: ${e.message}`); }
}
/** A change counter per collection (caches of public lists use it to know when to refresh). */
const versions = {};
const version = (name) => versions[name] || 0;
function persist(name, docId, base) {
  versions[name] = (versions[name] || 0) + 1;
  if (pool) { const key = keyOf(name, docId); if (!pending.has(key)) pending.set(key, { coll: name, id: docId, base }); schedule(); return; }
  const f = file(name);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cache.get(name)), { mode: 0o600 });
  fs.renameSync(tmp, f);
}

/** Connect to PostgreSQL (when configured) and load everything into memory. Call before serving requests. */
async function init({ Pool, share = !Pool } = {}) {
  if (!config.databaseUrl) return { mode: 'json' };
  const PgPool = Pool || require('pg').Pool;
  const url = new URL(config.databaseUrl);
  const sslMode = url.searchParams.get('sslmode');
  // Never disable certificate validation. PostgreSQL internal/private endpoints may use plaintext.
  const external = /\.render\.com$/.test(url.hostname) || sslMode === 'require' || sslMode === 'verify-full' || sslMode === 'verify-ca';
  const connection = { connectionString: config.databaseUrl, ssl: external ? { rejectUnauthorized: true } : false, keepAlive: true };
  const candidate = new PgPool({ ...connection, max: 5 });
  // Without these handlers one dropped connection is an unhandled 'error' event, which ends the process and loses unsaved
  // changes. The pool replaces idle connections; a query in progress fails and flush() retries it.
  candidate.on?.('error', (e) => console.warn(`[db] idle PostgreSQL connection lost: ${e.message}`));
  candidate.on?.('connect', (client) => client.on('error', () => { /* reported by the query that failed, or by the pool */ }));
  // Listen before loading: a change saved while everything is being read is then read again afterwards
  const startedAt = Date.now();
  const shared = share ? listener.listen({
    createClient: () => new (require('pg').Client)({ ...connection, query_timeout: 10e3, connectionTimeoutMillis: 10e3 }),
    from: INSTANCE, onChange: remoteChanged, onReconnect: catchUp
  }) : null;
  let rows;
  try {
    if (shared) await shared.ready;
    await candidate.query('CREATE TABLE IF NOT EXISTS kinan_docs (coll text NOT NULL, id text NOT NULL, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (coll, id))');
    ({ rows } = await candidate.query('SELECT coll, doc, id, xmin::text AS rev FROM kinan_docs'));
  } catch (error) {
    if (shared) await shared.stop();
    // Do not leave a failed connection pool active or accept writes before startup succeeds.
    await candidate.end().catch(() => {});
    throw error;
  }
  pool = candidate; listening = shared;
  cache.clear(); revs.clear();
  for (const [name] of COLLECTIONS) cache.set(name, []);
  for (const r of rows) { const d = typeof r.doc === 'string' ? JSON.parse(r.doc) : r.doc; (cache.get(r.coll) || cache.set(r.coll, []).get(r.coll)).push(d); if (r.rev) setRev(r.coll, r.id, r.rev); }
  for (const list of cache.values()) list.sort((a, b) => (a.created_at || 0) - (b.created_at || 0));
  console.log(`[db] PostgreSQL connected — ${rows.length} records loaded`);
  // Changes announced during the load wait in `remote`. An older release announces nothing:
  // compare with the table now and while the previous server may still be running.
  if (shared) {
    await catchUp(Date.now() - startedAt); await pulling;
    for (const minutes of [1, 3, 6]) { const t = setTimeout(() => catchUp(Date.now() - startedAt), minutes * 60e3); t.unref?.(); catchUps.push(t); }
  }
  return { mode: 'postgres', records: rows.length };
}

async function close() {
  await flush();
  catchUps.forEach(clearTimeout);
  const shared = listening; listening = null;
  if (shared) await shared.stop();
  if (pool) await pool.end();
}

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
          'INSERT INTO kinan_docs (coll, id, doc, updated_at) VALUES ($1, $2, $3, now()) ON CONFLICT (coll, id) DO NOTHING RETURNING xmin::text AS rev',
          [name, next.id, jsonForPg(next)]
        );
        if (!result.rowCount) return null;
        if (!rows.some((d) => d.id === next.id)) rows.push(next); // catchUp() may have read it already
        setRev(name, next.id, result.rows?.[0]?.rev);
        bump(name);
        if (listening) for (const text of listener.payloads(INSTANCE, [{ coll: name, id: next.id }])) pool.query('SELECT pg_notify($1, $2)', [listener.CHANNEL, text]).catch((e) => console.warn(`[db] change notification failed: ${e.message}`));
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
      const before = list[i];
      const next = typeof patch === 'function' ? patch(clone(list[i])) : { ...list[i], ...patch };
      list[i] = { ...guard(next, list[i]), id: list[i].id, updated_at: Date.now() };
      persist(name, list[i].id, before); return clone(list[i]);
    },
    remove(key) {
      const list = load(name); const i = list.findIndex((d) => d.id === key);
      if (i >= 0) { const [before] = list.splice(i, 1); persist(name, key, before); }
    }
  };
}

/** Sign-in sessions, one-time tokens and received webhooks are not part of a backup. */
const NOT_BACKED_UP = new Set(['sessions', 'tokens', 'oauth_states', 'inbox']);
/**
 * What a backup contains at this moment, without copying the documents: { collection: [live documents] }. READ ONLY. A
 * change replaces a document instead of editing it, so the lists stay as they were at this moment while they are written out.
 */
function backupView() { return Object.fromEntries(COLLECTIONS.filter(([n]) => !NOT_BACKED_UP.has(n)).map(([n]) => [n, load(n).slice()])); }
/** The same as a full copy. Needs as much memory again as the whole store: small stores and tests only. */
function exportAll() { return clone(backupView()); }

module.exports = {
  id, init, flush, close, exportAll, backupView, version,
  get mode() { return pool ? 'postgres' : 'json'; },
  pgPool: () => pool, // for the scheduled-jobs lock (src/jobOwner.js); null in JSON mode
  pendingWrites: () => pending.size,
  ...Object.fromEntries(COLLECTIONS.map(([name, prefix]) => [name === 'oauth_states' ? 'oauthStates' : name, collection(name, prefix)])),
  _reset() { cache.clear(); }
};
