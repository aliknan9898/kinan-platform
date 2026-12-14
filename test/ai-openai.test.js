// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-ai-openai-'));
delete process.env.DATABASE_URL;
const db = require('../src/db');
const ai = require('../src/services/ai');
const dayId = () => `set_ai_openai_d_${new Date().toISOString().slice(0, 10)}`;
const request = {
  name: 'shopping_plan', description: 'Plan', system: 'test system', text: 'test message', kind: 'assistant', maxTokens: 500,
  timeoutMs: 100, schema: { type: 'object', properties: { ok: { type: 'boolean' }, note: { type: 'string' } }, required: ['ok'] }
};
function response(content = '{"ok":true,"note":null}', status = 200) {
  return { ok: status === 200, status, json: async () => ({
    choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 1000, completion_tokens: 500 }
  }) };
}

test.beforeEach(() => {
  Object.assign(process.env, { OPENAI_API_KEY: 'mock-only', OPENAI_MODEL: 'gpt-5.4-mini', AI_PROVIDER: 'openai', AI_DAILY_BUDGET_USD: '1' });
  for (const k of ['ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_INPUT_USD_PER_MILLION', 'OPENAI_OUTPUT_USD_PER_MILLION']) delete process.env[k];
  for (const row of db.settings.all((x) => x.id.startsWith('set_ai_'))) db.settings.remove(row.id);
});

test('selects OpenAI, sends strict JSON schema and records actual usage', async (t) => {
  process.env.ANTHROPIC_API_KEY = 'mock-claude';
  process.env.GEMINI_API_KEY = 'mock-gemini';
  assert.deepEqual(ai.providers(), ['openai', 'claude', 'gemini']);
  t.mock.method(global, 'fetch', async (url, opts) => {
    assert.equal(url, 'https://api.openai.com/v1/chat/completions');
    assert.equal(opts.headers.Authorization, 'Bearer mock-only');
    assert.ok(opts.signal instanceof AbortSignal);
    const body = JSON.parse(opts.body);
    assert.equal(body.model, 'gpt-5.4-mini');
    assert.equal(body.store, false);
    assert.equal(body.max_completion_tokens, 500);
    const format = body.response_format;
    assert.equal(format.type, 'json_schema');
    assert.equal(format.json_schema.strict, true);
    assert.deepEqual(format.json_schema.schema.required, ['ok', 'note']);
    assert.equal(format.json_schema.schema.additionalProperties, false);
    assert.deepEqual(format.json_schema.schema.properties.note.anyOf, [{ type: 'string' }, { type: 'null' }]);
    assert.equal(body.messages[1].content, 'test message');
    return response();
  });
  assert.deepEqual(await ai.structured(request), { ok: true, note: null });
  assert.deepEqual(request.schema.required, ['ok']);
  assert.equal(ai.usage().today.input, 1000);
  assert.equal(ai.usage().month.output, 500);
  assert.equal(ai.usage().today.cost, 0.003);
  assert.equal(db.settings.get(dayId()).cost, 0.003);
  assert.equal(ai.usage().today.kinds.assistant, 1);
  process.env.AI_DAILY_BUDGET_USD = '0.003';
  assert.deepEqual(ai.providers(), ['gemini'], 'paid providers share the daily budget');
});

test('uses the configured model, validates images and excludes unknown prices', async (t) => {
  process.env.OPENAI_MODEL = 'configured-model';
  assert.equal(ai.enabled(), false);
  process.env.OPENAI_INPUT_USD_PER_MILLION = '1';
  process.env.OPENAI_OUTPUT_USD_PER_MILLION = '2';
  t.mock.method(global, 'fetch', async (_, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(body.model, 'configured-model');
    assert.equal(body.messages[1].content.length, 2);
    assert.equal(body.messages[1].content[1].image_url.url, 'https://example.com/one.jpg');
    return response();
  });
  await assert.rejects(ai.structured({ ...request, images: ['javascript:bad'], requireAllImages: true }), { status: 422 });
  await ai.structured({ ...request, images: ['https://example.com/one.jpg', 'bad'] });
  assert.equal(db.settings.get(dayId()).cost, 0.002);
});

test('returns 429 and sanitized errors without leaking provider text, key or prompts', async (t) => {
  const log = t.mock.method(console, 'warn', () => {});
  const err = t.mock.method(console, 'error', () => {});
  const secret = 'mock-only test message provider detail';
  const mock = t.mock.method(global, 'fetch', async () => response(secret, 429));
  await assert.rejects(ai.structured(request), { status: 429 });
  mock.mock.mockImplementation(async () => { throw new Error(secret); });
  await assert.rejects(ai.structured(request), (e) => e.status === 502 && !e.message.includes(secret));
  mock.mock.mockImplementation(async () => response('malformed'));
  await assert.rejects(ai.structured(request), { status: 502 });
  assert.equal(db.settings.get(dayId()).calls, 1, 'billable malformed success is counted');
  assert.equal(log.mock.callCount(), 0);
  assert.equal(err.mock.callCount(), 0);
});

test('budget disabled or missing key never sends a request', async (t) => {
  const mock = t.mock.method(global, 'fetch', async () => { throw new Error('unexpected network'); });
  process.env.AI_DAILY_BUDGET_USD = '0';
  await assert.rejects(ai.structured(request), { status: 503 });
  process.env.AI_DAILY_BUDGET_USD = '1';
  delete process.env.OPENAI_API_KEY;
  await assert.rejects(ai.structured(request), { status: 503 });
  assert.equal(mock.mock.callCount(), 0);
});

test('OpenAI rate limit falls back to Gemini', async (t) => {
  process.env.GEMINI_API_KEY = 'mock-gemini';
  const hits = [];
  t.mock.method(console, 'warn', () => {});
  t.mock.method(global, 'fetch', async (url) => {
    hits.push(url);
    if (url.includes('api.openai.com')) return response('private error', 429);
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }], usageMetadata: {} }) };
  });
  assert.deepEqual(await ai.structured(request), { ok: true });
  assert.equal(hits.length, 2);
  assert.match(hits[1], /generativelanguage/);
});

test('timeout aborts the mocked request and refusal still counts usage', async (t) => {
  const mocked = t.mock.method(global, 'fetch', async (_, opts) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('mock did not abort')), 1000);
    opts.signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('private timeout detail')); }, { once: true });
  }));
  await assert.rejects(ai.structured({ ...request, timeoutMs: 5 }), { status: 502 });
  mocked.mock.mockImplementation(async () => ({
    ok: true, status: 200, json: async () => ({
      choices: [{ finish_reason: 'stop', message: { refusal: 'private refusal' } }], usage: { prompt_tokens: 10, completion_tokens: 5 }
    })
  }));
  await assert.rejects(ai.structured(request), { status: 502 });
  assert.equal(db.settings.get(dayId()).calls, 1);
});

test('shopping service uses OpenAI plan and picks but returns actual catalogue products', async (t) => {
  const catalog = require('../src/services/catalog');
  const assistant = require('../src/services/assistant');
  const listing = db.listings.insert({ id: 'lst_ai_test', title: 'Desk lamp', status: 'active', keywords: ['desk lamp'] });
  const product = { id: listing.id, title: listing.title, currency: 'USD', min_price: 20, images: [] };
  t.mock.method(catalog, 'browse', () => ({ items: [product] }));
  const names = [];
  t.mock.method(global, 'fetch', async (_, opts) => {
    const body = JSON.parse(opts.body);
    const format = body.response_format.json_schema;
    names.push(format.name);
    if (format.name === 'shopping_plan') return response(JSON.stringify({ searches: ['desk lamp'], max_price: 0, min_price: 0, reply_if_no_products: '' }));
    assert.equal(format.schema.properties.picks.items.additionalProperties, false);
    return response(JSON.stringify({ reply: 'Here is a lamp', picks: [{ i: 0, why: 'A useful gift' }, { i: 7, why: 'Invalid' }] }));
  });
  const answer = await assistant.chat({ messages: [{ role: 'user', text: 'A lamp' }], currency: 'USD', lang: 'en' });
  assert.deepEqual(names, ['shopping_plan', 'shopping_picks']);
  assert.deepEqual(answer.items, [{ ...product, why: 'A useful gift' }]);
  assert.equal(answer.reply, 'Here is a lamp');
  assert.equal(ai.usage().today.kinds.assistant, 2);
});

test('identity documents are not sent to the newly configured provider', async (t) => {
  const mock = t.mock.method(global, 'fetch', async () => { throw new Error('unexpected network'); });
  await assert.rejects(ai.structured({ ...request, name: 'identity_document', kind: 'kyc' }), { status: 503 });
  assert.equal(mock.mock.callCount(), 0);
});
