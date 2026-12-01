// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const { test, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-amazon-keywords-'));
process.env.DATA_DIR = dir;
delete process.env.DATABASE_URL;
const db = require('../src/db');
const amazon = require('../src/services/amazonKeywords');
const realFetch = global.fetch;
const stateId = 'amazon_kw_state';
const calls = [];
let responseFor;

const candidates = [
  ['dog harness no pull', 800],
  ['dog harness', 700],
  ['harnesses dog', 650],
  ['small dog harness', 300],
  ['nike dog harness', 9000],
  ['logitech dog harness', 9000],
  ['cat harness', 9000],
  ['dog harness xl', 100],
  ['dog harness xx', 9000],
  ['dog vest', 49],
  ['red blue green white black yellow grey silver gold pink dog harness', 500]
];

function response(status, data) {
  return new Response(JSON.stringify(data), { status });
}

function envelope(result, cost, statusCode = 20000, statusMessage = 'Ok.') {
  return response(200, {
    status_code: 20000,
    cost,
    tasks: [{ status_code: statusCode, status_message: statusMessage, cost, result: [result] }]
  });
}

function success(call) {
  if (call.endpoint === 'related_keywords') {
    return envelope({
      seed_keyword_data: { keyword: call.params.keyword, keyword_info: { search_volume: 9999 } },
      items: candidates.map(([keyword]) => ({ keyword_data: { keyword, keyword_info: { search_volume: 9999 } } }))
    }, 0.01332);
  }
  assert.equal(call.endpoint, 'bulk_search_volume');
  return envelope({
    items: candidates.filter(([keyword]) => call.params.keywords.includes(keyword))
      .map(([keyword, search_volume]) => ({ keyword, search_volume }))
  }, 0.01284);
}

beforeEach(() => {
  for (const listing of db.listings.all()) db.listings.remove(listing.id);
  if (db.settings.get(stateId)) db.settings.remove(stateId);
  delete process.env.AMAZON_KW_LOCATION;
  delete process.env.AMAZON_KW_LANGUAGE;
  delete process.env.AMAZON_KW_DAILY_USD;
  process.env.DATAFORSEO_LOGIN = 'fake-user';
  process.env.DATAFORSEO_PASSWORD = 'fake-password';
  calls.length = 0;
  responseFor = success;
  global.fetch = async (url, options) => {
    const endpoint = /^https:\/\/api\.dataforseo\.com\/v3\/dataforseo_labs\/amazon\/(\w+)\/live$/.exec(url)?.[1];
    assert.ok(endpoint);
    const params = JSON.parse(options.body);
    assert.equal(params.length, 1);
    const call = { endpoint, params: params[0], options };
    calls.push(call);
    return responseFor(call);
  };
});

after(() => {
  global.fetch = realFetch;
  fs.rmSync(dir, { recursive: true, force: true });
});

const product = (overrides = {}) => db.listings.insert({ status: 'active',
  title: 'Reflective Nike Logitech Dog Harness No Pull Small', keywords: ['Dog vest', 'harness dog'], ...overrides });

test('uses UK volume, filters brands, unrelated words and low volume, and collapses plural and word-order variants', async () => {
  const listing = product();
  const result = await amazon.improve(listing.id);
  assert.deepEqual(result.top, [
    { text: 'dog harness no pull', volume: 800, competition: null },
    { text: 'dog harness', volume: 700, competition: null },
    { text: 'small dog harness', volume: 300, competition: null },
    { text: 'dog harness xl', volume: 100, competition: null }
  ]);
  assert.deepEqual(result.keywords, [...result.top.map((idea) => idea.text), 'Dog vest']);
  assert.ok(calls.length <= 4);
  const related = calls.filter((call) => call.endpoint === 'related_keywords');
  assert.ok(related.length > 0 && related.length <= 3);
  assert.equal(related[0].options.headers.Authorization, 'Basic ' + Buffer.from('fake-user:fake-password').toString('base64'));
  for (const { params } of related) {
    assert.equal(params.location_name, 'United States');
    assert.equal(params.include_seed_keyword, true);
    assert.doesNotMatch(params.keyword, /nike|logitech/i);
  }
  const bulk = calls.at(-1);
  assert.equal(bulk.params.location_name, 'United Kingdom');
  assert.equal(bulk.params.language_code, 'en');
  assert.ok(!bulk.params.keywords.some((text) => /nike|logitech|cat|xx/.test(text)));
  const saved = db.listings.get(listing.id).amazon_kw;
  assert.ok(saved.at > 0);
  assert.deepEqual(saved.market, { location: 'United Kingdom', language: 'en' });
  assert.deepEqual(saved.seeds, related.map((call) => call.params.keyword));
  assert.deepEqual(saved.top, result.top);
  assert.equal((await amazon.status()).top[0].volume, 800);
});

test('direct markets use Related Keywords volumes, prepend at most eight, and preserve the latest edits up to 16', async () => {
  process.env.AMAZON_KW_LOCATION = 'United States';
  const listing = product({ title: 'Dog Harness', keywords: ['canine vest'] });
  const old = Array.from({ length: 16 }, (_, index) => `old keyword ${index}`);
  responseFor = ({ endpoint }) => {
    assert.equal(endpoint, 'related_keywords');
    db.listings.update(listing.id, { keywords: old });
    return envelope({
      items: ['blue', 'green', 'grey', 'silver', 'white', 'black', 'red', 'pink', 'gold', 'small'].map((color, i) => ({
        keyword_data: { keyword: `${color} dog harness`, keyword_info: { search_volume: 100 - i } }
      }))
    }, 0.0132);
  };
  const result = await amazon.improve(listing.id);
  assert.equal(result.top.length, 8);
  assert.equal(result.keywords.length, 16);
  assert.deepEqual(result.keywords.slice(8), old.slice(0, 8));
});

test('hourly job processes only active, missing or older-than-90-day listings', async () => {
  const fresh = product({ amazon_kw: { at: Date.now() } });
  const stale = product({ amazon_kw: { at: Date.now() - 91 * 86400e3 } });
  const missing = product();
  const inactive = product({ status: 'draft' });
  assert.deepEqual(await amazon.tick(), { done: 2, failed: 0 });
  assert.equal(db.listings.get(fresh.id).amazon_kw.at, fresh.amazon_kw.at);
  assert.ok(db.listings.get(stale.id).amazon_kw.at > stale.amazon_kw.at);
  assert.ok(db.listings.get(missing.id).amazon_kw.at);
  assert.equal(db.listings.get(inactive.id).amazon_kw, undefined);
  const count = calls.length;
  await assert.rejects(amazon.improve(inactive.id), { status: 409 });
  assert.equal(calls.length, count);
});

test('daily cap reserves a complete batch of requests and also applies to manual updates', async () => {
  process.env.AMAZON_KW_DAILY_USD = '0.070';
  const listings = [product(), product(), product()];
  assert.deepEqual(await amazon.tick(), { done: 1, failed: 0 });
  assert.equal((await amazon.status()).used_today, 0.0528);
  assert.ok((await amazon.status()).used_today <= 0.07);
  assert.equal(listings.filter((listing) => db.listings.get(listing.id).amazon_kw).length, 1);
  const count = calls.length;
  await assert.rejects(amazon.improve(listings[2].id), { status: 429 });
  assert.equal(calls.length, count);
  db.settings.update(stateId, { day: '2000-01-01' });
  assert.equal((await amazon.tick()).done, 1);
});

for (const [label, failure] of [
  ['HTTP 402', () => response(402, { cost: 0 })],
  ['provider insufficient funds', () => envelope(null, 0, 40200, 'Insufficient funds')],
  ['HTTP 401', () => response(401, { cost: 0 })],
  ['HTTP 429', () => response(429, { cost: 0 })]
]) {
  test(`pauses the batch and manual requests on ${label}`, async () => {
    const listing = product();
    product();
    responseFor = failure;
    assert.deepEqual(await amazon.tick(), { done: 0, failed: 1 });
    assert.ok(db.settings.get(stateId).blocked_until > Date.now());
    assert.deepEqual(await amazon.tick(), { skipped: true });
    await assert.rejects(amazon.improve(listing.id), { status: 429 });
    assert.equal(calls.length, 1);
    assert.equal(db.listings.get(listing.id).amazon_kw, undefined);
  });
}

test('no inquiries or writes without both credentials', async () => {
  const listing = product();
  delete process.env.DATAFORSEO_PASSWORD;
  assert.deepEqual(await amazon.tick(), { skipped: true });
  assert.equal((await amazon.status()).configured, false);
  await assert.rejects(amazon.improve(listing.id), { status: 409 });
  assert.equal(calls.length, 0);
  assert.equal(db.settings.get(stateId), undefined);
  assert.equal(db.listings.get(listing.id).amazon_kw, undefined);
});

test('records the reservation before a request and retains it on a timeout', async () => {
  const listing = product();
  responseFor = () => {
    assert.equal(db.settings.get(stateId).used_micros, 15000);
    throw new Error('test timeout');
  };
  await assert.rejects(amazon.improve(listing.id), { status: 502 });
  assert.equal((await amazon.status()).used_today, 0.015);
  assert.equal(db.listings.get(listing.id).amazon_kw, undefined);
  assert.equal(calls.length, 1);
});
