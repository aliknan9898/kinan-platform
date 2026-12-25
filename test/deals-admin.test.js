'use strict';
/* Admin → Deals & sales: settings (count, biggest discount, pause), adding/removing a product in today's deals
   (never under the margin floor), and sale campaigns added from Admin. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'deals-admin-'));
for (const k of ['GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY', 'DEALS_COUNT', 'DEALS_MAX_PCT', 'CAMPAIGNS_JSON']) delete process.env[k];
const db = require('../src/db');
const deals = require('../src/services/catalog/deals');
const campaigns = require('../src/services/storefront/campaigns');

db.users.insert({ id: 'u1', email: 's@x.com', role: 'seller', status: 'active' });
db.sellers.insert({ id: 's1', user_id: 'u1', status: 'active', shop_name: 'Atlas', commission_pct: 10 });
db.sellers.insert({ id: 's2', user_id: 'u1', status: 'paused', shop_name: 'Off', commission_pct: 10 });
const item = (id, extra = {}) => db.listings.insert({ id, seller_id: 's1', status: 'active', title: `Lamp ${id}`, currency: 'USD', images: ['https://x/1.jpg'], category: 'home',
  skus: [{ mp_sku_id: `${id}k`, props: '', price: 20, cost_sale: 10, stock: 9 }], created_at: Date.now(), ...extra });
for (let i = 0; i < 20; i++) item(`lst_d${i}`);
item('lst_thin', { skus: [{ mp_sku_id: 'tk', props: '', price: 20, cost_sale: 17, stock: 9 }] }); // 17×1.2 = 20.4 > 20: no room
item('lst_nocost', { skus: [{ mp_sku_id: 'nk', props: '', price: 20, stock: 9 }] });
item('lst_off', { seller_id: 's2' });
item('lst_nopic', { images: [] });

test('settings change how many deals and how deep; bad values are refused', async () => {
  assert.strictEqual(deals.adminView().effective.count, 12);
  deals.setPrefs({ count: 5, max_pct: 30 });
  const v = deals.adminView();
  assert.deepStrictEqual([v.effective.count, v.effective.max_pct], [5, 30]);
  const d = await deals.tick({ force: true });
  assert.strictEqual(d.items.length, 5);
  assert.ok(d.items.every((x) => x.pct <= 30 && x.pct >= 10));
  assert.throws(() => deals.setPrefs({ count: 41 }), /0 to 40/);
  assert.throws(() => deals.setPrefs({ max_pct: 80 }), /10% to 50%/);
  deals.setPrefs({ count: null, max_pct: null });
  assert.strictEqual(deals.adminView().effective.count, 12, 'empty = back to the default');
});

test('pause switches every deal price off at once; resume brings them back', async () => {
  const d = await deals.tick({ force: true });
  const l = db.listings.get(d.items[0].id);
  assert.ok(deals.priceOf(l, l.skus[0]) < 20);
  deals.setPrefs({ paused: true });
  assert.strictEqual(deals.current(), null);
  assert.strictEqual(deals.publicDeals(), null);
  assert.strictEqual(deals.priceOf(l, l.skus[0]), 20, 'normal price while paused');
  assert.strictEqual(deals.adminView().live, false);
  deals.setPrefs({ paused: false });
  assert.ok(deals.priceOf(l, l.skus[0]) < 20);
});

test('add a product by id or link (capped by its margin), remove it again', async () => {
  await deals.tick({ force: true });
  const out = deals.addItem('https://kinan.shop/#/p/lst_d19', 45);
  assert.strictEqual(out.id, 'lst_d19');
  // cost 10 × 1.2 = 12 on a price of 20 → at most 40% off
  assert.deepStrictEqual([out.pct, out.capped], [40, true]);
  const l = db.listings.get('lst_d19');
  assert.strictEqual(deals.priceOf(l, l.skus[0]), 12, 'never under the margin floor');
  assert.ok(deals.adminView().items.find((x) => x.id === 'lst_d19').by_admin);
  assert.strictEqual(deals.addItem('lst_d19', 15).pct, 15, 'changing the discount replaces it');
  assert.strictEqual(deals.current().items.filter((x) => x.id === 'lst_d19').length, 1);
  deals.removeItem('lst_d19');
  assert.ok(!deals.current().items.some((x) => x.id === 'lst_d19'));
  assert.strictEqual(deals.dealFor(l), null);
  assert.throws(() => deals.removeItem('lst_d19'), /not in today/);
});

test('products that cannot be a deal are refused', async () => {
  await deals.tick({ force: true });
  assert.throws(() => deals.addItem('lst_thin'), /margin/);
  assert.throws(() => deals.addItem('lst_off'), /not active/);
  assert.throws(() => deals.addItem('lst_nopic'), /photo/);
  assert.throws(() => deals.addItem('nope'), /No live product/);
  assert.throws(() => deals.addItem(''), /Paste/);
  assert.strictEqual(deals.addItem('lst_nocost', 50).pct, 20, 'no known cost: no deeper than the usual daily maximum');
});

test('sale campaigns from Admin: add, no overlap, delete; the built-in one stays', () => {
  const now = Date.now();
  const day = (n) => { const t = new Date(now + n * 86400e3); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}T00:00`; };
  const c = campaigns.create({ name: 'Christmas Sale', name_ar: 'تخفيضات الكريسماس', start: day(10), end: day(18), count: 30, max_pct: 30, teaser_days: 3 });
  assert.match(c.id, /^christmassale\d{4}$/);
  assert.throws(() => campaigns.create({ name: 'Clash', start: day(12), end: day(20) }), /overlaps/);
  assert.throws(() => campaigns.create({ name: 'Back', start: day(25), end: day(24) }), /end after/);
  assert.throws(() => campaigns.create({ name: 'Long', start: day(30), end: day(70) }), /31 days/);
  assert.throws(() => campaigns.create({ name: 'Deep', start: day(30), end: day(32), max_pct: 90 }), /10% to 60%/);
  const list = campaigns.adminList(now);
  const mine = list.find((x) => x.id === c.id);
  assert.strictEqual(mine.state, 'planned'); assert.strictEqual(mine.editable, true);
  assert.strictEqual(list.find((x) => x.id === 'blackfriday2026').editable, false);
  assert.strictEqual(campaigns.active(campaigns.maltaTime(day(11))).id, c.id, 'it runs between its dates');
  assert.throws(() => campaigns.remove('blackfriday2026'), /Only a sale added here/);
  campaigns.remove(c.id);
  assert.ok(!campaigns.adminList().some((x) => x.id === c.id));
});

test('a live campaign from Admin sets the deals count and depth', async () => {
  const now = Date.now();
  const iso = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}T00:00`; };
  const c = campaigns.create({ name: 'Flash', start: iso(now - 86400e3), end: iso(now + 3 * 86400e3), count: 8, max_pct: 35 });
  const v = deals.adminView();
  assert.deepStrictEqual([v.effective.count, v.effective.max_pct], [8, 35]);
  assert.strictEqual(v.campaign.id, c.id);
  const d = await deals.tick();
  assert.strictEqual(d.campaign, c.id, 'the campaign starting replaces the day’s deals');
  assert.strictEqual(d.items.length, 8);
  campaigns.remove(c.id);
});

test('admin routes exist and are admin-only', () => {
  const src = require('./support/server-source').serverSource();
  for (const r of ["'GET', '/api/admin/deals', ADMIN", "'PUT', '/api/admin/deals/settings', ADMIN", "'POST', '/api/admin/deals/refresh', ADMIN", "'POST', '/api/admin/deals/items', ADMIN",
    "'DELETE', '/api/admin/deals/items/:id', ADMIN", "'POST', '/api/admin/campaigns', ADMIN", "'DELETE', '/api/admin/campaigns/:id', ADMIN"]) assert.ok(src.includes(r), r);
});
