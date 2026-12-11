// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Regression tests for the 2026-12-11 review: malformed cookies and request targets must not become 500s or hung
   sockets, and a write that lands while a PostgreSQL flush is finishing must not be stranded in memory. */
const test = require('node:test');
const assert = require('node:assert');
const net = require('net');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'review-'));
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example' });

const auth = require('../src/auth');
const { server } = require('../src/server');
let base; let port;
test.before(async () => { await new Promise((r) => server.listen(0, r)); port = server.address().port; base = `http://127.0.0.1:${port}`; });
test.after(() => server.close());

test('a malformed session cookie is treated as signed out, not a server error', async () => {
  assert.strictEqual(auth.tokenFromRequest({ headers: { cookie: 'sid=%' }, url: '/api/me' }), null);
  assert.strictEqual(auth.authenticate({ headers: { cookie: 'sid=%E0%A4%A' }, url: '/api/me' }), null);
  const res = await fetch(`${base}/api/me`, { headers: { cookie: 'sid=%' } });
  assert.ok(res.status < 500, `expected a non-5xx answer, got ${res.status}`);
});

test('an unparseable request target gets 400 instead of a hung connection', async () => {
  const reply = await new Promise((resolve, reject) => {
    const sock = net.connect(port, '127.0.0.1');
    let data = '';
    sock.setTimeout(3000, () => { sock.destroy(); resolve(data); });
    sock.on('data', (d) => { data += d; sock.end(); });
    sock.on('end', () => resolve(data));
    sock.on('error', reject);
    sock.write('GET http://[ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
  });
  assert.match(reply, /^HTTP\/1\.1 400/);
});

// Runs in a child process: db.js keeps module-level state and must be loaded against a fake pool on its own.
const RACE_CHILD = `
'use strict';
const table = new Map(); let armed = true; let db;
class FakePool {
  async query(sql, p = []) {
    if (/^CREATE TABLE/.test(sql) || /^SELECT coll, doc/.test(sql)) return { rows: [] };
    if (/^INSERT INTO kinan_docs/.test(sql)) {
      table.set(p[0] + '/' + p[1], p[2]);
      if (armed && p[1] === 'set_first') {
        armed = false;
        // Land the next write after the flush loop's final pending check but before the flush is marked finished
        let n = Number(process.env.RACE_DEPTH);
        const step = () => { if (--n > 0) return queueMicrotask(step); db.settings.insert({ id: 'set_late' }); };
        queueMicrotask(step);
      }
      return { rows: [] };
    }
    if (/^DELETE/.test(sql)) return { rows: [] };
    throw new Error('unexpected SQL: ' + sql);
  }
  async end() {}
}
process.env.DATABASE_URL = 'postgres://kinan:x@localhost/kinan';
db = require(process.env.DB_PATH);
(async () => {
  await db.init({ Pool: FakePool });
  db.settings.insert({ id: 'set_first' }); // flushed by the write-behind timer, as in production
  await new Promise((r) => setTimeout(r, 150));
  process.stdout.write('\\nRESULT ' + JSON.stringify({ saved: table.has('settings/set_late'), pending: db.pendingWrites() }));
  process.exit(0);
})();`;

test('PostgreSQL write-behind: a write landing as a flush finishes is still saved', () => {
  const env = { ...process.env, DB_PATH: path.join(__dirname, '..', 'src', 'db.js') };
  delete env.NODE_TEST_CONTEXT; // otherwise the child reports to the test runner instead of printing its result
  for (let depth = 1; depth <= 6; depth++) {
    const out = spawnSync(process.execPath, ['-e', RACE_CHILD], {
      env: { ...env, RACE_DEPTH: String(depth) }, encoding: 'utf8'
    });
    assert.match(out.stdout, /RESULT /, `child produced no result: ${out.stderr.slice(0, 500)}`);
    const result = JSON.parse(out.stdout.split('RESULT ').pop());
    assert.deepStrictEqual(result, { saved: true, pending: 0 }, `write stranded at microtask depth ${depth}`);
  }
});
