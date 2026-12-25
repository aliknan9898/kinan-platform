// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* An answer that arrives after the person opened another page must change nothing there (Sentry TAOBAO-PLATFORM-1, -2, -6 and -8).
   The real page code runs against a tiny stand-in for the page. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const source = (file, from, to) => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'public', file), 'utf8');
  const a = s.indexOf(from); const b = s.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `${file} still has this code`);
  return s.slice(a, b + to.length);
};
const element = () => { const form = {}; return { isConnected: true, innerHTML: '', hidden: false, form, querySelector: () => form }; };
const tick = () => new Promise((r) => setImmediate(r));

/** Runs [code] with [box] on the page; `leave` swaps it for the next page's element before the answer arrives. */
async function run(code, selector, answer, leave) {
  const box = element(); const next = element(); let current = box; let reply;
  const page = {
    $: (s) => (s === selector ? current : current.form),
    api: () => new Promise((resolve, reject) => { reply = () => (answer instanceof Error ? reject(answer) : resolve(answer)); }),
    o: { id: 'ord_1' }, esc: String, date: String, money: String, toast() {}, KinanLang: { t: String }
  };
  const done = new Function(...Object.keys(page), `return (async () => { ${code} })()`)(...Object.values(page));
  await tick();
  if (leave) { box.isConnected = false; current = next; }
  reply(); await done; await tick();
  return { box, next };
}

const cases = [
  ['shop order messages', source('assets/route-orders.js', 'const paintMsgs = async', '\n  };') + '; await paintMsgs();', '#msgbox', { shops: [], messages: [] }],
  ['admin order messages', source('admin.html', 'const paintMsgs = async', '\n  };') + '; await paintMsgs();', '#amsgs', []],
  ['product questions', source('assets/route-pdp.js', 'async function loadQA(p)', '\n}') + "; await loadQA({ id: 'prd_1' });", '#qa', { questions: [] }]
];
for (const [name, code, selector, answer] of cases) {
  test(`${name}: painted when open, ignored after leaving`, async () => {
    const open = await run(code, selector, answer, false);
    assert.match(open.box.innerHTML, /<form/); assert.equal(typeof open.box.form.onsubmit, 'function');
    const left = await run(code, selector, answer, true);
    assert.equal(left.next.innerHTML, '');
    assert.equal(left.next.form.onsubmit, undefined, 'the next order does not send to the previous one');
  });
}

test('seller statistics: hidden on failure, and a late failure touches nothing on the next page', async () => {
  const code = source('seller.html', "const statsBox = $('#stats');", 'statsBox.hidden = true; });');
  assert.equal((await run(code, '#stats', new Error('offline'), false)).box.hidden, true);
  assert.equal((await run(code, '#stats', new Error('offline'), true)).next.hidden, false);
  const st = { per_day: {}, revenue: 0, revenue_prev: 0, views: 1, orders: 0, currency: 'USD', products: [] };
  assert.match((await run(code, '#stats', st, false)).box.innerHTML, /Last 30 days/);
  assert.equal((await run(code, '#stats', st, true)).next.innerHTML, '');
});

test('product reviews and delivery dates: a late answer never lands on the next product', async () => {
  const reviews = source('assets/route-pdp.js', "const reviewsBox = $('#reviews');", '\n  }).catch(() => {});').replace(/\bp\.id\b/g, "'prd_1'")
    .replace('const reviewsBox', "const stars = String, date = String, flagButton = String, $$$$ = () => []; const reviewsBox");
  const r = { count: 1, average: 5, reviews: [{ photos: [], text: 'Great', name: 'A', at: 1, stars: 5 }] };
  assert.match((await run(reviews, '#reviews', r, false)).box.innerHTML, /Reviews/);
  const left = await run(reviews, '#reviews', r, true);
  assert.equal(left.next.innerHTML, '');
  assert.match(left.box.innerHTML, /Reviews/, 'written to its own product only');
  const eta = "const savedAddress = () => ({ country_code: 'MT' }); const countryName = String;" + source('assets/route-pdp.js', 'function showEta(id)', '\n}') + "; showEta('prd_1');";
  const d = { from: 1766000000000, to: 1766400000000, country: 'MT' };
  assert.match((await run(eta, '#eta', d, false)).box.innerHTML, /Arrives/);
  assert.equal((await run(eta, '#eta', d, true)).next.innerHTML, '');
});
