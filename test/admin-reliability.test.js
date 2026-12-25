'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-admin-reliability-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
delete process.env.PG_URL;
delete process.env.DEEPL_API_KEY;
const { after } = require('node:test');
after(() => fs.rmSync(dir, { recursive: true, force: true }));

const db = require('../src/db');
const admin = require('../src/services/admin/admin');
const exceptions = require('../src/services/orders/exceptions');
const platforms = require('../src/services/catalog/platforms');

test('overview, exception counts and product catalogue read without copying listing payloads', (t) => {
  db.listings.insert({ id: 'active-product', status: 'active', source: 'manual', title: 'Active product',
    price_alert: { skus: ['sku'], paused: true, at: 100 }, sync_error: 'timed out', skus: [] });
  db.listings.insert({ id: 'pending-product', status: 'pending_review', source: 'manual', title: 'Pending product', skus: [] });
  db.orders.insert({ status: 'attention', total: 5, paid_at: Date.now() });
  t.mock.method(db.listings, 'all', () => { throw new Error('Deep copy of listing collection'); });
  const result = admin.overview();
  assert.equal(result.kpis.listings, 1);
  assert.equal(result.kpis.listings_pending, 1);
  assert.equal(result.kpis.orders_30d, 1);
  assert.ok(result.alerts.some(({ text }) => text.includes('cost more than')));
  assert.deepEqual(exceptions.summary(), { total: 3, urgent: 1 });
  assert.equal(platforms.summary().find(({ id }) => id === 'manual').total, 2);
  assert.equal(platforms.products('manual', { q: 'active' }).items[0].id, 'active-product');
});

test('product review pages bound the payload and preserve the legacy array response', (t) => {
  for (let i = 0; i < 30; i++) db.listings.insert({
    id: 'review-' + i, status: 'pending_review', created_at: i + 1, title: 'Test ' + i,
    description: 'Unused product description', images: ['first-image', 'second-image'],
    skus: [{ price: 10, cost_sale: 5, stock: 7 }]
  });
  const legacy = admin.listings({ status: 'pending_review' });
  assert.equal(legacy.length, 31);
  assert.equal(legacy.find(({ id }) => id === 'review-0').description, 'Unused product description');

  t.mock.method(db.listings, 'all', () => { throw new Error('Deep copy of listing collection'); });
  const first = admin.listings({ status: 'pending_review', page: '1' });
  const last = admin.listings({ status: 'pending_review', page: '999999' });
  assert.equal(first.items.length, 25);
  assert.equal(first.items[1].id, 'review-29');
  assert.equal(first.items[1].description, undefined);
  assert.deepEqual(first.items[1].images, ['first-image']);
  assert.equal(first.items[1].skus[0].margin_pct, 50);
  assert.equal(last.page, 2);
  assert.equal(last.total, 31);
  assert.equal(last.items.length, 6);
  assert.equal(last.items.at(-1).id, 'review-0');
});

test('gateway responses without a status phrase produce a readable error', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/admin.html'), 'utf8');
  const source = html.slice(html.indexOf('async function api('), html.indexOf('function showLogin('));
  const api = vm.runInNewContext(source + '\napi', {
    fetch: async () => new Response('<html>Bad Gateway</html>', { status: 502 }),
    KinanLang: { t: (message) => message }
  });
  await assert.rejects(api('/api/admin/overview'), /Request failed \(HTTP 502\)/);
});

test('the status cards and exception count stay usable when overview fails', async () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/admin.html'), 'utf8');
  const source = html.slice(html.indexOf('  async overview(v) {'), html.indexOf("  async 'ai-tools'(v) {"));
  const cards = [];
  const statusArea = { append: (card) => cards.push(card) };
  const metrics = {};
  const search = { addEventListener() {} };
  const nodes = { '.today': statusArea, '.overview-data': metrics, '.admin-directory-search': search, '.overview-action': null };
  const view = { querySelector: (selector) => nodes[selector], querySelectorAll: () => [] };
  const calls = [];
  const routes = {
    '/api/admin/exceptions?summary=1': { total: 8, urgent: 2 },
    '/api/app-status': { checkout: true, payments_paused: true }
  };
  const renderer = vm.runInNewContext(`({ ${source} }).overview`, {
    renderSeq: 1, AbortSignal, document: { createElement: () => ({ dataset: {} }) },
    api: async (route) => {
      calls.push(route);
      if (route === '/api/admin/overview') throw new Error('Bad Gateway');
      return routes[route];
    },
    NAV_GROUPS: [['Workspace', ['overview', 'control', 'exceptions']], ['Pricing & finance', ['pricing']]],
    sectionLabel: (id) => ({ control: 'Control centre', exceptions: 'Exceptions' }[id]),
    KinanLang: { t: (message) => message },
    adminLabel: (key, label) => label, esc: String, isAdmin: () => false
  });
  await renderer(view);
  assert.doesNotMatch(view.innerHTML, /Manage KINAN/, 'sections live in the sidebar, not on the landing view');
  assert.match(metrics.innerHTML, /temporarily unavailable/);
  assert.match(metrics.innerHTML, /data-reload/);
  assert.match(cards.find((card) => card.dataset.go === 'control').innerHTML, /Paused.*Checkout/);
  assert.match(cards.find((card) => card.dataset.go === 'exceptions').innerHTML, /<b>8<\/b>.*2 · Urgent/);
  assert.equal(calls.filter((route) => route === '/api/admin/overview').length, 1);
});
