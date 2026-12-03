// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Alura keywords: relevant Etsy searches only (no brands, no other products), within the daily credit budget, paused on 402. Fake Alura API. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-alura-'));
delete process.env.DATABASE_URL;
process.env.ALURA_API_KEY = 'alura_sk_test';
process.env.ALURA_DAILY_CREDITS = '10';
const db = require('../src/db');

const calls = []; let mode = 'ok';
const kw = (id, keyword, etsy, google, level) => ({ object: 'research.keyword', id, keyword, language: 'en', volume: { etsy_monthly: etsy, google_monthly: google }, competition: { level, competing_listings: 100 }, trend: { change_3m: 0.1, change_yoy: 0 } });
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.hostname !== 'api.alura.io') return realFetch(url, opts);
  calls.push({ path: u.pathname, q: u.searchParams.getAll('q'), auth: opts.headers?.Authorization });
  const res = (status, body, cost) => ({ ok: status < 400, status, headers: new Headers({ 'alura-credits-cost': String(cost), 'alura-credits-remaining': '1900' }), json: async () => body });
  if (mode === 'empty') return res(402, { code: 'credits_exhausted', title: 'Credits exhausted' }, 0);
  if (u.pathname === '/v1/research/keywords') {
    const data = u.searchParams.getAll('q').map((q, i) => kw(`k${i}`, q, q.includes('dog') ? 900 : 40, 0, 'low'));
    return res(200, { object: 'list', data }, data.length);
  }
  if (/\/related$/.test(u.pathname)) return res(200, { object: 'list', data: [
    kw('r1', 'dog harness no pull', 2400, 1300, 'medium'), kw('r2', 'nike dog harness', 5000, 0, 'low'), kw('r3', 'cat litter box', 9000, 0, 'very_low'),
    kw('r4', 'small dog harness', 1200, 0, 'very_low'), kw('r5', 'dog harnesses', 300, 0, 'low'), kw('r6', 'no pull harness', 5, 0, 'low')] }, 1);
  return res(404, { code: 'not_found' }, 0);
};

test('picks relevant Etsy searches, skips brands and other products, keeps the old keywords', async () => {
  const seller = require('../src/services/buyforme').systemSeller();
  const l = db.listings.insert({ seller_id: seller.id, status: 'active', title: 'Reflective Dog Harness No Pull Small', keywords: ['dog vest'], currency: 'usd', skus: [{ mp_sku_id: 'a', price: 9, stock: 3 }] });
  const r = await require('../src/services/alura').improve(l.id);
  const words = r.top.map((x) => x.text);
  assert.ok(words.includes('dog harness no pull') && words.includes('small dog harness'), words.join(', '));
  assert.ok(!words.some((w) => /nike|cat litter/.test(w)), 'no brands, no other products');
  assert.ok(!words.includes('no pull harness'), 'too few searches');
  assert.equal(words.filter((w) => /^dog harness(es)?$/.test(w)).length <= 1, true, 'plural duplicates collapse');
  const saved = db.listings.get(l.id);
  assert.ok(saved.keywords.includes('dog vest'), 'existing keywords stay'); assert.ok(saved.keywords.length <= 16);
  assert.ok(saved.alura_kw.top.length > 0);
  assert.equal(calls[0].auth, 'Bearer alura_sk_test');
});

test('daily credit budget and a 402 pause stop the hourly job', async () => {
  const a = require('../src/services/alura');
  const seller = require('../src/services/buyforme').systemSeller();
  for (let i = 0; i < 6; i++) db.listings.insert({ seller_id: seller.id, status: 'active', title: `Dog Collar Leather Brown ${i}`, currency: 'usd', skus: [{ mp_sku_id: 'b', price: 9, stock: 3 }], created_at: Date.now() + i });
  await a.tick({ max: 10 });
  assert.ok(a.status().used_today <= 10, `spent ${a.status().used_today}`);
  assert.ok(db.listings.all((l) => l.title.startsWith('Dog Collar') && !l.alura_kw).length > 0, 'stops when the day\'s credits are used');
  // next day: credits exhausted on Alura → paused, no more calls
  db.settings.update('alura_state', { day: '2000-01-01', used: 0 });
  mode = 'empty'; const before = calls.length;
  await a.tick({ max: 10 });
  assert.ok(a.status().paused_until > Date.now()); assert.match(a.status().last_error, /Credits exhausted/);
  const n = calls.length; await a.tick({ max: 10 }); assert.equal(calls.length, n, 'paused: no further calls');
  assert.ok(n - before <= 1);
});

test('without a key nothing runs', async () => {
  const key = process.env.ALURA_API_KEY; delete process.env.ALURA_API_KEY;
  const a = require('../src/services/alura');
  assert.equal(a.configured(), false); assert.deepEqual(await a.tick(), { skipped: true });
  process.env.ALURA_API_KEY = key;
});
