// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The order page (#/orders/:id) leads with one status card (what is happening, what comes next, when it should
// arrive), lists the items with their totals, shows the address once and groups the help actions.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', 'public', 'assets');
const src = fs.readFileSync(path.join(root, 'route-orders.js'), 'utf8').replace(/^export \{[^}]*\};?\s*$/m, '');

function load() {
  const ctx = vm.createContext({
    esc: (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    K: { stages: (st) => (st === 'cancelled' ? '' : '<ol class="stg"></ol>'),
      stageStates: (st) => ['a', 'b'].map((k, i) => ({ en: k, ar: k, reached: true, current: i === 1, at: st === 'delivered' ? Date.UTC(2026, 10, 28, 12) : null })) },
    KinanLang: { t: (x) => x, lang: 'en' },
    KinanUI: require('../public/assets/ui.js'),
    document: { addEventListener: () => {} },
    console, Date
  });
  vm.runInContext(`${src}\nthis.orderHero = orderHero; this.HERO = HERO;`, ctx);
  return ctx;
}

test('every order status has a status card with a headline and a next step', () => {
  const { HERO } = load();
  for (const s of ['pending_payment', 'paid', 'procuring', 'awaiting_parcels', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'refunded', 'attention']) {
    assert.ok(HERO[s] && HERO[s][0] && HERO[s][1], s);
  }
});

test('the status card shows the delivery window once shipped, and the transit time before', () => {
  const { orderHero } = load();
  const shipped = orderHero({ id: 'ord_1', status: 'shipped', shipping_days: [5, 8], tracking: { shipped_at: Date.now() - 86400e3 }, timeline: [] });
  assert.match(shipped, /On its way to you/);
  assert.match(shipped, /Expected delivery: <b>[^<]+ – [^<]+<\/b>/);
  const waiting = orderHero({ id: 'ord_2', status: 'awaiting_parcels', shipping_days: [6, 10], timeline: [] });
  assert.match(waiting, /On the way to our warehouse/);
  assert.match(waiting, /Delivery time after shipping: <b><bdi dir="ltr">6–10<\/bdi> days<\/b>/);
  const unpaid = orderHero({ id: 'ord_3', status: 'pending_payment', timeline: [] });
  assert.match(unpaid, /href="#\/pay\/ord_3"/);
  assert.doesNotMatch(orderHero({ id: 'ord_4', status: 'delivered', shipping_days: [5, 8], timeline: [] }), /Expected delivery/);
});

test('the page has one layout grid, the address once, and every new phrase in Arabic', () => {
  const body = src.slice(src.indexOf('async function orderDetail'));
  assert.equal((body.match(/<div class="ordcols">/g) || []).length, 1, 'one grid: main column and side column');
  assert.doesNotMatch(body, /<div class="two/, 'no nested two-column grid');
  assert.ok(body.indexOf('ordcol-main') < body.indexOf('ordcol-side') && body.indexOf('ordcol-side') < body.indexOf('ordaddr'), 'address and help come after the items');
  assert.match(body, /o\.status === 'shipped' \? parcelHtml \+ itemsHtml : itemsHtml \+ reviewHtml \+ parcelHtml/, 'a travelling parcel leads, otherwise the items do');
  assert.doesNotMatch(body, /address: (a|i === 0 \? a : null)\b/, 'the tracking card does not repeat the address');
  const i18n = fs.readFileSync(path.join(root, 'i18n.js'), 'utf8');
  const { HERO } = load();
  const phrases = [...new Set(Object.values(HERO).flatMap(([a, b]) => [a, b]))].concat(['Expected delivery', 'Delivery time after shipping', 'Need help?', 'Items', 'Qty']);
  for (const p of phrases) assert.ok(i18n.includes(`'${p}':`), `Arabic for "${p}"`);
});

test('phones get a one-line progress bar that opens the full list', () => {
  const { orderHero } = load();
  const done = orderHero({ id: 'ord_5', status: 'delivered', timeline: [] });
  assert.match(done, /<button type="button" class="ordbar" aria-expanded="false" aria-controls="ordstages"/);
  assert.match(done, /id="ordstages"><ol class="stg">/);
  assert.match(done, /<b>Sat,? 28 Nov<\/b>/, 'a delivered order shows its delivery date');
  assert.doesNotMatch(orderHero({ id: 'ord_6', status: 'cancelled', timeline: [] }), /ordbar/, 'no progress for a cancelled order');
});

test('order stages: red is kept for problems, the current stage is gold with its own icon', () => {
  const pub = (f) => require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'assets', f), 'utf8');
  assert.doesNotMatch(pub('shop.css'), /(?:\.stg|\.ordbar-segs)[^{}]*\{[^}]*(?:danger|--bad)/);
  assert.match(pub('common.js'), /\.stg \.now\.go i\{background:#ffbd00;color:#172923/);
  for (const stage of ['paid', 'preparing', 'shipped', 'delivered']) assert.match(pub('common.js'), new RegExp(`${stage}: '<svg viewBox`));
});
