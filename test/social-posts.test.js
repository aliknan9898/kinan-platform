// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Posting a product to Facebook and Instagram: accounts per language, no double posts, no token leaks. Meta is mocked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'social-'));
for (const k of Object.keys(process.env)) if (/^(FACEBOOK_PAGE|INSTAGRAM)_/.test(k)) delete process.env[k];
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', PUBLIC_BASE_URL: 'https://kinan.example',
  FACEBOOK_PAGE_ID: '111', FACEBOOK_PAGE_ACCESS_TOKEN: 'fb-secret', INSTAGRAM_ACCOUNT_ID: '222', INSTAGRAM_ACCESS_TOKEN: 'ig-secret', FACEBOOK_PAGE_ID_AR: '333', FACEBOOK_PAGE_ACCESS_TOKEN_AR: 'ar-secret' });

const auth = require('../src/auth');
const { server } = require('../src/server');
const social = require('../src/services/social');
const realFetch = global.fetch;
let base; let calls = []; let answer;
const reply = (status, body) => new Response(JSON.stringify(body), { status });
global.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (!/^graph\./.test(u.hostname)) return realFetch(url, opts);
  const call = { host: u.hostname, path: u.pathname, method: opts.method, auth: opts.headers.Authorization, body: Object.fromEntries(new URLSearchParams(opts.body || '')) };
  calls.push(call); return answer(call);
};
async function api(method, p, body, token) { const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json() }; }

let boss; let seller; let ids;
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = (await api('POST', '/api/auth/login', { email: 'boss@x.com', password: 'adminpass1' })).body.token;
  const reg = (await api('POST', '/api/auth/register', { role: 'seller', accept_terms: true, email: 's@x.com', password: 'sellerpass', shop_name: 'Atlas' })).body;
  await api('PATCH', `/api/admin/sellers/${reg.seller_id}`, { status: 'active', verified_manually: true }, boss);
  seller = (await api('POST', '/api/auth/login', { email: 's@x.com', password: 'sellerpass' })).body.token;
  ids = [];
  for (const images of [['https://img.alicdn.com/a.jpg'], ['https://img.alicdn.com/b.png'], ['https://img.alicdn.com/c.jpg']]) {
    const p = (await api('POST', '/api/seller/products/manual', { title: `Jacket ${ids.length}`, category: 'men', images, variants: [{ name: 'L', price: 39, stock: 3 }] }, seller)).body;
    await api('POST', `/api/admin/listings/${p.id}/approve`, null, boss); ids.push(p.id);
  }
});
test.after(() => { global.fetch = realFetch; server.close(); });
test.beforeEach(() => { calls = []; });

test('status lists the accounts by language and never a token', async () => {
  const { body } = await api('GET', '/api/admin/social', null, boss);
  assert.deepStrictEqual(body.accounts.slice(0, 3), [{ lang: 'en', facebook: true, instagram: true }, { lang: 'ar', facebook: true, instagram: false }, { lang: 'fr', facebook: false, instagram: false }]);
  assert.doesNotMatch(JSON.stringify(body), /secret/);
});

test('only the admin can post, and preparing a post sends nothing', async () => {
  assert.ok((await api('POST', '/api/admin/social/posts', { listing_id: ids[0], network: 'facebook' }, seller)).status >= 401);
  const { body } = await api('GET', `/api/admin/social/draft/${ids[0]}?lang=ar`, null, boss);
  assert.match(body.text, /تسوّق الآن: https:\/\/kinan\.example\/p\//);
  assert.strictEqual(calls.length, 0);
});

test('Facebook: posts once to the Page of the language', async () => {
  answer = () => reply(200, { id: '9', post_id: '333_9' });
  const out = await api('POST', '/api/admin/social/posts', { listing_id: ids[0], lang: 'ar', network: 'facebook', text: 'مرحبا' }, boss);
  assert.strictEqual(out.status, 200); assert.strictEqual(out.body.status, 'published'); assert.strictEqual(out.body.post_id, '333_9');
  assert.deepStrictEqual(calls.map((c) => [c.host, c.path, c.auth, c.body.caption]), [['graph.facebook.com', '/v24.0/333/photos', 'Bearer ar-secret', 'مرحبا']]);
  assert.strictEqual((await api('POST', '/api/admin/social/posts', { listing_id: ids[0], lang: 'ar', network: 'facebook' }, boss)).status, 409);
  assert.strictEqual(calls.length, 1);
});

test('Instagram: waits for the photo, then publishes; a PNG-only product is refused before Meta', async () => {
  let checks = 0;
  answer = (c) => (c.path.endsWith('/media') ? reply(200, { id: '77' }) : c.path.endsWith('/77') ? reply(200, { status_code: ++checks < 2 ? 'IN_PROGRESS' : 'FINISHED' }) : reply(200, { id: '88' }));
  const out = await social.publish({ listing_id: ids[0], network: 'instagram' }, 'u', { pause: 1 });
  assert.strictEqual(out.post_id, '88'); assert.strictEqual(checks, 2);
  assert.strictEqual(calls.at(-1).path, '/v24.0/222/media_publish'); assert.strictEqual(calls.at(-1).body.creation_id, '77');
  calls = [];
  await assert.rejects(social.publish({ listing_id: ids[1], network: 'instagram' }), /JPEG/);
  assert.strictEqual(calls.length, 0);
});

test('a refusal can be retried; a lost answer blocks until the owner clears it', async () => {
  answer = () => reply(400, { error: { code: 190, message: 'token fb-secret expired' } });
  await assert.rejects(social.publish({ listing_id: ids[2], network: 'facebook' }), (e) => /code 190/.test(e.message) && !/secret/.test(e.message));
  answer = () => { throw new Error('socket closed'); };
  await assert.rejects(social.publish({ listing_id: ids[2], network: 'facebook' }), /did not confirm/);
  await assert.rejects(social.publish({ listing_id: ids[2], network: 'facebook' }), /no confirmed result/);
  social.release(social.status().posts[0].id);
  answer = () => reply(200, { post_id: '111_5' });
  assert.strictEqual((await social.publish({ listing_id: ids[2], network: 'facebook' })).status, 'published');
});

test('a language without an account is refused', async () => {
  await assert.rejects(social.publish({ listing_id: ids[1], lang: 'de', network: 'facebook' }), /not set up/);
  assert.strictEqual(calls.length, 0);
});
