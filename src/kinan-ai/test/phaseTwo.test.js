'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const sharp = require('sharp');
const { createProductPipeline } = require('../productPipeline');
const { createAiDashboardRoutes } = require('../aiDashboardRoutes');
const { createSecretStore } = require('../secretStore');

const raw = {
  title: 'Desk lamp 包邮 爆款', description: 'Flexible neck', facts: ['Adjustable arm'],
  price_minor: 1599, currency: 'EUR', image_ids: ['cover'],
  skus: [{ id: 'vendor-42', options: ['蓝色'] }]
};
const rules = { blocked_terms: [], auto_approve: true, approval_threshold: 85, prompt_instructions: '' };
const title = { en:'Desk lamp', ar:'مصباح مكتب', evidence_ids:['title'] };
const output = {
  title, features: [title, title], keywords: [{ en:'lamp',ar:'مصباح' }, { en:'desk',ar:'مكتب' }, { en:'light',ar:'ضوء' }],
  category_id: 'lighting', skus: [{ sku_id: 'vendor-42', options: [] }],
  vision: { status:'checked',cover_image_id:'cover',assessments:[{ image_id:'cover',verdict:'clean' }] }
};

test('critical source risks are flagged before image work or any network request', async () => {
  const unexpected = () => assert.fail('Unexpected work after critical pre-check');
  const run = createProductPipeline({ enrich: unexpected, loadImage: unexpected, getCategoryIds: unexpected });
  const result = await run({ raw_payload: { ...raw, description: '锂电池', price_minor: 0 } }, rules);
  assert.equal(result.status, 'needs_review');
  assert.deepEqual(result.flags.map(({ code }) => code), ['invalid_price', 'battery']);
});

test('WebP conversion and verified evidence meet the approval gate', async () => {
  const png = await sharp({ create: { width: 1200, height: 900, channels: 3, background: '#efede6' } }).png().toBuffer();
  const run = createProductPipeline({
    loadImage: async ({ imageId }) => { assert.equal(imageId, 'cover'); return png; },
    getCategoryIds: async () => ['lighting'],
    verifyClaims: () => true,
    enrich: async ({ evidence, skus, images }) => {
      assert.equal(evidence[0].text, 'Desk lamp');
      assert.equal(skus[0].id, 'vendor-42');
      assert.equal((await sharp(images[0].data).metadata()).format, 'webp');
      return { output, provider: 'gemini', model: 'test' };
    }
  });
  const result = await run({ raw_payload: raw, product_id: 'one' }, rules);
  assert.equal(result.status, 'approved');
  assert.equal(result.score, 100);
  assert.equal(result.payload.price_minor, raw.price_minor);
  assert.equal((await sharp(result.images[0].data).metadata()).width, 1024);
});

test('missing claim verification routes a high-scoring record to human review', async () => {
  const png = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#fff' } }).png().toBuffer();
  const run = createProductPipeline({ loadImage: async () => png, getCategoryIds: async () => ['lighting'],
    enrich: async () => ({ output, provider: 'gemini', model: 'test' }) });
  const result = await run({ raw_payload: raw, product_id: 'one' }, rules);
  assert.equal(result.score, 85);
  assert.equal(result.status, 'needs_review');
  assert.deepEqual(result.flags.map(({ code }) => code), ['unverified_claims']);
});

test('dashboard rejects unauthorized reads and cross-origin writes before touching the database', async () => {
  const route = createAiDashboardRoutes({
    pool: { query: async () => assert.fail('Unexpected query') },
    origin: 'https://kinan.shop', authorize: async () => null
  });
  async function request(method, origin) {
    const req = Readable.from([]);
    Object.assign(req, { method, url: '/api/admin/kinan-ai/keys', headers: { origin } });
    const res = {
      writeHead(status) { this.statusCode = status; },
      end(value) { this.data = JSON.parse(value); }
    };
    assert.equal(await route(req, res), true);
    return res;
  }
  const get = await request('GET');
  assert.equal(get.statusCode, 403);
  const post = await request('POST', 'https://other.invalid');
  assert.deepEqual(post.data, { error: 'ORIGIN_MISMATCH' });
});

test('dashboard asset renders through the authenticated route', async () => {
  const route = createAiDashboardRoutes({
    pool: {}, origin: 'https://kinan.shop',
    authorize: async (_req, capability) => capability === 'ai:read' ? { id: 'owner' } : null
  });
  const req = { method: 'GET', url: '/api/admin/kinan-ai/control', headers: {} };
  const res = {
    writeHead(status, headers) { this.statusCode = status; this.headers = headers; },
    end(value) { this.data = value.toString(); }
  };
  assert.equal(await route(req, res), true);
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['Content-Security-Policy'], /script-src 'self'/);
  assert.match(res.data, /data-view="review"/);
});

test('admin key rotation stores authenticated ciphertext bound to its alias', async () => {
  let record;
  const pool = { query: async () => ({ rows: [record] }) };
  const store = createSecretStore(pool, Buffer.alloc(32, 7));
  const client = {
    query: async (_sql, [ref, iv, tag, ciphertext]) => {
      assert.equal(ref, 'gemini:key1');
      assert(!ciphertext.includes('secret-fixture'));
      record = { iv, tag, ciphertext };
    }
  };
  await store.rotate(client, 'gemini:key1', 'secret-fixture');
  assert.equal(await store.resolve('gemini:key1'), 'secret-fixture');
  await assert.rejects(store.resolve('gemini:key2'));
});
