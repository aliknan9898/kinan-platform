'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-pwa-'));
process.env.KINAN_SHIP_MODE = 'demo';
delete process.env.DATABASE_URL;
const { server } = require('../src/server');
let base;
test.before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());

test('each app and install page advertise only their own manifest and working entry point', async () => {
  const identities = new Set();
  for (const app of ['shop', 'seller', 'reels', 'ship', 'admin', 'warehouse']) {
    const link = '/assets/' + app + '.webmanifest';
    const result = await fetch(base + link);
    assert.match(result.headers.get('content-type'), /application\/manifest\+json/);
    const manifest = await result.json();
    assert.equal(manifest.start_url, '/' + app);
    assert.ok(manifest.start_url.startsWith(manifest.scope));
    assert.equal(manifest.display, 'standalone');
    identities.add(manifest.id);
    for (const item of manifest.icons) assert.ok(fs.existsSync(path.join('public', item.src)));
    const download = '/download' + (app === 'shop' ? '' : '/' + app);
    for (const route of [manifest.start_url, download]) {
      const response = await fetch(base + route, { redirect: 'manual' });
      assert.equal(response.status, 200, route);
      const html = await response.text();
      assert.deepEqual([...html.matchAll(/rel="manifest" href="([^"]+)"/g)].map(m => m[1]), [link], route);
      assert.match(html, /\/assets\/fonts\.css/);
      if (route === download) {
        assert.ok(html.includes('data-app="' + manifest.start_url + '"'), route);
        assert.doesNotMatch(html, /\{\{|<!--\/?app:/);
      }
    }
  }
  assert.equal(identities.size, 6);
});
test('notification clicks keep external destinations out and preserve same-origin deep links', async () => {
  const handlers = {}, opened = [];
  const self = { location: new URL('https://kinan.example/sw.js'), addEventListener: (key, fn) => { handlers[key] = fn; },
    clients: { matchAll: async () => [], openWindow: u => opened.push(u) } };
  vm.runInNewContext(fs.readFileSync('public/sw.js', 'utf8'), { self, URL });
  for (const url of ['/shop#/orders', 'https://other.example/path', '/warehouse', '/admin#section/orders']) {
    let done;
    handlers.notificationclick({ notification: { close() {}, data: { url } }, waitUntil(p) { done = p; } });
    await done;
  }
  assert.deepEqual(opened.map(u => new URL(u).href), ['/shop#/orders', '/shop', '/warehouse', '/admin#section/orders'].map(u => self.location.origin + u));
});

test('staff app menus, storefront and Reels use canonical destinations', () => {
  const page = file => fs.readFileSync(path.join('public', file), 'utf8');
  const admin = page('admin.html');
  for (const destination of ['shop', 'reels', 'ship', 'seller', 'warehouse', 'download/admin']) {
    assert.ok(admin.includes('href="/' + destination + '"'), destination);
  }
  assert.doesNotMatch(page('warehouse.html'), /Install app|Admin dashboard|href="\/admin"/, 'the warehouse header has only the logo and the account button (owner decision, 23 Dec 2026)');
  assert.match(page('assets/common.js'), /href="\/shop">Kinan Shop/);
  assert.match(page('assets/reels.js'), /serviceWorker\.register\('\/sw\.js'\)/);
  assert.match(page('assets/reels.js'), /location.href = '\/shop#\/cart'/);
  assert.match(page('ship.html'), /href="\/shop"/);
});
