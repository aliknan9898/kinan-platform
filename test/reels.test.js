'use strict';
/* KINAN Reels: the feed is made from live products in stock only, it never shows private product data, it learns from
   signed-in shoppers (guests are not stored), it can be turned off or reset, and it shares the shop's sign-in and cart.
   Synthetic data in a temporary DATA_DIR. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-reels-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';

const db = require('../src/db');
const auth = require('../src/auth');
const reels = require('../src/services/storefront/reels');
const { server } = require('../src/server');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

const NOW = Date.now();
db.sellers.insert({ id: 'sel_a', status: 'active', shop_name: 'Lumen Loft', user_id: 'usr_s' });
db.sellers.insert({ id: 'sel_off', status: 'suspended', shop_name: 'Closed', user_id: 'usr_s2' });
const CATS = ['home', 'electronics', 'beauty', 'toys'];
for (let i = 0; i < 24; i += 1) {
  db.listings.insert({ id: `lst_p${i}`, seller_id: 'sel_a', status: 'active', title: `Product ${i}`, title_ar: `منتج ${i}`, currency: 'USD', category: CATS[i % 4],
    images: [`https://img.test/${i}a.jpg`, `https://img.test/${i}b.jpg`, `https://img.test/${i}c.jpg`],
    skus: [{ mp_sku_id: `k${i}`, props: 'Color:Red', price: 20 + i, stock: 5, cost_cny: 30, cost_sale: 4 }], cost_cny: 30, taobao_item_id: `TB${i}`, source: 'taobao', source_link: `https://item.taobao.com/item.htm?id=${i}`,
    created_at: NOW - i * 3600e3 });
}
db.listings.insert({ id: 'lst_soldout', seller_id: 'sel_a', status: 'active', title: 'Sold out lamp', currency: 'USD', category: 'home', images: ['https://img.test/s.jpg'], skus: [{ mp_sku_id: 'ks', price: 9, stock: 0 }], created_at: NOW });
db.listings.insert({ id: 'lst_paused', seller_id: 'sel_a', status: 'paused', title: 'Paused', currency: 'USD', category: 'home', images: ['https://img.test/p.jpg'], skus: [{ mp_sku_id: 'kp', price: 9, stock: 3 }], created_at: NOW });
db.listings.insert({ id: 'lst_nophoto', seller_id: 'sel_a', status: 'active', title: 'No photo', currency: 'USD', category: 'home', images: [], skus: [{ mp_sku_id: 'kn', price: 9, stock: 3 }], created_at: NOW });
db.listings.insert({ id: 'lst_closedshop', seller_id: 'sel_off', status: 'active', title: 'Closed shop', currency: 'USD', category: 'home', images: ['https://img.test/c.jpg'], skus: [{ mp_sku_id: 'kc', price: 9, stock: 3 }], created_at: NOW });

const buyer = db.users.insert({ email: 'buyer@example.test', role: 'buyer', name: 'Sam Buyer', status: 'active', created_at: NOW - 86400e3 * 30 });
const admin = db.users.insert({ email: 'boss@example.test', role: 'admin', name: 'Boss', status: 'active' });
const cookie = (u) => `sid=${auth.createSession(u).token}`;

/** Walk the whole feed like a shopper scrolling, page by page. */
function scroll(opts = {}, pages = 10) {
  const seen = []; const all = [];
  for (let i = 0; i < pages; i += 1) {
    const out = reels.feed({ ...opts, seen, seed: `s${i}` });
    if (!out.items.length || out.cycled) break;
    for (const it of out.items) { all.push(it); seen.push(it.product.id); }
  }
  return all;
}

let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

test('every live product in stock with a photo is a reel; sold-out, paused, photo-less and closed shops are not', () => {
  const ids = new Set(scroll().map((it) => it.product.id));
  assert.equal(ids.size, 24);
  for (const id of ['lst_soldout', 'lst_paused', 'lst_nophoto', 'lst_closedshop']) assert.ok(!ids.has(id), `${id} is never a reel`);
});

test('a product that sells out leaves the feed at once, and a new product joins on its own', () => {
  db.listings.update('lst_p3', { skus: [{ mp_sku_id: 'k3', props: 'Color:Red', price: 23, stock: 0 }] });
  db.listings.insert({ id: 'lst_new', seller_id: 'sel_a', status: 'active', title: 'Brand new', currency: 'USD', category: 'beauty', images: ['https://img.test/n.jpg'], skus: [{ mp_sku_id: 'kn2', price: 15, stock: 2 }], created_at: Date.now() });
  const ids = new Set(scroll().map((it) => it.product.id));
  assert.ok(!ids.has('lst_p3'), 'sold out: gone');
  assert.ok(ids.has('lst_new'), 'new product: in the feed without any step');
  db.listings.update('lst_p3', { skus: [{ mp_sku_id: 'k3', props: 'Color:Red', price: 23, stock: 4 }] });
  db.listings.remove('lst_new');
});

test('a reel shows the shop view only: no cost, margin or supplier ids', () => {
  const json = JSON.stringify(reels.feed({ seed: 'privacy', limit: 12 }));
  for (const secret of ['cost_cny', 'cost_sale', 'taobao_item_id', 'TB1', 'source_link', 'item.taobao.com', '"source"', 'wallet', 'points', 'gift']) assert.ok(!json.includes(secret), `no ${secret}`);
  const it = reels.feed({ seed: 'shape' }).items[0];
  assert.match(it.id, /^r_lst_/);
  assert.ok(['showcase', 'detail_zoom', 'discount_drop', 'quick_specs'].includes(it.template));
  assert.ok(it.product.skus.every((s) => 'in_stock' in s && 'mp_sku_id' in s && !('cost_cny' in s)));
});

test('never more than two reels of one category in a row', () => {
  const sig = { interests: ['home'], cats: { home: [80, Date.now()] } };
  for (let i = 0; i < 6; i += 1) {
    const items = reels.feed({ guest: sig, seed: `run${i}`, limit: 12 }).items;
    for (let k = 2; k < items.length; k += 1) {
      const run = items.slice(k - 2, k + 1).map((x) => x.product.category);
      assert.ok(!(run[0] === run[1] && run[1] === run[2]), `three ${run[0]} in a row`);
    }
  }
});

test('interests and actions shape the feed; about a fifth explores other categories', () => {
  const sig = { interests: ['electronics'], cats: { electronics: [40, Date.now()] } };
  let mine = 0; let explore = 0; let total = 0;
  for (let i = 0; i < 10; i += 1) {
    for (const it of reels.feed({ guest: sig, seed: `p${i}`, limit: 10 }).items) {
      total += 1; if (it.product.category === 'electronics') mine += 1; if (it.reason.kind === 'explore') explore += 1;
    }
  }
  assert.ok(mine / total > 0.3, `electronics is favoured (${mine}/${total}); only a quarter of the catalogue is electronics`);
  assert.ok(explore > 0, 'some reels explore');
  const reason = reels.feed({ guest: sig, seed: 'r' }).items.find((x) => x.product.category === 'electronics')?.reason;
  assert.ok(['interest', 'watched', 'shared'].includes(reason.kind));
});

test('"not interested" removes a product, and turning personalisation off ignores taste', () => {
  const out = scroll({ guest: { not_interested: ['lst_p0', 'lst_p1'] } });
  assert.ok(!out.some((x) => ['lst_p0', 'lst_p1'].includes(x.product.id)));
  const off = reels.feed({ guest: { off: 1, interests: ['toys'], cats: { toys: [100, Date.now()] } }, seed: 'off' });
  assert.equal(off.personalized, false);
  assert.ok(off.items.every((x) => !['interest', 'watched'].includes(x.reason.kind)));
});

test('a shared reel opens first; deals only shows products on a deal', () => {
  const out = reels.feed({ start: 'lst_p7', seed: 'share' });
  assert.equal(out.items[0].product.id, 'lst_p7');
  assert.equal(out.items[0].reason.kind, 'shared');
  assert.deepEqual(reels.feed({ deals: true }).items, [], 'no deal is running in this data set');
});

test('signed-in actions are kept on the account; guests are not stored; reset and personalisation off work', async () => {
  const before = db.reel_prefs.all().length;
  const anon = await fetch(base + '/api/reels/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ events: [{ type: 'like', listing_id: 'lst_p2' }] }) });
  assert.deepEqual(await anon.json(), { ok: true, stored: false, accepted: 1 });
  assert.equal(db.reel_prefs.all().length, before, 'nothing stored for a guest');

  const c = cookie(buyer); const h = { cookie: c, 'content-type': 'application/json' };
  const sync = await (await fetch(base + '/api/reels/sync', { method: 'POST', headers: h, body: JSON.stringify({ signals: { interests: ['beauty'], cats: { beauty: [6, Date.now()] }, liked: ['lst_p2'] } }) })).json();
  assert.deepEqual(sync.interests, ['beauty']);
  assert.deepEqual(sync.liked, ['lst_p2']);
  const ev = await (await fetch(base + '/api/reels/events', { method: 'POST', headers: h, body: JSON.stringify({ events: [{ type: 'add_to_cart', listing_id: 'lst_p1' }, { type: 'purchase', listing_id: 'lst_p5' }, { type: 'bogus', listing_id: 'lst_p1' }, { type: 'like', listing_id: '../x' }] }) })).json();
  assert.equal(ev.accepted, 2, 'unknown actions and bad ids are dropped');
  const stored = db.reel_prefs.find((p) => p.user_id === buyer.id);
  assert.ok(stored.cats.electronics.s >= 18, 'add to cart (6) + purchase (12) on electronics');
  const prefs = await (await fetch(base + '/api/reels/prefs', { headers: { cookie: c } })).json();
  assert.equal(prefs.top_categories[0], 'electronics');

  const off = await (await fetch(base + '/api/reels/prefs', { method: 'PUT', headers: h, body: JSON.stringify({ personalized: false }) })).json();
  assert.equal(off.personalized, false);
  const feed = await (await fetch(base + '/api/reels/feed?seed=x', { headers: { cookie: c } })).json();
  assert.equal(feed.personalized, false);
  const reset = await (await fetch(base + '/api/reels/prefs/reset', { method: 'POST', headers: { cookie: c } })).json();
  assert.deepEqual([reset.personalized, reset.interests, reset.top_categories, reset.liked], [false, [], [], []], 'reset clears taste, keeps the off choice');
  assert.equal((await fetch(base + '/api/reels/prefs')).status, 401, 'preferences need the shop sign-in');
});

test('one account: the shop sign-in cookie is the Reels sign-in; the page shares the shop cart and returns after sign-in', async () => {
  const page = await fetch(base + '/reels');
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /\/assets\/reels\.webmanifest/);
  assert.match(read('public/assets/reels.js'), /href="\/shop#\/signin\/%2Freels"/, 'sign in through the shop (from Reels settings), then back to Reels');
  assert.match(html, /<link rel="canonical" href="https:\/\/kinan\.example\/reels">/);
  const js = read('public/assets/reels.js');
  assert.match(js, /store\.get\('kinan_cart', \[\]\)/, 'the shop cart (same device storage)');
  assert.match(js, /api\('\/api\/buyer\/cart', 'PUT'/, 'synced to the account like the shop');
  assert.match(js, /credentials: 'same-origin'/);
  assert.match(read('public/assets/core.js'), /\[\/\^#\\\/reels\$\/, \(\) => location\.replace\('\/reels'\)\]/, 'the shop sends #/reels back to Reels');
  assert.match(read('public/shop.html'), /class="btn ghost sm reelsbtn" href="\/reels"/, 'Reels from the shop header');
  const me = await (await fetch(base + '/api/me', { headers: { cookie: cookie(buyer) } })).json();
  assert.equal(me.id, buyer.id);
});

test('the Reels page follows the design rules', () => {
  const js = read('public/assets/reels.js'); const css = read('public/assets/reels.css'); const html = read('public/reels.html');
  assert.match(css, /--primary: #0279B7;/); assert.match(css, /--buy: #0279B7;/); assert.match(css, /--ddp-bg: #FFBD00;/); assert.match(css, /--danger: #C0261D;/);
  assert.match(css, /--tap: 48px;/); assert.match(css, /prefers-reduced-motion: reduce/);
  assert.ok(js.includes('Delivered Duty Paid (DDP): duties and taxes are included — no fees on delivery.'));
  assert.ok(js.includes('السعر شامل الرسوم والجمارك (DDP): الضرائب والجمارك مشمولة بالكامل — لا رسوم عند التسليم.'));
  assert.doesNotMatch(html, /lang-switch|data-lang=/, 'no language switcher in the header');
  assert.doesNotMatch(js + html, /wallet|gift ?card|points/i, 'no wallet, points or gift cards');
  assert.match(js, /toLocaleString\('en-US', \{ style: 'currency'/, 'prices are written as in the shop: $14.50, Western digits in Arabic too');
  const manifest = JSON.parse(read('public/assets/reels.webmanifest'));
  assert.equal(manifest.name, 'KINAN Reels'); assert.equal(manifest.start_url, '/reels'); assert.equal(manifest.theme_color, '#0279B7');
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', icon.src)), icon.src);
});

test('the owner can pause Reels or keep a product out of it; staff and shoppers cannot', async () => {
  const h = { cookie: cookie(admin), 'content-type': 'application/json' };
  assert.equal((await fetch(base + '/api/admin/reels', { headers: { cookie: cookie(buyer) } })).status, 403);
  const view = await (await fetch(base + '/api/admin/reels', { headers: h })).json();
  assert.equal(view.live, 24); assert.equal(view.sold_out_hidden, 1); assert.equal(view.no_photo, 1);
  await fetch(base + '/api/admin/reels/lst_p9/hide', { method: 'POST', headers: h });
  assert.ok(!scroll().some((x) => x.product.id === 'lst_p9'), 'hidden from Reels');
  assert.equal(db.listings.get('lst_p9').status, 'active', 'still in the shop');
  await fetch(base + '/api/admin/reels/lst_p9/show', { method: 'POST', headers: h });
  await fetch(base + '/api/admin/reels', { method: 'PUT', headers: h, body: JSON.stringify({ enabled: false }) });
  const paused = await (await fetch(base + '/api/reels/feed')).json();
  assert.deepEqual([paused.enabled, paused.items.length], [false, 0]);
  await fetch(base + '/api/admin/reels', { method: 'PUT', headers: h, body: JSON.stringify({ enabled: true }) });
  assert.ok((await (await fetch(base + '/api/reels/feed')).json()).items.length > 0);
});

test('main page (kinan.shop /) has no Reels shelf (owner decision, 21 Dec 2026); the shelf lives on the Reels intro page', () => {
  const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
  for (const f of ['about.html', 'about-en.html']) {
    const h = pub(f);
    assert.doesNotMatch(h, /reels-band|about-reels\.js/, `${f}: no Reels shelf on the main page`);
  }
  for (const f of ['about-reels.html', 'about-reels-en.html']) assert.match(pub(f), /<section class="reels-band" id="reels" hidden[\s\S]*\/assets\/about-reels\.js/, f);
  const js = pub('assets/about-reels.js');
  assert.match(js, /\/api\/reels\/feed\?/, 'same feed as /reels (in-stock only)');
  assert.match(js, /'\/reels\?r=' \+ encodeURIComponent/, 'each card opens its reel');
  assert.deepStrictEqual(js.match(/innerHTML\s*=\s*[^;]+;/g), ['innerHTML = PLAY;'], 'only the fixed play icon is HTML; product text uses textContent');
});

test('Reels has its own intro page; the app bar switches logo, name and colours like Ship and Seller', async () => {
  const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
  for (const [f, self] of [['about-reels.html', '/about/reels/'], ['about-reels-en.html', '/about/en/reels/']]) {
    const h = pub(f);
    assert.match(h, /<body class="reels-theme">/);
    assert.match(h, /icon-reels-192\.png/); assert.match(h, /KINAN<span class="app-word">Reels<\/span>/);
    assert.match(h, new RegExp(`href="${self}" aria-current="page"`), `${f}: Reels is the current app`);
    assert.match(h, /href="\/reels"/, `${f}: opens the Reels app`);
  }
  for (const f of ['about.html', 'about-seller.html', 'about-ship.html']) assert.match(pub(f), /class="nav-app" href="\/about\/reels\/"/, f);
  for (const f of ['about-en.html', 'about-seller-en.html', 'about-ship-en.html']) assert.match(pub(f), /class="nav-app" href="\/about\/en\/reels\/"/, f);
  for (const [p, lang] of [['/about/reels/', 'ar'], ['/about/en/reels/', 'en']]) {
    const r = await fetch(base + p); assert.strictEqual(r.status, 200, p);
    assert.match(await r.text(), new RegExp(`<html lang="${lang}"`));
  }
});

test('Arabic intro pages: the app bar is fully Arabic; English pages keep English names', () => {
  const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
  const bar = (f) => pub(f).match(/<nav class="main-nav"[^>]*>([\s\S]*?)<\/nav>/)[1].replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean);
  for (const f of ['about.html', 'about-seller.html', 'about-ship.html', 'about-reels.html']) {
    const words = bar(f);
    assert.ok(words.every((w) => /^[\u0600-\u06FF]+$/.test(w)), `${f}: ${words.join(' ')}`);
    assert.ok(words.includes('الشحن') && words.includes('ريلز'), f);
  }
  for (const f of ['about-en.html', 'about-seller-en.html', 'about-ship-en.html', 'about-reels-en.html']) {
    const words = bar(f);
    assert.ok(words.includes('Ship') && words.includes('Reels') && words.every((w) => /^[A-Za-z]+$/.test(w)), `${f}: ${words.join(' ')}`);
  }
});

test('KINAN Reels has its own download page, linked from the top of its intro pages like the other apps', () => {
  const fs = require('fs');
  const server = require('./support/server-source').serverSource();
  assert.match(server, /reels: \{ name: 'KINAN Reels', favicon: '\/assets\/favicon-reels-48\.png'/);
  assert.match(server, /if \(p === '\/download\/reels'\) return downloadPage\(res, 'reels'\);/);
  const dl = fs.readFileSync('public/download.html', 'utf8');
  const block = dl.match(/<!--app:reels-->\s*<article[\s\S]*?<!--\/app:reels-->/)[0];
  assert.match(block, /<h2>KINAN Reels<\/h2>/);
  assert.match(block, /data-app-key="reels" href="\/reels\?install=1"/);
  assert.match(dl, /<!--app:reels--><link rel="manifest" href="\/assets\/reels\.webmanifest"><!--\/app:reels-->/, 'Android installs Reels in one tap');
  assert.match(dl, /html\[data-app-page="reels"\] \{ --jade: #0279B7;/, 'Reels colours');
  for (const [f, word] of [['public/about-reels.html', 'تنزيل'], ['public/about-reels-en.html', 'Download']]) {
    const header = fs.readFileSync(f, 'utf8').match(/<header[\s\S]*?<\/header>/)[0];
    assert.match(header, new RegExp(`class="locale header-download" href="https://kinan\\.shop/download/reels"><svg[^>]*><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>${word}</span>`), f);
  }
});

test('Reels side buttons are icons only, without circles behind them', () => {
  const css = require('fs').readFileSync('public/assets/reels.css', 'utf8');
  assert.match(css, /\.rail button span\.ic \{ background: none; border: 0; backdrop-filter: none;/);
  assert.match(css, /\.rail button\[aria-pressed="true"\] \.ic \{ background: none; color: var\(--danger\); \}/, 'a liked heart stays a red icon, not a white circle');
});

test('Reels header: search where the logo was, and settings (owner decision, 21 Dec 2026)', () => {
  const header = read('public/reels.html').match(/<header[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(header, /class="brand"|icon-reels-192/, 'no logo in the header');
  assert.match(header, /<h1 class="sr">KINAN Reels<\/h1>\s*<button type="button" class="icon-btn" id="search-btn"/, 'search first, where the logo was; the name stays for screen readers');
  assert.match(header, /id="settings-btn"/);
  assert.doesNotMatch(header, /id="tabs"|id="cart-link"|id="account"/, 'no feed tabs, cart or sign-in in the header');
  const js = read('public/assets/reels.js');
  assert.match(js, /href="\/shop#\/cart"/, 'the cart is still reachable from settings');
});

test('reels show no "because you chose …" chip on the video (owner decision, 21 Dec 2026)', () => {
  assert.doesNotMatch(read('public/assets/reels.js'), /class="reason"|reasonText/);
  assert.doesNotMatch(read('public/assets/reels.css'), /\.reason\b/);
});

test('Reels side buttons show icons without words; each keeps its name for screen readers', () => {
  const rail = read('public/assets/reels.js').match(/<div class="rail">([\s\S]*?)<\/div>\s*<div class="info">/)[1];
  const buttons = rail.match(/<button type="button" class="(?:like|save|share|nope|flag)"[\s\S]*?<\/button>/g);
  assert.equal(buttons.length, 5);
  for (const b of buttons) {
    assert.match(b, /aria-label="\$\{esc\(t\('[^']+'\)\)\}"/, 'named for screen readers');
    assert.match(b, /<\/span>(<b class="n" dir="ltr">[^<]+<\/b>)?<\/button>$/, 'no word after the icon, only its count');
  }
});

test('icon counts are real: likes from accounts, saves from wishlists, shares from share taps (one per product per request)', () => {
  const id = 'lst_p5';
  const before = reels.countsOf([id]).get(id);
  const u1 = db.users.insert({ email: 'c1@example.test', role: 'buyer', status: 'active' });
  const u2 = db.users.insert({ email: 'c2@example.test', role: 'buyer', status: 'active' });
  reels.record(u1, [{ type: 'like', listing_id: id }]);
  reels.record(u2, [{ type: 'like', listing_id: id }]);
  reels.record(null, [{ type: 'like', listing_id: id }]); // a guest's like is not stored
  db.wishlist.insert({ user_id: u1.id, listing_id: id });
  reels.record(null, [{ type: 'share', listing_id: id }, { type: 'share', listing_id: id }]);
  reels.record(u2, [{ type: 'share', listing_id: id }, { type: 'share', listing_id: 'lst_missing' }]);
  let c = reels.countsOf([id]).get(id);
  assert.deepStrictEqual(c, { likes: before.likes + 2, saves: before.saves + 1, shares: before.shares + 2 });
  reels.record(u1, [{ type: 'unlike', listing_id: id }]);
  c = reels.countsOf([id]).get(id);
  assert.equal(c.likes, before.likes + 1, 'an unlike takes the like back');
  assert.ok(!db.reel_counts.get('rlc_lst_missing'), 'unknown products are not counted');
  const item = reels.feed({ start: id, seed: 'c' }).items.find((x) => x.product.id === id);
  assert.deepStrictEqual(item.counts, c, 'the feed carries the counts');
});

test('TikTok-style reel: icons with counts on the right, name and tags at the bottom left', () => {
  const js = read('public/assets/reels.js'); const css = read('public/assets/reels.css');
  for (const [cls, key] of [['like', 'likes'], ['save', 'saves'], ['share', 'shares']]) assert.match(js, new RegExp(`<b class="n" dir="ltr">\\$\\{countText\\(el\\._counts\\.${key}\\)\\}</b>`), cls);
  assert.match(css, /\.rail \{ inset-inline-end: auto; right: 10px; left: auto;/, 'icons on the right in Arabic and English');
  assert.match(css, /\.info \{ position: absolute; left: 14px; right: 74px;/, 'text at the bottom left');
  assert.match(js, /<div class="info">/);
});

test('Reels search: by product name (Arabic or English), category or shop, in stock only', async () => {
  const ids = (q) => new Set(scroll({ query: q }).map((it) => it.product.id));
  assert.deepStrictEqual([...ids('Product 12')], ['lst_p12'], 'English product name');
  assert.ok(ids('منتج 7').has('lst_p7'), 'Arabic product name');
  const toys = ids('toys');
  assert.ok(toys.size > 0 && [...toys].every((id) => db.listings.get(id).category === 'toys'), 'category name');
  assert.ok(ids('lumen loft').size > 10, 'shop name');
  assert.equal(ids('no-such-thing-xyz').size, 0);
  assert.ok(!ids('Sold out lamp').has('lst_soldout'), 'sold-out products never show, even when searched');
  const r = await (await fetch(base + '/api/reels/feed?q=' + encodeURIComponent('Product 12'))).json();
  assert.deepStrictEqual(r.items.map((x) => x.product.id), ['lst_p12'], 'the feed API takes ?q=');
  const header = read('public/reels.html').match(/<header[\s\S]*?<\/header>/)[0];
  assert.match(header, /id="search-btn" aria-label="Search reels"/, 'a search icon in the header');
});

test('follow a shop from its picture on a reel: signed-in shoppers only, active shops only, once each', async () => {
  const h = { cookie: cookie(buyer), 'content-type': 'application/json' };
  assert.equal((await fetch(base + '/api/buyer/follows/sel_a', { method: 'POST' })).status, 401, 'guests are asked to sign in');
  let r = await (await fetch(base + '/api/buyer/follows/sel_a', { method: 'POST', headers: h })).json();
  assert.deepStrictEqual(r, { following: true, followers: 1 });
  r = await (await fetch(base + '/api/buyer/follows/sel_a', { method: 'POST', headers: h })).json();
  assert.equal(r.followers, 1, 'following twice is still one follow');
  assert.deepStrictEqual(await (await fetch(base + '/api/buyer/follows', { headers: h })).json(), { shops: ['sel_a'] });
  assert.equal((await fetch(base + '/api/buyer/follows/sel_off', { method: 'POST', headers: h })).status, 404, 'a closed shop cannot be followed');
  r = await (await fetch(base + '/api/buyer/follows/sel_a', { method: 'DELETE', headers: h })).json();
  assert.deepStrictEqual(r, { following: false, followers: 0 });
  const js = read('public/assets/reels.js');
  assert.match(js, /class="shop-avatar" href="\/shop#\/s\/\$\{encodeURIComponent\(p\.shop\.id\)\}"/, 'the picture opens the shop');
  assert.match(js, /class="follow" data-shop=/, 'a follow button on the picture');
  assert.match(read('src/services/accounts/account.js'), /require\('\.\/follows'\)\.forgetUser\(u\.id\)/, 'deleting an account removes its follows');
});

test('Reels side icons are evenly spaced: every item the same height, with or without a count', () => {
  const css = read('public/assets/reels.css');
  assert.match(css, /\.rail button \{ height: 54px; min-height: var\(--tap\); align-content: start;/);
  assert.match(css, /\.rail \.follow \{ height: 24px; min-height: 0;/, 'the follow "+" keeps its small size');
});

test('tapping the shop name on a reel opens the shop', () => {
  const js = read('public/assets/reels.js');
  assert.match(js, /<p class="who">\$\{p\.shop\.id \? `<a href="\/shop#\/s\/\$\{encodeURIComponent\(p\.shop\.id\)\}"/);
  assert.match(read('public/assets/reels.css'), /\.info \.who a \{ pointer-events: auto;/, 'the name is tappable although the text block lets taps through');
});
