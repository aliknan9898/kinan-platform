'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, after } = require('node:test');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'supplier-inbox-'));
process.env.DATA_DIR = dir;
const db = require('../src/db');
const webhooks = require('../src/webhooks');
const cj = require('../src/services/suppliers/cj');
const nss = require('../src/services/shipping/nss');
after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('CJ acknowledgement follows persistence and duplicate IDs survive a cache restart', async (t) => {
  const handler = t.mock.method(cj, 'handleQueuedWebhook', async () => {});
  const raw = JSON.stringify({ messageId: 'cj-1', type: 'STOCK', params: {} });
  assert.equal((await webhooks.queueSupplier('cj', raw)).status, 200);
  const [stored] = JSON.parse(fs.readFileSync(path.join(dir, 'inbox.json'), 'utf8'));
  assert.equal(stored.processed, false);
  assert.equal(handler.mock.callCount(), 0);

  db._reset();
  await Promise.all([webhooks.processSupplierInbox(), webhooks.processSupplierInbox()]);
  assert.equal(handler.mock.callCount(), 1);
  assert.equal(db.inbox.get(stored.id).processed, true);
  assert.equal(db.inbox.get(stored.id).msg, null);

  db._reset();
  assert.equal((await webhooks.queueSupplier('cj', JSON.stringify({ messageId: 'cj-1', type: 'STOCK' }))).status, 200);
  await webhooks.processSupplierInbox();
  assert.equal(handler.mock.callCount(), 1);
});

test('NSS failures remain pending, back off, and can be retried after restart', async (t) => {
  let calls = 0;
  t.mock.method(nss, 'onWebhook', async () => {
    calls += 1;
    if (calls === 1) throw new Error('test failure');
  });
  const raw = JSON.stringify({ order_number: 'test-1' });
  assert.equal((await webhooks.queueSupplier('nss', raw)).status, 200);
  await webhooks.processSupplierInbox();
  const record = db.inbox.find((item) => item.source === 'nss');
  assert.equal(record.attempts, 1);
  assert.equal(record.processed, false);
  assert.deepEqual(record.msg, JSON.parse(raw));
  await webhooks.processSupplierInbox();
  assert.equal(calls, 1);

  db.inbox.update(record.id, { retry_at: 0 });
  db._reset();
  await webhooks.processSupplierInbox();
  assert.equal(calls, 2);
  assert.equal(db.inbox.get(record.id).processed, true);
});

test('failed persistence never acknowledges an event or leaves a duplicate in memory', async (t) => {
  const raw = JSON.stringify({ messageId: 'cj-write', type: 'STOCK' });
  const failure = t.mock.method(fs, 'writeFileSync', () => { throw new Error('test write failure'); });
  assert.equal((await webhooks.queueSupplier('cj', raw)).status, 503);
  assert.equal(db.inbox.find((item) => item.msg?.messageId === 'cj-write'), undefined);
  failure.mock.restore();
  assert.equal((await webhooks.queueSupplier('cj', raw)).status, 200);
  assert.equal((await webhooks.queueSupplier('nss', '{')).status, 400);
});
