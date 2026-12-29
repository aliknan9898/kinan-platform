// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Mistral as a free reviewer of AliExpress supplier products, against a fake API: trial first, never used for other data. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-mistral-'));
for (const k of ['ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY', 'OPENAI_MODEL', 'AI_PROVIDER', 'MISTRAL_LIVE', 'MISTRAL_MODEL', 'SMART_IMPORT_V2_ENABLED', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];
process.env.MISTRAL_API_KEY = 'test-mistral';

const calls = []; let reply; let brokenPhoto = '';
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.startsWith('https://img.example/')) return brokenPhoto && u.includes(brokenPhoto) ? { ok: false, headers: new Headers() } : { ok: true, headers: new Headers({ 'content-type': 'image/jpeg' }), arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
  assert.equal(u, 'https://api.mistral.ai/v1/chat/completions', 'no other AI is called');
  const body = JSON.parse(opts.body); calls.push({ headers: opts.headers, body });
  return reply(body);
};
const http = (status, json, headers = {}) => ({ ok: status < 300, status, headers: new Headers(headers), json: async () => json });
const verdict = (x = {}) => ({ keep: true, reason: 'clear', quality: 8, photos_ok: true, photo_issues: '', clean_photos: [2, 1], main_photo: 2, department: 'home', section: 'home:lighting', ebay_ok: true, ebay_title: 'Lamp', keywords: ['desk lamp'], ...x });
const says = (x) => http(200, { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(x) } }], usage: { prompt_tokens: 1000, completion_tokens: 100 } });

const db = require('../src/db');
const ai = require('../src/services/ai');
const A = require('../src/services/aeSourcing');
require('../src/services/aliexpress').resync = async (l) => l;
const seller = require('../src/services/buyforme').systemSeller();
const add = (n, x = {}) => db.listings.insert({ seller_id: seller.id, source: 'aliexpress', fulfillment: 'direct', ae_product_id: `${n}`, title: `Lamp ${n}`, description: 'A lamp', status: 'pending_review',
  images: [1, 2, 3].map((i) => `https://img.example/${n}/${i}.jpg`), skus: [{ mp_sku_id: `AE${n}`, ae_sku_id: `S${n}`, stock: 50, cost_sale: 10, price: 1 }],
  sourcing: { source: 'aliexpress', dept: 'home', group: 'lighting', keyword: 'lamp', orders: 100 + n, cost: 10, ai: 'pending', delivery_by_country: { GB: { min: 4, days: 6, fee: 0 } } }, ...x });

test('Mistral never answers for anything but supplier products', async () => {
  process.env.MISTRAL_LIVE = '1';
  assert.deepEqual(ai.providers(), []);
  assert.equal(ai.enabled(), false, 'the assistant and the seller tools stay off');
  assert.deepEqual(ai.providers({ supplierOnly: true }), ['mistral']);
  await assert.rejects(ai.structured({ system: 's', name: 'n', schema: {}, text: 'customer text' }), /not switched on/);
  assert.equal(calls.length, 0);
  delete process.env.MISTRAL_LIVE;
  assert.deepEqual(ai.providers({ supplierOnly: true }), [], 'a key alone decides nothing');
});

test('the trial logs verdicts once and changes no product', async () => {
  const one = add(1); add(2);
  reply = (body) => says(verdict({ keep: !JSON.stringify(body).includes('Lamp 1') }));
  const before = JSON.stringify(db.listings.all());
  const st = await A.mistralTrial();
  assert.deepEqual(st.waiting, { yes: 1, no: 1 });
  assert.equal(JSON.stringify(db.listings.all()), before, 'nothing changed');
  const { headers, body } = calls[0];
  assert.equal(headers.authorization, 'Bearer test-mistral');
  assert.equal(body.model, 'mistral-small-latest');
  assert.equal(body.response_format.json_schema.strict, true);
  assert.equal(body.response_format.json_schema.schema.additionalProperties, false);
  assert.match(body.messages[1].content[0].image_url, /^data:image\/jpeg;base64,/);
  const n = calls.length;
  assert.equal(await A.mistralTrial(), null, 'once');
  assert.equal(await A.reviewStaged(), null, 'no review without MISTRAL_LIVE');
  assert.equal(calls.length, n);
  assert.equal(db.listings.get(one.id).status, 'pending_review');
  assert.equal(ai.usage().today.cost, 0, 'counted as free');
});

test('live: it reviews waiting products; unreadable photos concern one product only', async () => {
  process.env.MISTRAL_LIVE = '1'; brokenPhoto = '/3/';
  const bad = add(3);
  const st = await A.reviewStaged();
  assert.deepEqual([st.added, st.rejected, st.waiting, st.error], [1, 1, 1, undefined]);
  assert.equal(db.listings.get(bad.id).sourcing.review_tries, 1);
  assert.equal(db.listings.get(bad.id).sourcing.orders, 103, 'the supplier orders figure is kept');
  brokenPhoto = ''; db.listings.remove(bad.id);
});

test('an incomplete answer is an AI failure, not a rejection', async () => {
  const l = add(4);
  reply = () => says({ keep: true });
  const st = await A.reviewStaged();
  assert.equal(st.error, 'AI not reachable');
  assert.equal(db.listings.get(l.id).status, 'pending_review');
});

test('a refused key pauses Mistral; a short rate limit is retried once', async () => {
  const ask = () => ai.structured({ system: 's', name: 'n', schema: { type: 'object', properties: {}, required: [] }, text: 't', supplierOnly: true });
  let n = 0;
  reply = () => (n++ ? says({}) : http(429, {}, { 'retry-after': '1' }));
  assert.deepEqual(await ask(), {});
  assert.equal(n, 2);
  reply = () => http(401, {});
  await assert.rejects(ask());
  assert.equal(ai.mistralReady(), false);
  assert.deepEqual(ai.providers({ supplierOnly: true }), []);
});
