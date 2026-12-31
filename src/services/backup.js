// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Encrypted, portable backups of the whole database to a PRIVATE Cloudflare R2 bucket (default "kinan-backups").
 *
 * Format (portable, no Kinan code needed to read it): text lines, gzipped, then encrypted with AES-256-GCM:
 *     "KNB2" (4 bytes) | iv (12) | ciphertext | auth tag (16)
 *     first line { app, version: 2, at, counts }, then one line ["collection", document] each, last line { end: <documents> }
 * It is written and uploaded piece by piece: the store is hundreds of MB in memory, and a second copy of it could stop the
 * server. Backups made before ("KNB1" | iv | tag | ciphertext of one JSON document) can still be read.
 * The key is BACKUP_ENCRYPTION_KEY (32 random bytes, base64). Without the key a backup cannot be read, so the owner keeps
 * an offline copy of it (see docs/BACKUP_RESTORE.md). Identity-document photos are included: the copy is encrypted.
 *
 * Off until configured: BACKUP_ENCRYPTION_KEY + R2_ACCOUNT_ID + the R2 keys (BACKUP_R2_ACCESS_KEY_ID /
 * BACKUP_R2_SECRET_ACCESS_KEY, or the shared R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY) + BACKUP_R2_BUCKET (default kinan-backups).
 * Retention: every daily backup for BACKUP_KEEP_DAYS (30), then the first backup of each month for BACKUP_KEEP_MONTHS (12).
 * Product photos are not in the backup: they live in their own R2 bucket (R2_BUCKET); the backup keeps the link map (media).
 */
const crypto = require('crypto');
const zlib = require('zlib');
const { Readable, pipeline } = require('stream');
const { setImmediate: breathe } = require('timers/promises');
const db = require('../db');

const MAGIC = Buffer.from('KNB1');
const MAGIC2 = Buffer.from('KNB2');
const TEXT_CHUNK = 256 * 1024; // text prepared at a time, then other requests get their turn
const PART = 8 * 1024 * 1024; // upload part; R2 needs at least 5 MB, all the same size except the last
const PREFIX = 'db/';

function cfg(env = process.env) {
  const t = (k) => String(env[k] || '').trim();
  return {
    account: t('R2_ACCOUNT_ID'), keyId: t('BACKUP_R2_ACCESS_KEY_ID') || t('R2_ACCESS_KEY_ID'), secret: t('BACKUP_R2_SECRET_ACCESS_KEY') || t('R2_SECRET_ACCESS_KEY'),
    bucket: t('BACKUP_R2_BUCKET') || 'kinan-backups', key: t('BACKUP_ENCRYPTION_KEY'),
    keepDays: Number(env.BACKUP_KEEP_DAYS) > 0 ? Number(env.BACKUP_KEEP_DAYS) : 30, keepMonths: Number(env.BACKUP_KEEP_MONTHS) > 0 ? Number(env.BACKUP_KEEP_MONTHS) : 12
  };
}
function keyBytes(b64) {
  const k = Buffer.from(String(b64 || ''), 'base64');
  if (k.length !== 32) throw new Error('BACKUP_ENCRYPTION_KEY must be 32 random bytes in base64 (e.g. `openssl rand -base64 32`)');
  return k;
}
const enabled = (env = process.env) => { const c = cfg(env); try { keyBytes(c.key); } catch { return false; } return Boolean(c.account && c.keyId && c.secret && c.bucket); };

// ---------- format ----------
function snapshot() {
  return { app: 'kinan', version: 1, at: new Date().toISOString(), collections: db.exportAll() };
}
function encrypt(obj, b64key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyBytes(b64key), iv);
  const body = Buffer.concat([c.update(zlib.gzipSync(Buffer.from(JSON.stringify(obj)), { level: 9 })), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}
/** Text in pieces of about TEXT_CHUNK, with a pause for other requests after each piece. */
async function* inPieces(lines) {
  let piece = [];
  let size = 0;
  for (const line of lines) {
    piece.push(line); size += line.length;
    if (size < TEXT_CHUNK) continue;
    yield piece.join(''); piece = []; size = 0;
    await breathe();
  }
  if (size) yield piece.join('');
}
function* backupLines(view, at) {
  const counts = countsOf(view); let n = 0;
  yield `${JSON.stringify({ app: 'kinan', version: 2, at, counts })}\n`;
  for (const [name, docs] of Object.entries(view)) for (const doc of docs) { n++; yield `${JSON.stringify([name, doc])}\n`; }
  yield `${JSON.stringify({ end: n })}\n`;
}
function* jsonLines(view, at) {
  yield `{"app":"kinan","at":${JSON.stringify(at)},"collections":{`;
  let first = true;
  for (const [name, docs] of Object.entries(view)) {
    yield `${first ? '' : ','}${JSON.stringify(name)}:[`; first = false;
    for (let i = 0; i < docs.length; i++) yield `${i ? ',' : ''}${JSON.stringify(docs[i])}`;
    yield ']';
  }
  yield '}}';
}
const countsOf = (view) => Object.fromEntries(Object.entries(view).map(([k, v]) => [k, v.length]));
/** Gzip in the background threads. An error on either side ends the returned stream with that error. */
const gzipped = (lines) => pipeline(Readable.from(inPieces(lines), { objectMode: false }), zlib.createGzip({ level: 6 }), () => {});

/** The encrypted backup file, piece by piece. */
async function* encryptedFile(view, at, b64key) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyBytes(b64key), iv);
  yield Buffer.concat([MAGIC2, iv]);
  for await (const piece of gzipped(backupLines(view, at))) yield c.update(piece);
  yield c.final();
  yield c.getAuthTag();
}
/** The admin download: one JSON document { app, at, collections }, gzipped, as a stream. Not encrypted. */
function downloadStream(at = new Date().toISOString()) { return gzipped(jsonLines(db.backupView(), at)); }

/** Read a KNB2 file line by line: the whole text can be longer than one JavaScript string may be. */
function decrypt2(buf, b64key) {
  const d = crypto.createDecipheriv('aes-256-gcm', keyBytes(b64key), buf.subarray(4, 16));
  d.setAuthTag(buf.subarray(buf.length - 16));
  const text = zlib.gunzipSync(Buffer.concat([d.update(buf.subarray(16, buf.length - 16)), d.final()])); // throws if the key is wrong or the file was changed
  let snap = null; let n = 0; let ended = false;
  for (let from = 0; from < text.length;) {
    const to = text.indexOf(10, from);
    const line = JSON.parse(text.toString('utf8', from, to < 0 ? text.length : to));
    from = to < 0 ? text.length : to + 1;
    if (!snap) snap = { app: line.app, version: line.version, at: line.at, collections: Object.fromEntries(Object.keys(line.counts).map((k) => [k, []])) };
    else if (Array.isArray(line)) { snap.collections[line[0]].push(line[1]); n++; }
    else ended = line.end === n;
  }
  if (!ended) throw new Error('This backup is incomplete');
  return snap;
}
function decrypt(buf, b64key) {
  if (Buffer.isBuffer(buf) && buf.length >= 32 && buf.subarray(0, 4).equals(MAGIC2)) return decrypt2(buf, b64key);
  if (!Buffer.isBuffer(buf) || buf.length < 32 || !buf.subarray(0, 4).equals(MAGIC)) throw new Error('Not a Kinan backup file');
  const d = crypto.createDecipheriv('aes-256-gcm', keyBytes(b64key), buf.subarray(4, 16));
  d.setAuthTag(buf.subarray(16, 32));
  const gz = Buffer.concat([d.update(buf.subarray(32)), d.final()]); // throws if the key is wrong or the file was changed
  return JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
}

// ---------- R2 (S3 API) ----------
async function s3(method, path, { query = '', body = Buffer.alloc(0), headers = {} } = {}, env = process.env) {
  const c = cfg(env); const { signV4 } = require('./media');
  const host = `${c.account}.r2.cloudflarestorage.com`;
  const amzDate = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const payloadHash = crypto.createHash('sha256').update(body).digest('hex');
  const h = { ...headers, 'x-amz-content-sha256': payloadHash, 'x-amz-date': amzDate };
  const authorization = signV4({ method, host, path, query, headers: h, payloadHash, region: 'auto', service: 's3', keyId: c.keyId, secret: c.secret, amzDate });
  const r = await fetch(`https://${host}${path}${query ? `?${query}` : ''}`, { method, headers: { ...h, Authorization: authorization }, body: ['GET', 'HEAD', 'DELETE'].includes(method) ? undefined : body, signal: AbortSignal.timeout(60000) });
  if (!r.ok && !(method === 'DELETE' && r.status === 404)) throw new Error(`R2 ${method} HTTP ${r.status}`);
  return r;
}
/** An upload request again after a network problem or a 5xx answer (repeating the same part is safe). */
async function s3Retry(...args) {
  for (let attempt = 1; ; attempt++) {
    try { return await s3(...args); } catch (e) {
      if (attempt >= 3 || /HTTP 4\d\d/.test(e.message)) throw e;
      await new Promise((r) => { setTimeout(r, 500 * 2 ** attempt); });
    }
  }
}
/**
 * Upload a file that is still being written, holding about one part of it in memory. Small files are one PUT; larger
 * ones a multipart upload, which appears in the bucket only when complete. After an error nothing is left behind.
 */
async function upload(path, pieces, env) {
  const hash = crypto.createHash('sha256'); const etags = [];
  let waiting = []; let size = 0; let bytes = 0; let id = null;
  const type = { 'content-type': 'application/octet-stream' };
  const sendPart = async (body) => {
    if (!id) {
      id = ((await (await s3('POST', path, { query: 'uploads=', headers: type }, env)).text()).match(/<UploadId>([^<]+)<\/UploadId>/) || [])[1];
      if (!id) throw new Error('R2 did not start the upload');
    }
    const r = await s3Retry('PUT', path, { query: `partNumber=${etags.length + 1}&uploadId=${encodeURIComponent(id)}`, body }, env);
    etags.push(r.headers.get('etag'));
  };
  try {
    for await (const piece of pieces) {
      hash.update(piece); bytes += piece.length; waiting.push(piece); size += piece.length;
      while (size >= PART) {
        const all = Buffer.concat(waiting);
        await sendPart(all.subarray(0, PART));
        waiting = [Buffer.from(all.subarray(PART))]; size = waiting[0].length;
      }
    }
    if (!id) await s3Retry('PUT', path, { body: Buffer.concat(waiting), headers: type }, env);
    else {
      if (size) await sendPart(Buffer.concat(waiting));
      const xml = `<CompleteMultipartUpload>${etags.map((t, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${t}</ETag></Part>`).join('')}</CompleteMultipartUpload>`;
      const answer = await (await s3('POST', path, { query: `uploadId=${encodeURIComponent(id)}`, body: Buffer.from(xml), headers: { 'content-type': 'application/xml' } }, env)).text();
      if (/<Error>/.test(answer)) throw new Error('R2 could not finish the upload'); // R2 can report this with status 200
    }
  } catch (e) {
    if (id) await s3('DELETE', path, { query: `uploadId=${encodeURIComponent(id)}` }, env).catch((x) => console.warn('[backup] unfinished upload not removed:', x.message));
    throw e;
  }
  return { bytes, sha256: hash.digest('hex') };
}
const objPath = (bucket, key) => `/${encodeURIComponent(bucket)}/${key.split('/').map(encodeURIComponent).join('/')}`;
async function list(env = process.env) {
  const c = cfg(env); const keys = []; let token = '';
  do {
    const q = [`list-type=2`, `prefix=${encodeURIComponent(PREFIX)}`, ...(token ? [`continuation-token=${encodeURIComponent(token)}`] : [])].sort().join('&');
    const xml = await (await s3('GET', `/${encodeURIComponent(c.bucket)}`, { query: q }, env)).text();
    for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) keys.push(m[1]);
    token = (xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/) || [])[1] || '';
  } while (token);
  return keys.sort();
}

/** Which backups to delete: keep every one of the last `keepDays` days and the first of each of the last `keepMonths` months. */
function expired(keys, now = Date.now(), { keepDays = 30, keepMonths = 12 } = {}) {
  const dated = keys.map((k) => ({ k, d: (k.match(/(\d{4}-\d{2}-\d{2})/) || [])[1] })).filter((x) => x.d).sort((a, b) => a.k.localeCompare(b.k));
  const firstOfMonth = new Set(); const seen = new Set();
  for (const x of dated) { const m = x.d.slice(0, 7); if (!seen.has(m)) { seen.add(m); firstOfMonth.add(x.k); } }
  const dayMs = 86400e3; const today = new Date(now).toISOString().slice(0, 10);
  const age = (d) => Math.round((Date.parse(today) - Date.parse(d)) / dayMs);
  const monthsAgo = (d) => { const a = new Date(now); const b = new Date(d); return (a.getUTCFullYear() - b.getUTCFullYear()) * 12 + a.getUTCMonth() - b.getUTCMonth(); };
  return dated.filter((x) => !(age(x.d) < keepDays) && !(firstOfMonth.has(x.k) && monthsAgo(x.d) < keepMonths)).map((x) => x.k);
}

/** Make one encrypted backup now and upload it. Returns a manifest saved in settings (backup_last). */
let running = false;
async function run({ reason = 'daily', env = process.env } = {}) {
  if (!enabled(env)) return { skipped: 'off — set BACKUP_ENCRYPTION_KEY, R2_ACCOUNT_ID and the R2 keys' };
  if (running) return { skipped: 'a backup is already being made' };
  running = true;
  try { return await make(reason, env); } finally { running = false; }
}
async function make(reason, env) {
  const c = cfg(env); const t0 = Date.now();
  await db.flush(); // what is in memory is what is in the database
  const view = db.backupView(); const at = new Date().toISOString();
  const key = `${PREFIX}${at.slice(0, 10)}/kinan-${at.replace(/[:.]/g, '-')}-${reason.replace(/[^a-z0-9-]/gi, '')}.knb`;
  const file = await upload(objPath(c.bucket, key), encryptedFile(view, at, c.key), env);
  const manifest = { id: 'backup_last', key, at, reason, bytes: file.bytes, sha256: file.sha256, counts: countsOf(view), ms: Date.now() - t0 };
  if (db.settings.get('backup_last')) db.settings.update('backup_last', manifest); else db.settings.insert(manifest);
  let removed = 0;
  try { for (const k of expired(await list(env), Date.now(), c)) { await s3('DELETE', objPath(c.bucket, k), {}, env); removed++; } } catch (e) { console.warn('[backup] retention:', e.message); }
  console.log(`[backup] ${reason}: ${key} · ${(file.bytes / 1024).toFixed(0)} KB · ${manifest.ms} ms · ${removed} old removed`);
  return { ...manifest, removed };
}

/** Can Kinan reach the private bucket with the R2 keys? (works before the encryption key is set; reads nothing secret) */
async function checkBucket(env = process.env) {
  const c = cfg(env);
  const missing = [['R2_ACCOUNT_ID', c.account], ['BACKUP_R2_ACCESS_KEY_ID (or R2_ACCESS_KEY_ID)', c.keyId], ['BACKUP_R2_SECRET_ACCESS_KEY (or R2_SECRET_ACCESS_KEY)', c.secret]].filter(([, v]) => !v).map(([k]) => k);
  let keyOk = true; try { keyBytes(c.key); } catch { keyOk = false; }
  if (missing.length) return { bucket: c.bucket, reachable: false, missing, encryption_key: keyOk };
  try {
    const r = await s3('GET', `/${encodeURIComponent(c.bucket)}`, { query: ['list-type=2', 'max-keys=1'].join('&') }, env);
    return { bucket: c.bucket, reachable: r.ok, missing: [], encryption_key: keyOk };
  } catch (e) {
    const code = (String(e.message).match(/HTTP (\d+)/) || [])[1];
    const why = code === '403' ? 'the keys are refused (wrong key, or the token has no access to this bucket)' : code === '404' ? 'no bucket with this name' : e.message;
    return { bucket: c.bucket, reachable: false, missing: [], encryption_key: keyOk, error: why };
  }
}

/** For monitoring: age of the last off-site backup. */
function status(now = Date.now()) {
  const m = db.settings.get('backup_last');
  return { enabled: enabled(), bucket: cfg().bucket, last: m ? { at: m.at, key: m.key, bytes: m.bytes, counts: m.counts } : null, age_hours: m ? Math.round((now - Date.parse(m.at)) / 36e5 * 10) / 10 : null };
}

/** Hourly: the daily backup from 02:00 UTC (later the same day when a deploy or an error got in the way); a Telegram alert when the newest one is over 26 hours old. */
async function tick(now = Date.now()) {
  if (!enabled()) return null;
  const h = new Date(now).getUTCHours(); const st = status(now);
  if (h >= 2 && (!st.last || st.age_hours > 20)) {
    try { return await run({ reason: 'daily' }); } catch (e) { console.error('[backup]', e.message); await require('../push').telegram(`⚠️ Kinan backup failed: ${e.message}`).catch(() => {}); return null; }
  }
  const alertKey = `backup_alert:${new Date(now).toISOString().slice(0, 10)}`;
  if (st.last && st.age_hours > 26 && !db.settings.get(alertKey)) {
    db.settings.insert({ id: alertKey, at: now });
    await require('../push').telegram(`⚠️ The last Kinan backup is ${st.age_hours} hours old (${st.last.key}). Check Admin → Backups.`).catch(() => {});
  }
  return null;
}

/**
 * Restore a backup into a store (staging only). `target` is a db module initialised on an EMPTY database.
 * Returns how many documents were written per collection.
 */
async function restoreInto(target, snap) {
  if (!snap || snap.app !== 'kinan' || !snap.collections) throw new Error('Not a Kinan backup');
  const nonEmpty = Object.keys(snap.collections).filter((k) => target[k === 'oauth_states' ? 'oauthStates' : k]?.all().length);
  if (nonEmpty.length) throw new Error(`The target is not empty (${nonEmpty.slice(0, 5).join(', ')}): restore only into a new, empty staging database`);
  const counts = {};
  for (const [name, docs] of Object.entries(snap.collections)) {
    const coll = target[name === 'oauth_states' ? 'oauthStates' : name]; if (!coll) continue;
    for (const d of docs) coll.insert(d);
    counts[name] = docs.length;
  }
  await target.flush();
  return counts;
}

module.exports = { PART, downloadStream, checkBucket, cfg, enabled, encrypt, decrypt, snapshot, expired, run, status, tick, restoreInto, list, MAGIC };
