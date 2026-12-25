// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The website's report buttons and the consent asked before text or photos go to an outside AI service.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const core = read('assets/core.js'); const pdp = read('assets/route-pdp.js'); const mod = read('assets/route-report.js');
const common = read('assets/common.js'); const seller = read('seller.html');
const reels = read('assets/reels.js'); const { REASONS, KINDS } = require('../src/services/admin/contentReports');
const list = (x) => (Array.isArray(x) ? x : x instanceof Set ? [...x] : Object.keys(x)).map(String).sort();
const fnBody = (src, name) => src.slice(src.indexOf(`function ${name}(`)).split(/\n\}/)[0];

test('the form offers exactly the reasons the server accepts, and every button sends a known kind', () => {
  const offered = [...mod.match(/const REASONS = (\[\[.*\]\]);/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]).sort();
  assert.deepStrictEqual(offered, list(REASONS));
  const kinds = [...core.matchAll(/report\('(\w+)'/g), ...pdp.matchAll(/report\('(\w+)'/g), ...reels.matchAll(/kind: '(\w+)'/g)].map((m) => m[1]);
  assert.deepStrictEqual([...new Set(kinds)].sort(), list(KINDS), 'product, review, assistant answer and reel');
});

test('product and shop reviews both carry the report button', () => {
  for (const f of ['route-pdp', 'route-shops']) assert.match(read(`assets/${f}.js`), /flagButton\(`data-revreport=/, f);
});

test('every new text has an Arabic version, in the shop and in Reels', () => {
  const texts = [...mod.matchAll(/\bt\('([^']+)'\)/g)].map((m) => m[1]).concat([...mod.matchAll(/\['\w+', '([^']+)'\]/g)].map((m) => m[1]));
  assert.ok(texts.length > 14);
  const i18n = read('assets/i18n.js');
  const has = (src, k) => src.includes(`'${k}': '`) || new RegExp(`[ ,{]${k}: '`).test(src);
  for (const k of [...texts, 'Report', 'Report this product', 'Thank you. Our team will check it.', 'AI answers can be wrong. Messages go to OpenAI, Anthropic or Google.']) assert.ok(has(i18n, k), `shop: ${k}`);
  const report = mod.slice(mod.indexOf('const REASONS'), mod.indexOf('/** Names the AI'));
  for (const k of [...report.matchAll(/\bt\('([^']+)'\)/g), ...report.matchAll(/\['\w+', '([^']+)'\]/g)].map((m) => m[1])) assert.ok(has(reels, k), `reels: ${k}`);
});

test('nothing is sent to AI before consent: assistant, photo search and product questions ask first', () => {
  const before = (src, gate, call) => { const g = src.indexOf(gate); const c = src.indexOf(call); assert.ok(g >= 0 && c > g, `${gate} before ${call}`); };
  before(fnBody(core, 'assistantButton'), 'await aiConsent()', "api('/api/assistant'");
  before(fnBody(core, 'photoSource'), 'await aiConsent()', 'showModal');
  before(fnBody(core, 'searchByPhoto'), 'await aiConsent()', "api('/api/search/image'");
  before(fnBody(pdp, 'loadQA'), 'await aiConsent()', "'POST', { question");
  before(fnBody(seller, 'aiBox'), 'await aiConsent()', "api('/api/seller/ai/listing'");
  before(seller, '!file || !await aiConsent()', "api('/api/search/image'");
  assert.strictEqual(seller.match(/K\.forgetAiConsent\(\)/g).length, 2, 'both sign-out buttons of the Seller Center');
  for (const name of ['OpenAI', 'Anthropic', 'Google']) assert.ok(mod.includes(name));
  assert.match(read('assets/route-account.js'), /\/api\/auth\/logout[^\n]*K\.forgetAiConsent\(\)/, 'the next person is asked again');
});

test('two quick taps while the question loads send one request, not two', () => {
  assert.match(seller, /!await aiConsent\(\) \|\| go\.disabled\) return;[^\n]*\n\s*go\.disabled = true/);
  assert.match(pdp, /!await aiConsent\(\) \|\| b\.disabled\) return;[^\n]*\n\s*b\.disabled = true/);
  assert.match(core, /!await aiConsent\(\) \|\| Assist\.busy\) return;/);
});

test('consent is asked once, shared by simultaneous requests, kept after yes only, and forgotten at sign-out', async () => {
  const src = common.slice(common.indexOf('let aiAsking'), common.indexOf('// Brand artwork'));
  const kept = new Map(); let asked = 0; let answer = false;
  const box = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) }, KinanLang: { t: (s) => s }, toast: () => {}, ask: async () => { asked += 1; return answer; } };
  vm.runInNewContext(`${src}; this.agree = () => aiConsent(ask); this.forget = forgetAiConsent;`, box);
  assert.deepStrictEqual(await Promise.all([box.agree(), box.agree()]), [false, false]);
  assert.strictEqual(asked, 1); assert.strictEqual(kept.size, 0, 'no is not remembered');
  answer = true;
  assert.strictEqual(await box.agree(), true); assert.strictEqual(await box.agree(), true);
  assert.strictEqual(asked, 2); assert.strictEqual(kept.get('kinan_ai_ok'), '1');
  box.forget(); assert.strictEqual(kept.size, 0);
  await box.agree(); assert.strictEqual(asked, 3);
});

test('Reels and the Seller Center load the form by the versioned address in their page', () => {
  assert.match(seller, /<body[^>]* data-report="\/assets\/route-report\.js"/);
  assert.match(read('reels.html'), /<body[^>]* data-report="\/assets\/route-report\.js"/);
  assert.match(reels, /import\(document\.body\.dataset\.report\)/);
});
