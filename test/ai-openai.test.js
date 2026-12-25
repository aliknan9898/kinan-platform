// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* ChatGPT (OpenAI) as an AI provider, against a fake OpenAI API: the shopping assistant (POST /api/assistant, used by
   the mobile app) answers through it, the key never leaves the server, and a refused key pauses the provider. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-openai-'));
for (const k of ['ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'AI_PROVIDER']) delete process.env[k];
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example', OPENAI_API_KEY: 'sk-test-openai', OPENAI_MODEL: 'test-chat-model', OPENAI_PRICE_INPUT: '1', OPENAI_PRICE_OUTPUT: '2' });

const calls = [];
let reply = null;
const realFetch = global.fetch;
global.fetch = async (url, opts = {}) => {
  if (!String(url).startsWith('https://api.openai.com/')) return realFetch(url, opts);
  const body = JSON.parse(opts.body); calls.push({ url: String(url), headers: opts.headers, body });
  return reply(body);
};
const answer = (obj, usage = { prompt_tokens: 1000, completion_tokens: 500 }) => ({ ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(obj) } }], usage }) });

const auth = require('../src/auth');
const ai = require('../src/services/ai/ai');
const { server } = require('../src/server');
let base;
test.before(async () => { auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const api = async (method, p, body) => {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};

test('with only OpenAI configured, ChatGPT is the provider', () => {
  assert.deepStrictEqual(ai.providers(), ['openai']);
  assert.strictEqual(ai.model(), 'test-chat-model');
  assert.strictEqual(ai.usage().openai_ok, true);
});

test('no model, no ChatGPT: the model is never guessed', () => {
  const m = process.env.OPENAI_MODEL; delete process.env.OPENAI_MODEL;
  try { assert.deepStrictEqual(ai.providers(), []); } finally { process.env.OPENAI_MODEL = m; }
});

test('AI_PROVIDER=openai puts ChatGPT first; otherwise it is the last backup', () => {
  process.env.GEMINI_API_KEY = 'g-test';
  try {
    assert.deepStrictEqual(ai.providers(), ['gemini', 'openai']);
    process.env.AI_PROVIDER = 'openai';
    assert.deepStrictEqual(ai.providers(), ['openai', 'gemini']);
  } finally { delete process.env.GEMINI_API_KEY; delete process.env.AI_PROVIDER; }
});

test('the shopping assistant answers through ChatGPT with a JSON-schema request', async () => {
  calls.length = 0;
  reply = () => answer({ searches: [], max_price: 0, min_price: 0, reply_if_no_products: 'Hello! What are you looking for?' });
  const r = await api('POST', '/api/assistant', { messages: [{ role: 'user', text: 'hi' }], currency: 'GBP', lang: 'en' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.deepStrictEqual(r.body, { reply: 'Hello! What are you looking for?', items: [] });
  const call = calls[0];
  assert.strictEqual(call.url, 'https://api.openai.com/v1/chat/completions');
  assert.strictEqual(call.headers.authorization, 'Bearer sk-test-openai');
  assert.strictEqual(call.body.model, 'test-chat-model');
  assert.strictEqual(call.body.response_format.type, 'json_schema');
  assert.strictEqual(call.body.response_format.json_schema.name, 'shopping_plan');
  assert.deepStrictEqual(call.body.response_format.json_schema.schema.required, ['searches', 'max_price', 'min_price', 'reply_if_no_products']);
  assert.strictEqual(call.body.messages[0].role, 'system');
  assert.match(call.body.messages[1].content, /Shopper: hi/);
  assert.ok(!JSON.stringify(r.body).includes('sk-test-openai'), 'the key never reaches the client');
  const today = ai.usage().today;
  assert.strictEqual(today.kinds.assistant, 1);
  assert.strictEqual(today.cost, (1000 * 1 + 500 * 2) / 1e6, 'cost from OPENAI_PRICE_INPUT / OUTPUT');
});

test('photos go as image parts; bad links are dropped', async () => {
  calls.length = 0;
  reply = () => answer({ ok: true });
  await ai.structured({ system: 's', name: 'check', schema: { type: 'object', properties: { ok: { type: 'boolean' } } }, text: 'look', images: ['data:image/jpeg;base64,/9j/4AAQ', 'https://img.example.com/a.jpg', 'javascript:alert(1)'] });
  const content = calls[0].body.messages[1].content;
  assert.deepStrictEqual(content.map((c) => c.type), ['image_url', 'image_url', 'text']);
});

test('a cut-off or unreadable answer is an error, not a crash', async () => {
  reply = () => ({ ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'length', message: { content: '{"a":' } }] }) });
  await assert.rejects(ai.structured({ system: 's', name: 'x', schema: { type: 'object' }, text: 't' }), (e) => e.status === 502);
  reply = () => ({ ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: 'not json' } }] }) });
  await assert.rejects(ai.structured({ system: 's', name: 'x', schema: { type: 'object' }, text: 't' }), (e) => e.status === 502);
});

test('busy → 429; a refused key pauses ChatGPT and the assistant says it is unavailable', async () => {
  reply = () => ({ ok: false, status: 429, json: async () => ({ error: { code: 'rate_limit_exceeded' } }) });
  await assert.rejects(ai.structured({ system: 's', name: 'x', schema: { type: 'object' }, text: 't' }), (e) => e.status === 429);
  assert.deepStrictEqual(ai.providers(), ['openai'], 'a busy moment does not pause the provider');

  reply = () => ({ ok: false, status: 401, json: async () => ({ error: { code: 'invalid_api_key' } }) });
  await assert.rejects(ai.structured({ system: 's', name: 'x', schema: { type: 'object' }, text: 't' }), (e) => e.status === 502);
  assert.deepStrictEqual(ai.providers(), [], 'paused for 6 hours');
  const r = await api('POST', '/api/assistant', { messages: [{ role: 'user', text: 'a lamp' }] });
  assert.strictEqual(r.status, 503);
  ai._openaiOff(0);
  assert.deepStrictEqual(ai.providers(), ['openai']);
});
