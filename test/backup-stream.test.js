// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Backups are written and uploaded piece by piece, so a large store does not need a second copy of itself in memory. Fake R2. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const zlib = require('zlib');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bks-'));
delete process.env.DATABASE_URL;
const KEY = crypto.randomBytes(32).toString('base64');
const R2 = { BACKUP_ENCRYPTION_KEY: KEY, R2_ACCOUNT_ID: 'acc', BACKUP_R2_ACCESS_KEY_ID: 'kid', BACKUP_R2_SECRET_ACCESS_KEY: 'sec' };
Object.assign(process.env, R2, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', XMAS_AUTO: '0' });

const db = require('../src/db');
const backup = require('../src/services/backup');
const ops = require('../src/services/ops');

// A private bucket that behaves like R2: a multipart upload appears only when it is completed
const bucket = new Map(); const open = new Map(); const calls = []; let refuse = () => null;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname !== 'acc.r2.cloudflarestorage.com') return realFetch(url, opts);
  const q = u.searchParams; const key = decodeURIComponent(u.pathname.split('/').slice(2).join('/')); const id = q.get('uploadId');
  const ok = (text = '', headers = {}) => new Response(text, { status: 200, headers });
  const what = q.has('uploads') ? 'start' : id && opts.method === 'PUT' ? 'part' : id && opts.method === 'POST' ? 'finish' : id ? 'abort' : opts.method === 'PUT' ? 'put' : opts.method === 'DELETE' ? 'delete' : 'list';
  calls.push(what);
  const no = refuse(what); if (no) return no;
  if (what === 'start') { open.set('up/1', []); return ok('<r><UploadId>up/1</UploadId></r>'); }
  if (what === 'part') { open.get(id)[Number(q.get('partNumber')) - 1] = Buffer.from(opts.body); return ok('', { etag: `"e${q.get('partNumber')}"` }); }
  if (what === 'finish') {
    const parts = open.get(id); assert.equal(String(opts.body).match(/<ETag>"e\d+"<\/ETag>/g).length, parts.length);
    parts.slice(0, -1).forEach((p) => assert.equal(p.length, backup.PART, 'all parts but the last have the same size'));
    bucket.set(key, Buffer.concat(parts)); open.delete(id); return ok('<CompleteMultipartUploadResult/>');
  }
  if (what === 'abort') { open.delete(id); return ok(); }
  if (what === 'put') { bucket.set(key, Buffer.from(opts.body)); return ok(); }
  if (what === 'delete') { bucket.delete(key); return ok(); }
  return ok('<r></r>');
};
const reset = () => { bucket.clear(); open.clear(); calls.length = 0; refuse = () => null; };

for (let i = 0; i < 300; i++) db.listings.insert({ seller_id: 's', title: `Lamp ${i} مصباح 🎁\nline`, status: 'active', skus: [], blob: crypto.randomBytes(48e3).toString('base64') });
db.orders.insert({ id: 'ord_1', total: 25 });
db.sessions.insert({ token_hash: 'x', user_id: 'u' });

test('a large store goes up in equal parts and reads back identically; sessions are left out', async () => {
  reset();
  const r = await backup.run({ reason: 'manual' });
  assert.ok(calls.filter((c) => c === 'part').length >= 2, calls.join());
  const file = bucket.get(r.key);
  assert.equal(file.length, r.bytes); assert.equal(crypto.createHash('sha256').update(file).digest('hex'), r.sha256);
  assert.ok(file.subarray(0, 4).equals(Buffer.from('KNB2')));
  const snap = backup.decrypt(file, KEY);
  assert.deepEqual(snap.collections.listings, db.listings.all()); assert.equal(snap.collections.orders[0].total, 25);
  assert.equal(snap.collections.sessions, undefined); assert.equal(r.counts.listings, 300);
  assert.throws(() => backup.decrypt(file, crypto.randomBytes(32).toString('base64')));
  for (const at of [20, file.length >> 1, file.length - 1]) { const bad = Buffer.from(file); bad[at] ^= 1; assert.throws(() => backup.decrypt(bad, KEY)); }
  assert.throws(() => backup.decrypt(file.subarray(0, file.length - 100), KEY), 'a file cut short is refused');
});

test('changes made while the backup is written do not get into it', async () => {
  reset();
  refuse = (what) => { if (what === 'start') { db.orders.update('ord_1', { total: 99 }); db.orders.insert({ id: 'ord_late', total: 1 }); } return null; };
  const r = await backup.run();
  const orders = backup.decrypt(bucket.get(r.key), KEY).collections.orders;
  assert.deepEqual(orders.map((o) => [o.id, o.total]), [['ord_1', 25]]);
});

test('one part refused for a moment is sent again; a failed upload leaves nothing behind and does not count as a backup', async () => {
  reset(); let once = true;
  refuse = (what) => (what === 'part' && once ? (once = false, new Response('', { status: 503 })) : null);
  const good = await backup.run(); assert.ok(bucket.has(good.key));
  reset(); refuse = (what) => (what === 'part' ? new Response('', { status: 403 }) : null);
  await assert.rejects(backup.run(), /403/);
  assert.equal(calls.at(-1), 'abort'); assert.equal(open.size + bucket.size, 0);
  assert.equal(backup.status().last.key, good.key);
  reset(); refuse = (what) => (what === 'finish' ? new Response('<Error><Code>InternalError</Code></Error>', { status: 200 }) : null);
  await assert.rejects(backup.run(), /could not finish/); assert.equal(calls.at(-1), 'abort');
});

test('two backups never run at the same time', async () => {
  reset();
  const [a, b] = await Promise.all([backup.run(), backup.run()]);
  assert.ok(a.key); assert.match(b.skipped, /already/);
});

test('files made before this change can still be read', () => {
  assert.equal(backup.decrypt(backup.encrypt(backup.snapshot(), KEY), KEY).collections.listings.length, 300);
});

test('the daily backup is made up for later in the day, and only once a day', async () => {
  reset(); db.settings.remove('backup_last');
  const day = new Date().toISOString().slice(0, 10);
  assert.equal(await backup.tick(Date.parse(`${day}T01:30:00Z`)), null);
  assert.ok((await backup.tick(Date.parse(`${day}T09:30:00Z`))).key);
  const n = calls.length; await backup.tick(Date.now()); assert.equal(calls.length, n);
});

test('the email copy: not with the off-site backup, never for a large store, one alert a day', async (t) => {
  assert.match((await ops.dailyBackup()).skipped, /off-site backup is on/);
  delete process.env.BACKUP_ENCRYPTION_KEY; t.after(() => { process.env.BACKUP_ENCRYPTION_KEY = KEY; });
  const told = []; t.mock.method(require('../src/push'), 'telegram', (x) => { told.push(x); });
  t.mock.method(db, 'backupView', () => ({ listings: { length: 20001 } }));
  for (let i = 0; i < 2; i++) assert.match((await ops.dailyBackup()).skipped, /Too many records/);
  assert.equal(told.length, 1);
});

test('the admin download is the same JSON document as before, for the admin only', async (t) => {
  const { server } = require('../src/server'); require('../src/auth').bootstrapAdmin();
  await new Promise((r) => { server.listen(0, r); }); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await realFetch(`${base}/api/admin/backup`)).status, 401);
  const { token } = await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json();
  const res = await realFetch(`${base}/api/admin/backup`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200); assert.match(res.headers.get('content-disposition'), /kinan-backup-.*\.json\.gz/);
  const data = JSON.parse(zlib.gunzipSync(Buffer.from(await res.arrayBuffer())));
  assert.equal(data.app, 'kinan'); assert.deepEqual(data.collections.listings, db.listings.all()); assert.equal(data.collections.sessions, undefined);
  // someone who closes the page half-way does not disturb the server
  const stop = new AbortController();
  const half = await realFetch(`${base}/api/admin/backup`, { headers: { Authorization: `Bearer ${token}` }, signal: stop.signal });
  await half.body.getReader().read(); stop.abort();
  await new Promise((r) => { setTimeout(r, 100); });
  assert.equal((await realFetch(`${base}/healthz`)).status, 200);
});
