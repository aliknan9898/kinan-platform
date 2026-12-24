// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const test = require('node:test');
const assert = require('node:assert');

// Fake `pg` Pool backed by a Map, standing in for PostgreSQL
const table = new Map();
let failNext = 0;
class FakePool {
  constructor(opts) { this.opts = opts; }
  async query(sql, p = []) {
    if (/^CREATE TABLE/.test(sql)) return { rows: [] };
    if (failNext > 0) { failNext -= 1; throw new Error('connection reset'); }
    if (/^SELECT coll, doc/.test(sql)) return { rows: [...table.values()].map(([coll, doc]) => ({ coll, doc: JSON.parse(doc) })) };
    if (/^INSERT INTO kinan_docs/.test(sql)) { table.set(`${p[0]}/${p[1]}`, [p[0], p[2]]); return { rows: [] }; }
    if (/^DELETE FROM kinan_docs/.test(sql)) { table.delete(`${p[0]}/${p[1]}`); return { rows: [] }; }
    throw new Error(`unexpected SQL: ${sql}`);
  }
  async end() {}
}

function freshDb() {
  for (const k of Object.keys(require.cache)) if (/src[\\/](db|config)\.js$/.test(k)) delete require.cache[k];
  process.env.DATABASE_URL = 'postgres://kinan:x@dpg-test.frankfurt-postgres.render.com/kinan';
  return require('../src/db');
}

test('PostgreSQL store: changes survive a restart', async () => {
  let db = freshDb();
  assert.deepStrictEqual(await db.init({ Pool: FakePool }), { mode: 'postgres', records: 0 });
  assert.strictEqual(db.mode, 'postgres');
  const u = db.users.insert({ email: 'a@x.com', role: 'buyer' });
  const s = db.sellers.insert({ shop_name: 'Shop' });
  db.users.update(u.id, { name: 'Ali' });
  db.sellers.remove(s.id);
  db.oauthStates.insert({ id: 'st_1', kind: 'x' });
  await db.flush();
  assert.strictEqual(db.pendingWrites(), 0);
  assert.strictEqual(table.size, 2, 'user + oauth state; removed seller is deleted');

  // A failed write is retried, not lost
  failNext = 1;
  db.orders.insert({ id: 'ord_1', total: 10 });
  await db.flush();
  assert.ok(table.has('orders/ord_1'));

  // "Restart": new process state, everything loads back from the database
  db = freshDb();
  assert.strictEqual((await db.init({ Pool: FakePool })).records, 3);
  assert.strictEqual(db.users.all()[0].name, 'Ali');
  assert.strictEqual(db.sellers.all().length, 0);
  assert.strictEqual(db.orders.get('ord_1').total, 10);
  assert.strictEqual(db.oauthStates.get('st_1').kind, 'x');
});

// The pending queue must preserve a newer update made while a previous write fails.
test('PostgreSQL retry preserves the newest document after a transient failure', async () => {
  const db = freshDb();
  await db.init({ Pool: FakePool });
  const id = 'retry_latest_1';
  db.orders.insert({ id, total: 1 });
  await db.flush();
  failNext = 1;
  db.orders.update(id, { total: 2 });
  const firstFlush = db.flush();
  db.orders.update(id, { total: 3 });
  await firstFlush;
  await db.flush();
  const saved = table.get('orders/' + id);
  assert.ok(saved);
  assert.strictEqual(JSON.parse(saved[1]).total, 3);
  assert.strictEqual(db.pendingWrites(), 0);
});

test('a failed connection acquisition retries the entire transaction without writing through the pool', async () => {
  const calls = [];
  let attempts = 0;
  class TransactionPool extends FakePool {
    async query(sql) {
      assert.doesNotMatch(sql, /^(INSERT|DELETE)/, 'writes require a transaction client');
      return super.query(sql);
    }

    async connect() {
      if (++attempts === 1) throw new Error('test connection failure');
      return {
        query: async (sql, params) => { calls.push(sql.split(' ')[0]); return /^(INSERT|DELETE)/.test(sql) ? super.query(sql, params) : {}; },
        release: () => { calls.push('release'); }
      };
    }
  }

  const db = freshDb();
  await db.init({ Pool: TransactionPool });
  db.orders.insert({ id: 'transaction-order', total: 10 });
  db.ledger.insert({ id: 'transaction-ledger', net: 9 });
  await db.flush();
  assert.strictEqual(attempts, 2);
  assert.deepStrictEqual(calls, ['BEGIN', 'INSERT', 'INSERT', 'COMMIT', 'release']);
  assert.strictEqual(db.pendingWrites(), 0);
});

test('text jsonb refuses (NUL, half an emoji) is cleaned, so one record can never stop every save', async () => {
  const db = freshDb();
  await db.init({ Pool: FakePool });
  db.messages.insert({ id: 'chat_odd', text: `a\u0000b ${'😀'.slice(0, 1)} 😀 \\u0000 \\\u0000` });
  await db.inbox.insertOnce({ id: 'msg_odd', text: '\udc00' });
  await db.flush();
  const saved = table.get('messages/chat_odd')[1];
  assert.doesNotMatch(saved.replaceAll('\\\\', ''), /\\u0000|\\ud[89a-f]/, 'nothing PostgreSQL refuses is left');
  assert.strictEqual(JSON.parse(saved).text, 'ab \ufffd 😀 \\u0000 \\', 'real emoji and a typed backslash stay');
  assert.strictEqual(JSON.parse(table.get('inbox/msg_odd')[1]).text, '\ufffd');
});

test('local JSON store: a damaged file is reported and left alone, not read as empty and overwritten', () => {
  const fs = require('fs'); const os = require('os'); const path = require('path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-damaged-'));
  const f = path.join(dir, 'orders.json'); fs.writeFileSync(f, '[{"id":"ord_1"');
  const before = { url: process.env.DATABASE_URL, dir: process.env.DATA_DIR };
  freshDb(); for (const k of Object.keys(require.cache)) if (/src[\\/](db|config)\.js$/.test(k)) delete require.cache[k];
  delete process.env.DATABASE_URL; process.env.DATA_DIR = dir;
  try {
    const db = require('../src/db');
    assert.throws(() => db.orders.insert({ total: 1 }), /damaged/);
    assert.strictEqual(fs.readFileSync(f, 'utf8'), '[{"id":"ord_1"');
    assert.ok(db.users.insert({ email: 'a@x.test' }).id, 'a new collection still starts empty');
  } finally {
    process.env.DATABASE_URL = before.url;
    if (before.dir === undefined) delete process.env.DATA_DIR; else process.env.DATA_DIR = before.dir;
  }
});
