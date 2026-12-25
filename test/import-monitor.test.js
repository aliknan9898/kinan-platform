'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-import-monitor-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('sourcing status counts products without cloning their catalogue records', (t) => {
  const db = require('../src/db');
  const sourcing = require('../src/services/suppliers/sourcing');
  db.listings.insert({ status: 'active', sourcing: { dept: 'home' } });
  t.mock.method(db.listings, 'all', () => { throw new Error('Deep copy of the listing collection'); });
  assert.equal(sourcing.status().total, 1);
});

test('import refresh waits for the current batch, retains last data after 502, and stops on navigation', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/admin.html'), 'utf8');
  const source = html.slice(html.indexOf('let importMonitor;'), html.indexOf('// ---------- ⭐ Kinan business'));
  const panel = {};
  const scheduled = new Map();
  let requests = [];
  let key = 0;
  const { monitorImports, stopImportMonitor } = vm.runInNewContext(source + '\n({ monitorImports, stopImportMonitor })', {
    renderSeq: 1, AbortSignal, AbortController,
    document: { hidden: false, getElementById: () => panel },
    api: (url, method, body, signal) => new Promise((resolve, reject) => requests.push({ signal, resolve, reject })),
    esc: String, KinanLang: { t: (s) => s },
    setTimeout: (callback, delay) => { scheduled.set(++key, { callback, delay }); return key; },
    clearTimeout: (id) => scheduled.delete(id)
  });
  const flush = () => new Promise(setImmediate);
  monitorImports();
  assert.equal(requests.length, 3);
  assert.equal(scheduled.size, 0);
  requests[0].resolve({ current: { added: 12 } });
  requests[1].resolve({});
  requests[2].resolve({});
  await flush();
  assert.match(panel.innerHTML, /Added <b>12<\/b>/);
  const [id, next] = [...scheduled.entries()][0];
  assert.equal(next.delay, 10000);
  scheduled.delete(id);
  requests = [];
  next.callback();
  assert.equal(scheduled.size, 0);
  requests.forEach((request) => request.reject(new Error('HTTP 502')));
  await flush();
  assert.match(panel.innerHTML, /Added <b>12<\/b>/);
  assert.match(panel.innerHTML, /Import status unavailable/);
  const [retryId, retry] = [...scheduled.entries()][0];
  assert.equal(retry.delay, 30000);
  scheduled.delete(retryId);
  requests = [];
  retry.callback();
  stopImportMonitor();
  assert.ok(requests.every(({ signal }) => signal.aborted));
  requests.forEach((request) => request.resolve({}));
  await flush();
  assert.equal(scheduled.size, 0);
});
