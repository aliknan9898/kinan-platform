'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { createRouter } = require('../aiRouter');

const input = {
  evidence: [{ id: 'a', text: '台灯' }, { id: 'b', text: '蓝色' }],
  skus: [{ id: 'source-sku', option_evidence_ids: ['b'] }],
  categoryIds: ['lighting']
};
const draft = {
  title: { en: 'Desk lamp', ar: 'مصباح مكتب', evidence_ids: ['a'] },
  features: [],
  keywords: [],
  category_id: 'lighting',
  skus: [{ sku_id: 'source-sku', options: [{ type: 'color', evidence_id: 'b', en: 'Blue', ar: 'أزرق' }] }],
  vision: { status: 'not_checked', cover_image_id: '', assessments: [] }
};

const credential = (provider, suffix) => ({
  provider, scope_id: provider, key_id: suffix, secret_ref: suffix,
  model: provider === 'gemini' ? 'gemini-2.5-flash' : 'openai/gpt-oss-20b',
  consecutive_failures: 0
});
const gemini = (value) => Response.json({
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }]
});
const groq = (value) => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(value) } }]
});

function setup(fetchImpl, { credentials, estimateImageTokens } = {}) {
  const events = [];
  const throttled = new Set();
  const router = createRouter({
    resolveSecret: async (ref) => `test-secret-${ref}`,
    estimateImageTokens,
    fetchImpl,
    store: {
      candidates: async (provider) => (credentials ?? [credential('gemini', 'g1'), credential('gemini', 'g2'),
        credential('groq', 'q1')]).filter((item) => item.provider === provider),
      reserve: async (key, tokens) => {
        assert(tokens > 0);
        return throttled.has(key.scope_id) ? null : key.key_id;
      },
      finish: async (id, result) => {
        events.push([id, result]);
        if (result.outcome === 'rate_limit' && id.startsWith('g')) throttled.add('gemini');
      }
    }
  });
  return { router, events };
}

test('requests low-temperature Gemini structure and validates SKU evidence', async () => {
  const { router } = setup(async (url, options) => {
    assert.match(url, /gemini-2.5-flash:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'test-secret-g1');
    const config = JSON.parse(options.body).generationConfig;
    assert.equal(config.temperature, 0.1);
    assert.equal(config.responseSchema.type, 'OBJECT');
    assert.equal(config.responseMimeType, 'application/json');
    return gemini(draft);
  });
  assert.equal((await router(input)).provider, 'gemini');
});

test('sends bounded image bytes to Gemini and accepts only known cover IDs', async () => {
  const image = { id: 'cover', mimeType: 'image/webp', data: Buffer.from([1, 2]) };
  const vision = { status: 'checked', cover_image_id: 'cover', assessments: [{ image_id: 'cover', verdict: 'clean' }] };
  const { router } = setup(async (_url, options) => {
    const parts = JSON.parse(options.body).contents[0].parts;
    assert.equal(parts[2].inlineData.data, 'AQI=');
    return gemini({ ...draft, vision });
  }, { estimateImageTokens: () => 512 });
  assert.equal((await router({ ...input, images: [image] })).vision, 'checked');
});

test('honors shared scope cooldown and Retry-After, then uses strict Groq fallback', async () => {
  const { router, events } = setup(async (url, options) => {
    if (url.includes('googleapis')) return new Response(null, { status: 429, headers: { 'Retry-After': '75' } });
    assert.equal(JSON.parse(options.body).response_format.json_schema.strict, true);
    return groq(draft);
  });
  assert.equal((await router(input)).provider, 'groq');
  assert.deepEqual(events.map(([id]) => id), ['g1', 'q1']);
  assert.equal(events[0][1].cooldownMs, 75000);
});

test('rotates a key after a server error and bounds primary attempts', async () => {
  const credentials = [credential('gemini', 'g1'), credential('gemini', 'g2'), credential('gemini', 'g3'),
    credential('groq', 'q1')];
  const { router, events } = setup(async (url) =>
    url.includes('googleapis') ? new Response(null, { status: 503 }) : groq(draft), { credentials });
  assert.equal((await router(input)).attempts, 3);
  assert.deepEqual(events.map(([id]) => id), ['g1', 'g2', 'q1']);
  assert(events[0][1].cooldownMs >= 1000);
});

test('rejects invented evidence, categories, cover IDs and changed SKU identifiers', async () => {
  const invalid = [
    { ...draft, title: { ...draft.title, evidence_ids: ['invented'] } },
    { ...draft, category_id: 'invented' },
    { ...draft, vision: { ...draft.vision, cover_image_id: 'invented' } },
    { ...draft, skus: [{ ...draft.skus[0], sku_id: 'invented' }] }
  ];
  for (const result of invalid) {
    const { router } = setup(async (url) => url.includes('googleapis') ? gemini(result) : groq(result));
    await assert.rejects(router(input), { code: 'AI_INVALID_OUTPUT', retryable: false });
  }
});

test('never calls a provider when no free-only reservation is available', async () => {
  const router = createRouter({
    resolveSecret: async () => 'test-only',
    store: { candidates: async () => [credential('gemini', 'g1')], reserve: async () => null },
    fetchImpl: async () => assert.fail('Unexpected outbound call')
  });
  await assert.rejects(router(input), { code: 'AI_NO_CAPACITY', retryable: true });
});

test('uses JSON mode with the same local validator for configured Qwen or Llama models', async () => {
  const key = { ...credential('groq', 'q1'), model: 'configured-llama' };
  const { router } = setup(async (_url, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.match(body.messages[0].content, /JSON Schema/);
    return groq(draft);
  }, { credentials: [key] });
  assert.equal((await router(input)).model, key.model);
});
