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
const catalogue = require('../src/services/catalog/weeklyCatalogue');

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
  assert.equal(edition.sections.length, 10);
  assert.deepEqual(edition.sections.filter((s) => s.items.length).map((s) => s.id), ['home', 'toys']);
  assert.deepEqual(edition.sections.find((s) => s.id === 'home').items.map((p) => p.id), ['1', '0', '8', '7', '6', '5', '4', '3']);
  assert.equal(edition.sections.find((s) => s.id === 'home').items[0].highlight, 'popular');
  assert.equal(edition.sections.find((s) => s.id === 'home').items[2].highlight, 'recent');
});

test('one weekly PDF per subscribed active customer; no sends before the delivery window', async (t) => {
  const home = { id: 'test-mug', title: 'Ceramic mug', title_ar: 'كوب سيراميك', min_price: 8, currency: 'USD', highlight: 'recent' };
  const edition = { week: '2026-11-30', section_count: 10, sections: [
    { id: 'home', en: 'Home & kitchen', ar: 'المنزل والمطبخ', items: [home] },
    { id: 'toys', en: 'Toys', ar: 'ألعاب', items: [{ ...home, id: 'test-toy', title: 'Toy' }] }
  ] };
  db.settings.insert({ id: 'weekly_catalogue', edition });
  db.users.insert({ id: 'yes', role: 'buyer', status: 'active', email: 'yes@example.test', weekly_catalogue: true, weekly_catalogue_lang: 'ar' });
  db.users.insert({ id: 'no', role: 'buyer', status: 'active', email: 'no@example.test', weekly_catalogue: false });
  db.users.insert({ id: 'staff', role: 'warehouse', status: 'active', email: 'staff@example.test', weekly_catalogue: true });
  const calls = [];
  t.mock.method(require('../src/services/catalog/catalog'), 'browse', () => ({
    items: edition.sections.flatMap((section) => section.items.map((p) => ({
      ...p, skus: [{ price: p.min_price, in_stock: true }]
    })))
  }));
  t.mock.method(mailer, 'enabled', () => true);
  t.mock.method(mailer, 'send', async (message) => { calls.push(message); return { status: 'sent' }; });
  await catalogue.tick(Date.UTC(2026, 10, 30, 7, 59));
  assert.equal(calls.length, 0);
  await catalogue.tick(Date.UTC(2026, 10, 30, 8));
  await catalogue.tick(Date.UTC(2026, 11, 1, 8));
  assert.deepEqual(calls.map((m) => m.to), ['yes@example.test']);
  const file = Buffer.from(calls[0].attachments[0].content, 'base64');
  assert.match(file.toString('latin1'), /^%PDF-1\.7/);
  assert.match(file.toString('latin1'), /IBMPlexSansArabic/);
  assert.match(file.toString('latin1'), /\/Count 2/);
  assert.match(calls[0].attachments[0].name, /-ar\.pdf$/);
});


test('signed-in preferences control PDF language, currency and confirmed delivery prices', (t) => {
  const { config } = require('../src/config');
  const fx = require('../src/services/money/fx');
  t.mock.method(fx, 'chargeRate', (currency) => currency === 'GBP' ? 0.8 : 1);
  const preference = catalogue.readerPreferences({ lang: 'ar', weekly_catalogue_lang: 'en', delivery_country: 'MT', display_currency: 'GBP' });
  assert.equal(preference.language, 'ar');
  assert.equal(preference.country, 'MT');
  assert.equal(preference.currency, 'GBP');
  const input = { week: '2026-11-30', sections: [{ id: 'home', items: [{ id: 'item' }, { id: 'unavailable' }] }] };
  t.mock.method(require('../src/services/catalog/catalog'), 'browse', ({ country }) => {
    assert.equal(country, 'MT');
    return { items: [{ id: 'item', currency: config.currency, min_price: 10, delivered_price: 15,
      skus: [{ price: 10, in_stock: true }], title: 'Lamp' }] };
  });
  const result = catalogue.personalize(input, preference);
  assert.equal(result.sections[0].items.length, 1);
  assert.deepEqual(result.sections[0].items.map((item) => [item.min_price, item.currency, item.delivered]), [[12, 'GBP', true]]);
});

test('PDF photo source only permits known HTTPS image hosts without redirects', () => {
  const { remotePhoto } = require('../src/services/catalog/cataloguePhotos');
  assert.equal(remotePhoto('https://img.alicdn.com/item.jpg').hostname, 'img.alicdn.com');
  assert.equal(remotePhoto('https://alicdn.com.evil.example/image.jpg'), null);
  assert.equal(remotePhoto('http://127.0.0.1/image.jpg'), null);
  assert.equal(remotePhoto('https://user:pass@img.alicdn.com/item.jpg'), null);
});

test('catalogue uses the account session and keeps personalised responses out of shared caches', async (t) => {
  const auth = require('../src/auth');
  const { server } = require('../src/server');
  const { config } = require('../src/config');
  const fx = require('../src/services/money/fx');
  const edition = { week: '2026-11-30', sections: [{ id: 'home', en: 'Home', ar: 'المنزل', items: [{ id: 'fixture' }] }] };
  t.mock.method(catalogue, 'current', () => edition);
  t.mock.method(fx, 'chargeRate', (currency) => currency === 'EUR' ? 0.9 : 1);
  t.mock.method(require('../src/services/catalog/catalog'), 'browse', ({ country }) => ({
    items: [{ id: 'fixture', title: 'Lamp', title_ar: 'مصباح', currency: config.currency, min_price: 10,
      ...(country === 'MT' ? { delivered_price: 20 } : {}),
      skus: [{ price: 10, in_stock: true }] }]
  }));
  const buyer = db.users.insert({ email: 'account@example.test', status: 'active', role: 'buyer', lang: 'ar', delivery_country: 'MT' });
  const session = auth.createSession(buyer);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/catalogue/weekly';
  const guest = await fetch(url);
  const guestData = await guest.json();
  assert.equal(guestData.language, 'en');
  assert.equal(guestData.sections[0].items[0].delivered, false);
  const headers = { Cookie: 'sid=' + session.token };
  const signedIn = await fetch(url, { headers });
  const personal = await signedIn.json();
  assert.equal(signedIn.headers.get('cache-control'), 'no-store');
  assert.equal(personal.language, 'ar');
  assert.equal(personal.sections[0].items[0].min_price, 18);
  assert.equal(personal.sections[0].items[0].currency, 'EUR');
  const pdf = await fetch(url + '/pdf', { headers });
  assert.equal(pdf.status, 200);
  assert.match(pdf.headers.get('content-disposition'), /-ar\.pdf/);
  assert.equal(pdf.headers.get('cache-control'), 'private, no-store');
  await pdf.arrayBuffer();
});


test('the weekly catalogue PDF has exactly ten category pages even if an eligibility filter empties a section', () => {
  const edition = catalogue.assemble(Date.UTC(2026, 10, 30), [], []);
  const personal = catalogue.personalize(edition, catalogue.readerPreferences({ lang: 'ar' }));
  assert.equal(personal.sections.length, 10);
  const file = catalogue.formatPdf(personal, 'ar');
  assert.match(file.body.toString('latin1'), /\/Count 10\b/);
});

test('PDF embeds R2 WebP, local PNG and fallback product gallery photos as compact JPEGs', async (t) => {
  const sharp = require('sharp');
  const cataloguePhotos = require('../src/services/catalog/cataloguePhotos');
  const catalogue = require('../src/services/catalog/catalog');
  const source = sharp({ create: { width: 850, height: 900, channels: 4, background: '#008b5a' } });
  const png = await source.clone().png().toBuffer();
  const webp = await source.clone().webp().toBuffer();
  const previous = process.env.R2_PUBLIC_URL;
  process.env.R2_PUBLIC_URL = 'https://catalogue-cdn.example.test';
  t.after(() => {
    if (previous === undefined) delete process.env.R2_PUBLIC_URL;
    else process.env.R2_PUBLIC_URL = previous;
  });
  const r2 = 'https://catalogue-cdn.example.test/p/abcdef.webp';
  const original = 'https://img.alicdn.com/item-original.png';
  const requests = [];
  t.mock.method(catalogue, 'imageData', () => ({ type: 'image/png', body: png }));
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push(String(url));
    assert.equal(options.redirect, 'error');
    if (String(url) === r2) return new Response(webp, { headers: { 'Content-Type': 'image/webp' } });
    if (String(url) === original) return new Response(png, { headers: { 'Content-Type': 'image/png' } });
    return new Response(null, { status: 404 });
  });
  const items = [
    { id: 'pdf-r2', images: [r2] },
    { id: 'pdf-local', images: ['/img/l/pdf-local/0'] },
    { id: 'pdf-gallery', images: ['https://unknown.example/blocked.png', original] }
  ].map((item) => ({ ...item, title: 'Fixture photo', currency: 'USD', min_price: 10 }));
  const edition = { week: '2026-11-30', sections: [{ en: 'Home', ar: 'المنزل', items }] };
  const photos = await cataloguePhotos.editionPhotos(edition);
  assert.equal(photos.size, 3);
  assert.deepEqual(requests.sort(), [r2, original, original + '_350x350q75.jpg'].sort());
  for (const body of photos.values()) {
    const meta = await sharp(body).metadata();
    assert.equal(meta.format, 'jpeg');
    assert.ok(meta.width <= 420);
    assert.ok(body.length <= 60 * 1024);
  }
  const pdf = require('../src/services/catalog/weeklyCatalogue').formatPdf(edition, 'en', { photos });
  const embedded = pdf.body.toString('latin1').match(/\/Subtype \/Image/g);
  assert.equal(embedded.length, 4, 'three product photos and the KINAN logo');
});
