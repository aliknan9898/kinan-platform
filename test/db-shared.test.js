// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Two servers on one database, as in every deploy: the new one starts while the old one still takes orders. The merge
   rules are tested everywhere; the rest runs real processes against a temporary PostgreSQL database (KINAN_TEST_PG=1). */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { fork, spawn } = require('node:child_process');
const { mergeDocs } = require('../src/dbMerge');
const { payloads } = require('../src/dbListener');

const DB = path.join(__dirname, '..', 'src', 'db.js');
if (process.argv[2] === 'worker') {
  const db = require(DB);
  process.on('message', async ({ code }) => {
    try { process.send({ value: await new Function('db', 'pool', `return (async () => { ${code} })()`)(db, db.pgPool()) }); } catch (e) { process.send({ error: e.message }); }
  });
  db.init().then(() => process.send({ value: 'ready' }), (e) => { process.send({ error: e.message }); process.exit(1); });
} else {
  test('merge: each side keeps the fields only it changed; both timelines survive; a real conflict is reported', () => {
    const base = { id: 'o', status: 'pending_payment', total: 5, address: { city: 'A', zip: '1' }, timeline: [{ at: 1 }], sub_orders: [{ id: 's1', status: 'new' }, { id: 's2', status: 'new' }], updated_at: 1 };
    const theirs = { ...base, status: 'paid', paid_at: 9, address: { city: 'B', zip: '1' }, timeline: [{ at: 1 }, { at: 2 }], sub_orders: [{ id: 's1', status: 'bought' }, { id: 's2', status: 'new' }], updated_at: 3 };
    const mine = { ...base, note: 'x', address: { city: 'A', zip: '2' }, timeline: [{ at: 1 }, { at: 3 }], sub_orders: [{ id: 's1', status: 'new' }, { id: 's2', status: 'held' }], updated_at: 2 };
    assert.deepEqual(mergeDocs(base, mine, theirs), { conflicts: [], doc: {
      id: 'o', status: 'paid', paid_at: 9, note: 'x', total: 5, address: { city: 'B', zip: '2' }, timeline: [{ at: 1 }, { at: 2 }, { at: 3 }],
      sub_orders: [{ id: 's1', status: 'bought' }, { id: 's2', status: 'held' }], updated_at: 3 } });
    assert.deepEqual(mergeDocs({ a: 1 }, { a: 2 }, { a: 3 }), { doc: { a: 2 }, conflicts: ['a'] });
    assert.deepEqual(mergeDocs({ a: 1, b: 1 }, { b: 1 }, { a: 1, b: 2 }).doc, { b: 2 }, 'a removed field stays removed');
    // A newer edit made here while the merge of an earlier one was being saved: the other side's entry is in the middle by then
    assert.deepEqual(mergeDocs({ t: ['a', 'mine1'] }, { t: ['a', 'mine1', 'mine2'] }, { t: ['a', 'theirs', 'mine1'] }), { doc: { t: ['a', 'theirs', 'mine1', 'mine2'] }, conflicts: [] });
    // The same write sent twice (its COMMIT was saved, the answer was lost) adds nothing twice
    assert.deepEqual(mergeDocs({ t: [] }, { t: [1, 2] }, { t: [1] }).doc, { t: [1, 2] });
  });

  test('change messages stay below the size PostgreSQL accepts and name every document', () => {
    const changes = Array.from({ length: 900 }, (_, i) => ({ coll: i % 2 ? 'orders' : 'ledger', id: `document-with-a-long-identifier-${i}` }));
    const out = payloads('abc', changes);
    assert.ok(out.every((x) => Buffer.byteLength(x) < 8000));
    assert.equal(out.flatMap((x) => JSON.parse(x).ids).length, 900);
  });

  test('a lost idle connection is logged, not an uncaught error', async () => {
    const { EventEmitter } = require('node:events');
    const before = process.env.DATABASE_URL; let made;
    class Pool extends EventEmitter { constructor() { super(); made = this; } async query() { return { rows: [] }; } async end() {} }
    const fresh = () => { for (const k of Object.keys(require.cache)) if (/src[\\/](db|config)\.js$/.test(k)) delete require.cache[k]; };
    process.env.DATABASE_URL = 'postgres://x@localhost/x'; fresh();
    try {
      await require('../src/db').init({ Pool });
      const client = new EventEmitter(); made.emit('connect', client);
      assert.doesNotThrow(() => made.emit('error', new Error('terminated')));
      assert.doesNotThrow(() => client.emit('error', new Error('terminated')));
    } finally { if (before === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = before; fresh(); }
  });

  const HOST = process.env.KINAN_TEST_PG_HOST || '127.0.0.1';
  const adminUrl = `postgresql://${process.env.KINAN_TEST_PG_USER || 'kinan_test'}@${HOST}:5432/postgres`;
  test('two processes on one PostgreSQL', { skip: process.env.KINAN_TEST_PG !== '1' && 'needs KINAN_TEST_PG=1' }, async (t) => {
    const { Client } = require('pg');
    const name = `kinan_shared_${process.pid}`; const url = adminUrl.replace(/postgres$/, name);
    const admin = new Client({ connectionString: adminUrl }); await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    const sql = new Client({ connectionString: url }); await sql.connect();
    const children = [];
    const start = async () => {
      const child = fork(__filename, ['worker'], { env: { ...process.env, NODE_TEST_CONTEXT: '', DATABASE_URL: url }, execArgv: [], stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
      const w = { child, out: '' }; children.push(child);
      for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { w.out += d; });
      const answer = () => new Promise((resolve, reject) => {
        const done = (m) => { child.off('exit', gone); if (m.error) reject(new Error(m.error)); else resolve(m.value); };
        const gone = (code) => { child.off('message', done); reject(new Error(`process ended (${code}): ${w.out}`)); };
        child.once('message', done); child.once('exit', gone);
      });
      w.run = (code) => { const a = answer(); child.send({ code }); return a; };
      await answer();
      return w;
    };
    const until = async (check, what) => { for (let i = 0; i < 100; i += 1) { if (await check()) return; await new Promise((r) => setTimeout(r, 50)); } assert.fail(`not in time: ${what}`); };
    const saved = async (id) => (await sql.query('SELECT doc FROM kinan_docs WHERE id = $1', [id])).rows[0]?.doc;
    try {
      const old = await start();
      await old.run("db.orders.insert({ id: 'A', status: 'pending_payment' }); db.sessions.insert({ id: 'S' }); await db.flush()");
      const fresh = await start();

      await t.test('the new server sees what the old one saves, and never puts a paid order back to unpaid', async () => {
        await old.run("db.orders.update('A', { status: 'paid', paid_at: 1 }); db.orders.insert({ id: 'B', status: 'paid' }); await db.flush()");
        await until(() => fresh.run("return db.orders.get('A').status === 'paid' && !!db.orders.get('B')"), 'changes of the old server');
        await fresh.run("db.orders.update('A', { note: 'n' }); await db.flush()");
        const doc = await saved('A');
        assert.deepEqual([doc.status, doc.paid_at, doc.note], ['paid', 1, 'n']);
      });
      await t.test('a deleted session is gone in the other server; a late edit does not bring it back', async () => {
        await fresh.run("db.sessions.remove('S'); await db.flush()");
        await until(() => old.run("return !db.sessions.get('S')"), 'deletion');
        await old.run("db.sessions.insert({ id: 'S2' }); await db.flush()");
        await sql.query("DELETE FROM kinan_docs WHERE id = 'S2'"); // not announced
        await old.run("db.sessions.update('S2', { x: 1 }); await db.flush()");
        assert.equal(await saved('S2'), undefined);
        assert.equal(await old.run("return db.sessions.get('S2') || null"), null);
      });
      await t.test('an older release that announces nothing: its change is merged, not replaced', async () => {
        await sql.query(`UPDATE kinan_docs SET doc = doc || '{"tracking":"T1"}' WHERE id = 'A'`);
        await fresh.run("db.orders.update('A', { note: 'later' }); await db.flush()");
        const doc = await saved('A');
        assert.deepEqual([doc.tracking, doc.note, doc.status], ['T1', 'later', 'paid']);
        assert.equal(await fresh.run("return db.orders.get('A').tracking"), 'T1');
      });
      await t.test('both servers write the same order at the same time: no entry is lost, both end up equal', async () => {
        await old.run("db.orders.insert({ id: 'C', timeline: [] }); await db.flush()");
        await until(() => fresh.run("return !!db.orders.get('C')"), 'order C');
        const add = (who) => `for (let i = 0; i < 60; i++) { db.orders.update('C', (o) => ({ ...o, ['${who}' + i]: i, timeline: [...o.timeline, { by: '${who}', i }] })); if (i % 3 === 0) await new Promise((r) => setTimeout(r, 7)); } await db.flush()`;
        await Promise.all([old.run(add('old')), fresh.run(add('new'))]);
        const doc = await saved('C');
        assert.equal(Object.keys(doc).filter((k) => /^(old|new)\d+$/.test(k)).length, 120);
        assert.equal(new Set(doc.timeline.map((x) => x.by + x.i)).size, 120);
        assert.equal(doc.timeline.length, 120);
        const text = JSON.stringify(doc.timeline);
        for (const w of [old, fresh]) await until(async () => JSON.stringify((await w.run("return db.orders.get('C')")).timeline.map(({ by, i }) => ({ i, by }))) === JSON.stringify(JSON.parse(text).map(({ by, i }) => ({ i, by }))), 'both servers agree');
      });
      await t.test('every connection cut: the process lives on, saves what was waiting and hears the other server again', async () => {
        await sql.query('SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid()');
        await fresh.run("db.orders.insert({ id: 'D' }); await db.flush()");
        assert.ok(await saved('D'));
        await until(() => old.run("return !!db.orders.get('D')"), 'change made while the notifications were down');
        assert.match(old.out, /notifications lost/);
      });
      await t.test('changes made while a server is loading are not missed', async () => {
        const [third] = await Promise.all([start(), old.run("for (let i = 0; i < 150; i++) { db.views.insert({ id: 'v' + i }); db.orders.update('A', { n: i }); await new Promise((r) => setTimeout(r, 4)); } db.orders.remove('D'); await db.flush()")]);
        await until(() => third.run("return db.views.all().length === 150 && db.orders.get('A').n === 149 && !db.orders.get('D')"), 'changes during the load');
      });
    } finally {
      children.forEach((c) => c.kill('SIGKILL'));
      await sql.end(); await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.end();
    }
  });

  test('the real server on PostgreSQL stops promptly on SIGTERM, although the scheduled jobs hold a connection', { skip: process.env.KINAN_TEST_PG !== '1' && 'needs KINAN_TEST_PG=1' }, async () => {
    const { Client } = require('pg');
    const name = `kinan_stop_${process.pid}`;
    const admin = new Client({ connectionString: adminUrl }); await admin.connect(); await admin.query(`CREATE DATABASE ${name}`);
    const port = await new Promise((done) => { const s = require('node:net').createServer().listen(0, () => { const p = s.address().port; s.close(() => done(p)); }); });
    const env = { PATH: process.env.PATH, HOME: process.env.HOME, PORT: String(port), RUN_JOBS: '0', IMPORT_JOBS: '1', DATABASE_URL: adminUrl.replace(/postgres$/, name) }; // no keys of any provider
    const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    try {
      for (let i = 0; i < 200 && !/lock held/.test(out); i += 1) await new Promise((r) => setTimeout(r, 100));
      assert.match(out, /lock held/);
      const exit = new Promise((r) => child.once('exit', (code, signal) => r({ code, signal })));
      const from = Date.now(); child.kill('SIGTERM');
      const late = setTimeout(() => child.kill('SIGKILL'), 20e3);
      assert.deepEqual(await exit, { code: 0, signal: null }, out); clearTimeout(late);
      assert.ok(Date.now() - from < 12e3);
    } finally { child.kill('SIGKILL'); await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.end(); }
  });
}
