'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'weekly-catalogue-'));
delete process.env.DATABASE_URL;
const db = require('../src/db');
const mailer = require('../src/mailer');
const catalogue = require('../src/services/weeklyCatalogue');

test('rolls over on Monday in Malta and ranks each category by paid units and recency', () => {
  const week = Date.UTC(2026, 10, 30);
  assert.equal(catalogue.weekStart(Date.UTC(2026, 10, 29, 22, 59)), week - 7 * 86400e3);
  assert.equal(catalogue.weekStart(Date.UTC(2026, 10, 29, 23)), week);
  const items = Array.from({ length: 10 }, (_, i) => ({ id: String(i), category: i === 9 ? 'toys' : 'home', listed_at: i }));
  const edition = catalogue.assemble(week, items, [
    { paid_at: week - 86400e3, status: 'paid', lines: [{ listing_id: '0', qty: 6 }, { listing_id: '1', qty: 12 }] },
    { paid_at: week - 86400e3, status: 'refunded', lines: [{ listing_id: '2', qty: 90 }] },
    { paid_at: week - 3600e3, status: 'paid', lines: [{ listing_id: '3', qty: 90 }] }
  ]);
  assert.deepEqual(edition.sections.map((s) => s.id), ['home', 'toys']);
  assert.deepEqual(edition.sections[0].items.map((p) => p.id), ['1', '0', '8', '7', '6', '5']);
  assert.equal(edition.sections[0].items[0].highlight, 'popular');
  assert.equal(edition.sections[0].items[2].highlight, 'recent');
});

test('one weekly PDF per subscribed active customer; no sends before the delivery window', async (t) => {
  const home = { id: 'test-mug', title: 'Ceramic mug', title_ar: 'كوب سيراميك', min_price: 8, currency: 'USD', highlight: 'recent' };
  const edition = { week: '2026-11-30', sections: [
    { id: 'home', en: 'Home & kitchen', ar: 'المنزل والمطبخ', items: [home] },
    { id: 'toys', en: 'Toys', ar: 'ألعاب', items: [{ ...home, id: 'test-toy', title: 'Toy' }] }
  ] };
  db.settings.insert({ id: 'weekly_catalogue', edition });
  db.users.insert({ id: 'yes', role: 'buyer', status: 'active', email: 'yes@example.test', weekly_catalogue: true, weekly_catalogue_lang: 'ar' });
  db.users.insert({ id: 'no', role: 'buyer', status: 'active', email: 'no@example.test', weekly_catalogue: false });
  db.users.insert({ id: 'staff', role: 'warehouse', status: 'active', email: 'staff@example.test', weekly_catalogue: true });
  const calls = [];
  t.mock.method(mailer, 'enabled', () => true);
  t.mock.method(mailer, 'send', async (message) => { calls.push(message); return { status: 'sent' }; });
  await catalogue.tick(Date.UTC(2026, 10, 30, 7, 59));
  assert.equal(calls.length, 0);
  await catalogue.tick(Date.UTC(2026, 10, 30, 8));
  await catalogue.tick(Date.UTC(2026, 11, 1, 8));
  assert.deepEqual(calls.map((m) => m.to), ['yes@example.test']);
  const file = Buffer.from(calls[0].attachments[0].content, 'base64');
  assert.match(file.toString('latin1'), /^%PDF-1\.7/);
  assert.match(file.toString('latin1'), /\/Count 2/);
  assert.match(calls[0].attachments[0].name, /-ar\.pdf$/);
});
