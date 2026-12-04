'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { reviewProduct } = require('../scripts/local-product-ai');

const now = Date.parse('2026-12-04T10:00:00Z');
const product = { id: 'demo-1', title: 'Desk lamp' };
const suggestion = {
  title: 'Desk lamp', title_ar: 'مصباح مكتب',
  description: 'Lamp for a desk', description_ar: 'مصباح للاستخدام على المكتب',
  keywords: ['Desk lamp', 'desk lamp'], photos: []
};
const reply = (output) => ({ ok: true, json: async () => ({ message: { content: JSON.stringify(output) } }) });

test('only sends product evidence to loopback and keeps a fresh shipping quote verbatim', async () => {
  const quote = { country: 'MT', source: 'Test carrier', min_days: 4, max_days: 8, quoted_at: '2026-12-04T08:00:00Z' };
  const draft = await reviewProduct({ ...product, shipping_quote: quote, price: 99 }, {
    now,
    request: async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:11434/api/chat');
      assert.equal(options.redirect, 'error');
      const body = JSON.parse(options.body);
      assert.equal(body.stream, false);
      assert.equal('price' in JSON.parse(body.messages[1].content), false);
      return reply({ ...suggestion, shipping_quote: { min_days: 1 } });
    }
  });
  assert.equal(draft.status, 'pending_review');
  assert.deepEqual(draft.shipping, { status: 'provided_quote', ...quote });
  assert.deepEqual(draft.suggestion.keywords, ['desk lamp']);
});

test('flags missing, stale and inverted shipping estimates for review', async () => {
  const quote = { country: 'MT', source: 'Test carrier', min_days: 4, max_days: 8, quoted_at: '2026-12-04T08:00:00Z' };
  for (const shipping_quote of [undefined, { ...quote, quoted_at: '2026-12-01T10:00:00Z' }, { ...quote, max_days: 2 }]) {
    const draft = await reviewProduct({ ...product, shipping_quote }, { now, request: async () => reply(suggestion) });
    assert.equal(draft.shipping.status, 'needs_quote_review');
  }
});

test('attaches local images and selects a clean photo for the draft', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'kinan-local-ai-'));
  t.after(() => rm(cwd, { force: true, recursive: true }));
  await writeFile(join(cwd, 'demo.png'), Buffer.from('mock image bytes'));
  const draft = await reviewProduct({ ...product, images: ['demo.png'] }, {
    cwd,
    request: async (_url, options) => {
      assert.equal(JSON.parse(options.body).messages[1].images.length, 1);
      return reply({ ...suggestion, photos: [{ index: 1, issue: 'clean' }] });
    }
  });
  assert.equal(draft.suggestion.main_photo, 1);
});

test('rejects a response with an invented image assessment or missing text', async () => {
  await assert.rejects(reviewProduct(product, {
    request: async () => reply({ ...suggestion, photos: [{ index: 3, issue: 'clean' }] })
  }), /incomplete product review/);
  await assert.rejects(reviewProduct(product, {
    request: async () => reply({ ...suggestion, title_ar: '' })
  }), /incomplete product review/);
});
