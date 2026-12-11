'use strict';
/*
 * Memory footprint regressions (production ran out of heap every few minutes, Dec 2026).
 * Synthetic data only: a temporary JSON database.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'memfoot-'));
for (const k of ['DATABASE_URL', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET']) delete process.env[k];

const db = require('../src/db');
const E = require('../src/services/eligibility');
const { heapSizeMib, containerLimitMib } = require('../scripts/heap-size');

const live = (coll, id) => db[coll].peek((d) => d.id === id)[0];

test('insert and update return copies by default, the stored document with { live: true }', () => {
  const a = db.media.insert({ url: 'https://img.example/a.jpg', hosted: null });
  assert.notEqual(a, live('media', a.id));
  const b = db.media.insert({ url: 'https://img.example/b.jpg', hosted: null }, { live: true });
  assert.equal(b, live('media', b.id));
  const u = db.media.update(b.id, { hosted: 'https://cdn.example/b.jpg' }, { live: true });
  assert.equal(u, live('media', b.id));
  assert.equal(u.hosted, 'https://cdn.example/b.jpg');
  const c = db.media.update(b.id, { tries: 1 });
  assert.notEqual(c, live('media', b.id));
  assert.equal(db.media.update('med_missing', { tries: 1 }, { live: true }), null);
});

test('the eligibility index holds the stored documents, not a second copy of each', () => {
  E._reset();
  const rec = (state) => ({ state, reason: 'test', min_days: 5, max_days: 9, fee: 0, verified_at: Date.now(), expires_at: Date.now() + 864e5 });
  E.writeRecord('lst_mem1', 'GB', 'sku1', 'cj_direct', rec('eligible')); // insert
  E.writeRecord('lst_mem1', 'GB', 'sku1', 'cj_direct', rec('unavailable')); // update
  E.writeRecord('lst_mem1', 'GB', 'sku2', 'cj_direct', rec('eligible')); // update, second variant
  const stored = live('eligibility', 'lst_mem1|GB');
  assert.equal(E.recordOf('lst_mem1', 'GB', 'sku1', 'cj_direct'), stored.v.sku1.cj_direct);
  assert.equal(E.recordOf('lst_mem1', 'GB', 'sku2', 'cj_direct'), stored.v.sku2.cj_direct);
  assert.equal(stored.v.sku1.cj_direct.state, 'unavailable');
  // The returned copies of other callers are still independent.
  db.eligibility.get('lst_mem1|GB').v.sku1.cj_direct.state = 'tampered';
  assert.equal(E.recordOf('lst_mem1', 'GB', 'sku1', 'cj_direct').state, 'unavailable');
  // Still persisted like any other write.
  assert.equal(JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'eligibility.json'), 'utf8')).find((d) => d.id === 'lst_mem1|GB').v.sku1.cj_direct.state, 'unavailable');
});

test('heap size: 60% of a 512 MiB container, never below the default, override wins', () => {
  assert.equal(heapSizeMib({ env: {}, limitMib: 512, defaultMib: 259 }), 307);
  assert.equal(heapSizeMib({ env: {}, limitMib: 2048, defaultMib: 1048 }), 1228);
  assert.equal(heapSizeMib({ env: {}, limitMib: 256, defaultMib: 259 }), 259); // never lowered
  assert.equal(heapSizeMib({ env: {}, limitMib: null, defaultMib: 259 }), 259); // no container limit
  assert.equal(heapSizeMib({ env: { KINAN_HEAP_MIB: '400' }, limitMib: 512, defaultMib: 259 }), 400);
  assert.equal(heapSizeMib({ env: { KINAN_HEAP_MIB: 'lots' }, limitMib: 512, defaultMib: 259 }), 307); // bad override ignored
  assert.equal(heapSizeMib({ env: { KINAN_HEAP_MIB: '10' }, limitMib: 512, defaultMib: 259 }), 307);
});

test('container limit is read from cgroup v2, then v1; "max" and unset mean none', () => {
  const files = (m) => (f) => { if (f in m) return m[f]; throw new Error('ENOENT'); };
  assert.equal(containerLimitMib(files({ '/sys/fs/cgroup/memory.max': `${512 * 1024 ** 2}\n` })), 512);
  assert.equal(containerLimitMib(files({ '/sys/fs/cgroup/memory.max': 'max\n' })), null);
  assert.equal(containerLimitMib(files({ '/sys/fs/cgroup/memory/memory.limit_in_bytes': `${1024 ** 3}` })), 1024);
  assert.equal(containerLimitMib(files({ '/sys/fs/cgroup/memory/memory.limit_in_bytes': '9223372036854771712' })), null);
  assert.equal(containerLimitMib(files({})), null);
});
