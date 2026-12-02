'use strict';
/* HEAD requests (bank link checks, uptime monitors) get the same status as GET, without a body. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'head-'));
const { server } = require('../src/server');

test('HEAD / and other pages answer 200 like GET, with no body', async (t) => {
  await new Promise((r) => server.listen(0, r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const p of ['/', '/shop', '/legal', '/terms', '/privacy', '/seller', '/healthz']) {
    const g = await fetch(base + p, { redirect: 'manual' });
    const h = await fetch(base + p, { method: 'HEAD', redirect: 'manual' });
    assert.strictEqual(h.status, g.status, `HEAD ${p}: ${h.status} vs GET ${g.status}`);
    assert.ok(g.status < 400, `GET ${p} ${g.status}`);
    assert.strictEqual((await h.text()).length, 0, `HEAD ${p} has no body`);
  }
  const missing = await fetch(base + '/no-such-page-xyz', { method: 'HEAD' });
  assert.strictEqual(missing.status, 404);
});
