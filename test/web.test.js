// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-web-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';
process.env.TAOBAO_APP_KEY = '';

const { server, safeReturnTo } = require('../src/server');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

test('every interface is served with its brand and manifest', async () => {
  for (const [p, needle, manifest] of [['/shop', 'Kinan', 'shop'], ['/seller', 'Kinan Seller Center', 'seller'], ['/admin', 'Kinan Admin', 'admin'], ['/warehouse', 'Kinan Warehouse', 'warehouse']]) {
    const r = await fetch(base + p);
    assert.strictEqual(r.status, 200, p);
    const html = await r.text();
    assert.ok(html.includes(needle), `${p} has brand`);
    assert.ok(html.includes(`/assets/${manifest}.webmanifest`), `${p} has manifest`);
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  }
  const shopCsp = (await fetch(base + '/shop')).headers.get('content-security-policy');
  assert.match(shopCsp, /js\.stripe\.com/);
  const sellerCsp = (await fetch(base + '/seller')).headers.get('content-security-policy');
  assert.doesNotMatch(sellerCsp, /stripe/);
});

test('local product review is private to administrators', async () => {
  const response = await fetch(base + '/api/admin/local-product-review');
  assert.strictEqual(response.status, 401);
});

test('each app has its own download page, without the other apps', async () => {
  const get = async (p) => (await fetch(base + p)).text();
  for (const [p, app, others] of [['/download', 'Shop', ['Seller', 'Ship']], ['/apps', 'Shop', ['Seller', 'Ship']], ['/download/seller', 'Seller', ['Shop', 'Ship']]]) {
    const html = await get(p);
    assert.ok(html.includes(`<h1>Download Kinan ${app}</h1>`) && html.includes('Add to Home Screen'), p);
    const keys = new Set([...html.matchAll(/data-app-key="(\w+)" href/g)].map((m) => m[1]));
    assert.deepStrictEqual([...keys], [app.toLowerCase()], p);
    for (const o of others) assert.ok(!html.includes(`Kinan ${o}</h2>`), `${p} does not offer Kinan ${o}`);
    assert.doesNotMatch(html, /\{\{|<!--\/?app:/, 'no template marks left');
    assert.ok(!html.includes('href="/admin"'), 'staff apps are not advertised');
    assert.match(html, /\/assets\/kinan\.css\?v=\w+/);
  }
  assert.ok((await get('/download')).includes('shop.webmanifest'));
  assert.ok(!(await get('/download/seller')).includes('shop.webmanifest'), 'the seller page must not install the shop');
  const ship = await fetch(base + '/download/ship', { redirect: 'manual' });
  assert.deepStrictEqual([ship.status, ship.headers.get('location')], [302, '/ship'], 'Kinan Ship is not open yet');
});

test('each app page downloads its own app', async () => {
  for (const [p, want] of [['/about/', '/download'], ['/about/en/', '/download'], ['/about/seller/', '/download/seller'], ['/about/en/seller/', '/download/seller'], ['/about/ship/', '/download/ship'], ['/about/en/ship/', '/download/ship']]) {
    const links = [...(await (await fetch(base + p)).text()).matchAll(/href="https:\/\/kinan\.shop(\/download[^"]*)"/g)].map((m) => m[1]);
    assert.ok(links.length >= (want === '/download' ? 1 : 2), p); // Shop pages keep only the footer link
    assert.deepStrictEqual([...new Set(links)], [want], p);
  }
});

test('static assets, service worker and traversal protection', async () => {
  const css = await fetch(base + '/assets/kinan.css');
  assert.strictEqual(css.status, 200); assert.match(css.headers.get('content-type'), /text\/css/);
  const man = await (await fetch(base + '/assets/shop.webmanifest')).json();
  assert.strictEqual(man.name, 'Kinan Shop'); assert.strictEqual(man.display, 'standalone');
  for (const ic of man.icons) assert.strictEqual((await fetch(base + ic.src)).status, 200, ic.src);
  const sw = await fetch(base + '/sw.js');
  assert.strictEqual(sw.status, 200); assert.strictEqual(sw.headers.get('service-worker-allowed'), '/');
  assert.strictEqual((await fetch(base + '/assets/..%2Fsrc%2Fconfig.js')).status, 404);
  assert.strictEqual((await fetch(base + '/assets/nope.txt')).status, 404);
});

test('public config exposes what the web apps need, no secrets', async () => {
  const c = await (await fetch(base + '/api/config/public')).json();
  assert.strictEqual(c.brand, 'Kinan'); assert.ok(c.cny_rate > 0); assert.ok('stripe_publishable_key' in c);
  assert.ok(!JSON.stringify(c).includes('sk_'));
});

test('Taobao return_to only allows this site or an app scheme', () => {
  assert.strictEqual(safeReturnTo('https://kinan.example/seller?taobao=connected'), 'https://kinan.example/seller?taobao=connected');
  assert.strictEqual(safeReturnTo('myseller://taobao-connected'), 'myseller://taobao-connected');
  assert.strictEqual(safeReturnTo('https://evil.example/phish'), null);
  assert.strictEqual(safeReturnTo('javascript:alert(1)'), null);
  assert.strictEqual(safeReturnTo('data:text/html,hi'), null);
  assert.strictEqual(safeReturnTo(''), null);
});

test('Taobao request signature matches the official Python sample', () => {
  const { signRequest } = require('../src/taobao/sign');
  const params = { app_key: '000000', access_token: 'test', timestamp: '1517820392000', sign_method: 'sha256', item_id: '676648141230' };
  // Output of the Python sign() function published on open.taobao.global for these inputs
  assert.strictEqual(signRequest('/product/get', params, 'helloworld'), 'E9F5F928AB9F703DA9EE071DEA7A5B184FCF9AFAF94AD9C12C3671173EDFE45F');
  assert.strictEqual(signRequest('/product/get', { ...params, sign: 'ignored' }, 'helloworld'), 'E9F5F928AB9F703DA9EE071DEA7A5B184FCF9AFAF94AD9C12C3671173EDFE45F');
});

test('reads /product/get in the format of the official sample response', () => {
  const { normalizeProduct } = require('../src/services/catalog');
  const sample = { data: { quantity: 600, mp_id: '6001304379094412300', item_id: 676648141230, item_type: 'WITHOUT_MATERIAL', begin_amount: 0, shop_name: 'Singor4', title: 'printed drawstring shorts', promotion_price: 18800, price: 18800,
    sku_list: [{ mp_skuId: 4871614981760, quantity: 200, price: 18800, postFee: 800, sku_id: 4859054248495, pic_url: 'https://img.alicdn.com/x.jpg', properties: [{ prop_name: 'color', prop_id: 1627207, value_id: 28338, value_name: 'blue' }, { prop_name: 'size', prop_id: 20518, value_id: 27432, value_name: '1' }], promotion_price: 18800, status: 'active' }] }, success: true, code: '0' };
  const p = normalizeProduct(sample, '676648141230');
  assert.strictEqual(p.mp_id, '6001304379094412300');
  assert.strictEqual(p.skus[0].mp_sku_id, '4871614981760', 'uses mp_skuId, not the Taobao sku_id');
  assert.strictEqual(p.skus[0].cost_cny, 188, 'fen → yuan');
  assert.strictEqual(p.skus[0].props, 'color: blue / size: 1');
  assert.deepStrictEqual(p.images, [], 'WITHOUT_MATERIAL: no Taobao photos');
});

test('legal pages are served with the company details and no third-party requests', async () => {
  for (const p of ['/terms', '/seller-terms', '/privacy', '/legal']) {
    const r = await fetch(base + p);
    assert.strictEqual(r.status, 200, p);
    const html = await r.text();
    assert.ok(html.includes('KINAN COMMERCE LTD') && html.includes('17613327') && html.includes('71-75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom') && html.includes('England and Wales'), `${p} names the company, its number, jurisdiction and registered office`);
    assert.doesNotMatch(html, /registered in Malta|laws of Malta|IDPC/i);
    assert.ok(!/\{\{\w+\}\}/.test(html), `${p} has no unfilled placeholders`);
    assert.match(r.headers.get('content-security-policy'), /script-src 'none'/);
  }
  for (const p of ['/shop', '/seller', '/admin', '/warehouse']) {
    const html = await (await fetch(base + p)).text();
    assert.ok(!html.includes('fonts.googleapis') && !html.includes('fonts.gstatic'), `${p} loads no Google Fonts`);
    assert.ok(html.includes('/assets/fonts.css'));
  }
  assert.strictEqual((await fetch(base + '/assets/bricolage-700.woff')).headers.get('content-type'), 'font/woff');
  assert.strictEqual((await fetch(base + '/assets/FONTS-OFL.txt')).status, 200);
});

test('seller storefront puts the product grid below the header without filters', async () => {
  const page = await (await fetch(base + '/shop')).text();
  // The storefront page is a lazily imported route module; its versioned URL is listed in #kn-chunks.
  const chunks = JSON.parse(page.match(/<script type="application\/json" id="kn-chunks">([^<]+)<\/script>/)[1]);
  assert.match(chunks.shops, /^\/assets\/route-shops\.js\?v=\w+$/);
  const html = await (await fetch(base + chunks.shops)).text();
  const storefront = html.split('async function shopPage(')[1].split('function renderReviews(')[0];
  assert.match(storefront, /<\/header>\s*<section[^>]*>\s*<div id="results">/);
  assert.doesNotMatch(storefront, /store-products|store-sections|toolbar\(|wireToolbar\(|catalogQuery\(/);
  assert.match(storefront, /seller_id: sellerId, view: 'card', limit: catalogPageSize, offset/);
  assert.match(storefront, /more\.onclick = \(\) => load\(true\)/);
});

test('integrated kinan pages retain the dedicated storefront and seller portal', async () => {
  for (const [page, lang, sellerLink] of [
    ['/about/', 'ar', '/about/seller/'],
    ['/about/ship/', 'ar', '/about/seller/'],
    ['/about/en/ship/', 'en', '/about/en/seller/'],
    ['/about/admin/', 'ar', '/about/seller/'],
    ['/about/en/admin/', 'en', '/about/en/seller/'],
    ['/about/en/', 'en', '/about/en/seller/'],
    ['/about/seller/', 'ar', null],
    ['/about/en/seller/', 'en', null]
  ]) {
    const response = await fetch(base + page);
    assert.strictEqual(response.status, 200, page);
    const html = await response.text();
    assert.ok(html.includes(`<html lang="${lang}"`), page);
    assert.match(html, /\/assets\/about-kinan-language\.js/);
    assert.doesNotMatch(html, /chatgpt\.site/);
    if (sellerLink) {
      assert.ok(html.includes(`href="${sellerLink}"`));
      assert.doesNotMatch(html, /id="affiliate"|class="seller-theme"/);
    } else {
      assert.match(html, /id="affiliate"/);
      assert.match(html, /<body class="seller-theme">/);
      assert.match(html, /name="theme-color" content="#48278C"/);
      assert.match(html, /\/assets\/about-kinan-seller-brand\.png/);
      assert.match(html, /href="https:\/\/kinan\.shop\/seller"/);
    }
  }
  const image = await fetch(base + '/assets/about-kinan-journey.webp');
  assert.strictEqual(image.status, 200);
  assert.strictEqual(image.headers.get('content-type'), 'image/webp');
  assert.strictEqual(Buffer.from(await image.arrayBuffer()).toString('ascii', 8, 12), 'WEBP');
});

test('every app page header has Shop, Seller and Ship in the centre; Download at the end except on the Shop pages', async () => {
  for (const [page, seller, dl] of [['/', '/about/seller/', '/download'], ['/about/en/', '/about/en/seller/', '/download'], ['/about/ship/', '/about/seller/', '/download/ship'], ['/about/en/seller/', '/about/en/seller/', '/download/seller']]) {
    const html = await (await fetch(base + page)).text();
    const header = html.match(/<header[\s\S]*?<\/header>/)[0];
    const nav = header.match(/<nav class="main-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const en = page.startsWith('/about/en/');
    const shopPage = en ? '/about/en/' : '/';
    assert.deepStrictEqual([...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).slice(0, 3), [shopPage, seller, en ? '/about/en/ship/' : '/about/ship/']);
    assert.match(nav, /aria-current="page"/, `${page} marks its own app`);
    if (dl === '/download') assert.ok(!header.includes('/download'), `${page} has no Download at the top`);
    else assert.ok(header.slice(header.indexOf('nav-actions')).includes(`href="https://kinan.shop${dl}"`), page);
    // Owner decision (20 Dec 2026): Arabic pages name the apps in Arabic (Ship = الشحن); English keeps the app name Ship
    if (en) assert.doesNotMatch(nav, />Shipping</, 'English bar keeps the app name Ship');
    else assert.match(nav, />الشحن</, 'Arabic bar names Ship in Arabic');
  }
  assert.strictEqual((await fetch(base + '/ship')).status, 200, 'the Ship link never leads to an error page');
});

test('kinan.shop opens the introduction (main site); the shop is at /shop and keeps legacy checkout, sign-in and referral links', async () => {
  assert.strictEqual((await (await fetch(base + '/assets/shop.webmanifest')).json()).start_url, '/shop');
  const home = await fetch(base + '/', { redirect: 'manual' });
  assert.strictEqual(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /<html lang="ar"/);
  assert.doesNotMatch(homeHtml, /id="sf"/, 'the main site is the introduction, not the shop');
  assert.match(homeHtml, /<link rel="canonical" href="https:\/\/kinan\.shop\/">/);
  assert.match(homeHtml, /class="button primary" href="\/shop"/, 'the introduction leads to the shop');
  const shop = await (await fetch(base + '/shop')).text();
  assert.match(shop, /id="sf"/);
  assert.match(shop, /<link rel="canonical" href="[^"]*\/shop">/);
  assert.doesNotMatch(shop.match(/<header[\s\S]*?<\/header>/)[0], /href="\/download/, 'no Download at the top of the shop');
  for (const p of ['/?order=demo&redirect_status=succeeded', '/?login_error=fixture', '/?ref=demo', '/?install=1', '/?q=lamp']) {
    const response = await fetch(base + p, { redirect: 'manual' });
    assert.deepStrictEqual([response.status, response.headers.get('location')], [302, '/shop' + p.slice(1)], p);
  }
  for (const [p, to] of [['/en/', '/about/en/'], ['/about/', '/'], ['/about', '/']]) {
    const r = await fetch(base + p, { redirect: 'manual' });
    assert.deepStrictEqual([r.status, r.headers.get('location')], [301, to], p);
  }
  // Shop links written as kinan.shop/#/... (emails, notifications) are forwarded to the shop by the page itself
  assert.match(await (await fetch(base + '/assets/about-kinan-language.js')).text(), /current\.pathname === '\/' && current\.hash\.startsWith\('#\/'\)[\s\S]*current\.pathname = '\/shop'/);
});

test('merchant transparency pages distinguish operating location and registered office', async () => {
  for (const [route, expected] of [['/contact', /operations from Malta/], ['/shipping', /dispatch country/],
    ['/refunds', /sections 7–9/], ['/legal', /Business operations<\/th><td>Malta/],
    ['/terms', /registered office.*shipping and delivery policy/]]) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200);
    assert.match(await response.text(), expected);
  }
});
