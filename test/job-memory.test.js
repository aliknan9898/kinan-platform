'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-job-memory-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const db = require('../src/db');
const eligibility = require('../src/services/catalog/eligibility');
const autoreview = require('../src/services/catalog/autoreview');
const jobMemory = require('../src/jobMemory');

test('delivery selection and AI review counters avoid deep cloning the catalogue', (t) => {
  for (const id of ['listing-a', 'listing-b', 'listing-c']) {
    db.listings.insert({ id, status: 'active', source: 'aliexpress', title: 'Synthetic product',
      ae_product_id: id, skus: [{ mp_sku_id: 'cheap', price: 10, stock: 3 }, { mp_sku_id: 'premium', price: 20, stock: 3 }] });
  }
  t.mock.method(db.listings, 'all', () => { throw new Error('Deep copy of the listing collection'); });
  const result = eligibility.nextTasks(2);
  assert.deepEqual(result.map(({ l, sku }) => [l.id, sku.mp_sku_id]), [['listing-a', 'cheap'], ['listing-b', 'cheap']]);
  result[0].l.title = 'Changed outside the store';
  result[0].sku.stock = 0;
  assert.equal(db.listings.get('listing-a').title, 'Synthetic product');
  assert.equal(db.listings.get('listing-a').skus[0].stock, 3);
  assert.equal(autoreview.status().waiting, autoreview.queue().length);
});

test('memory tracking clears concurrent jobs after success and failure without logging their payloads', async (t) => {
  const logger = t.mock.method(console, 'info', () => {});
  let finish;
  const first = jobMemory.track('delivery-eligibility', () => new Promise((resolve) => { finish = resolve; }))();
  const second = jobMemory.track('ai-product-review', () => { throw new Error('private payload'); })();
  await assert.rejects(second, /private payload/);
  assert.deepEqual(jobMemory.activeJobs().map(({ job }) => job), ['delivery-eligibility']);
  finish('result');
  assert.equal(await first, 'result');
  assert.deepEqual(jobMemory.activeJobs(), []);
  assert.equal(logger.mock.callCount(), 4);
  assert.doesNotMatch(JSON.stringify(logger.mock.calls.map(({ arguments: args }) => args)), /private payload/);
  assert.ok(jobMemory.heapLimitMib() > 0);
});

test('media candidate selection uses shallow records and deduplicates photos in order', (t) => {
  const media = require('../src/services/catalog/media');
  db.listings.insert({ id: 'photo-1', status: 'active', images: ['https://cdn.example/a.png', 'https://cdn.example/b.png'],
    skus: [{ image: 'https://cdn.example/a.png' }, { image: 'https://cdn.example/c.png' }] });
  db.media.insert({ url: 'https://cdn.example/b.png', hosted: 'https://media.example/b.png' });
  t.mock.method(db.listings, 'all', () => { throw new Error('Deep copy of the listing collection'); });
  assert.deepEqual(media._pending(2), ['https://cdn.example/a.png', 'https://cdn.example/c.png']);
});
