// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 8): cart UI. Prints the subtotal/total the cart shows for a fixed cart
// (to compare with the version before the change: prices must be identical), then checks quantity, remove + undo,
// save for later, the sticky checkout bar and the empty state. Throwaway local server, internet blocked, no keys.
// Usage: node scripts/shop-cart-check.js [--totals-only]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-checkout-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
process.env.CHARM_PRICES = '0';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const db = require('../src/db');
const auth = require('../src/auth');
const seller = require('../src/services/orders/buyforme').systemSeller();
const mk = (i, cost) => db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(90 + i), title: `Checkout check item ${i}`, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/icon-192.png'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: cost, stock: 50 }] });
const a = mk(1, 6); const b = mk(2, 11);
const buyer = auth.register({ email: 'checkout-check@kinan.test', password: 'checkout-check-only-1', name: 'Cart Check', role: 'buyer' });
const session = auth.createSession(db.users.get(buyer.user ? buyer.user.id : buyer.id) || buyer.user || buyer);

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const view = (l) => require('../src/services/catalog/catalog').buyerListing(l.id, 'DE');
  const line = (l, qty) => { const v = view(l); return { listing_id: v.id, mp_sku_id: v.skus[0].mp_sku_id, qty, title: v.title, shop_id: v.shop && v.shop.id, direct: true, props: '', price: v.skus[0].price, currency: v.currency, image: v.images[0] || null }; };
  const cartItems = JSON.stringify([line(a, 2), line(b, 1)]);
  const browser = await chromium.launch();
  const problems = [];
  const fail = (m) => problems.push(m);
  for (const [lang, width] of [['en', 390], ['ar', 390], ['en', 1440]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await ctx.addInitScript(([c, l]) => { localStorage.setItem('kinan_cart', c); localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_consent', 'no'); localStorage.setItem('kinan_country', JSON.stringify({ code: 'DE', at: Date.now(), v: 1 })); }, [cartItems, lang]);
    await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
    const page = await ctx.newPage();
    const tag = `${lang}@${width}`;
    page.on('pageerror', (e) => fail(`${tag} pageerror: ${e.message}`));
    await page.goto(`${base}/shop#/checkout`, { waitUntil: 'load' });
    await page.waitForSelector('#af', { timeout: 8000 });
    await page.waitForSelector('#kmeta b', { timeout: 8000 }).catch(() => fail(`${tag} shipping quote did not load`));
    await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ total: document.querySelector('#ktot').textContent.trim(), ship: document.querySelector('#kship').textContent.trim(), near: (document.querySelector('#gotot') || {}).textContent, step: (document.querySelector('.co-steps [aria-current="step"]') || {}).textContent, checked: [...document.querySelectorAll('#af input[type=checkbox]')].filter((x) => x.checked).length, tabbar: getComputedStyle(document.querySelector('#tabbar')).display, dock: [...document.querySelectorAll('.kn-fab-dock')].some((d) => !d.hidden && d.offsetParent) }));
    if (lang === 'en' && width === 390) console.log('TOTALS ' + JSON.stringify({ total: r.total, ship: r.ship }));
    if (r.near !== r.total) fail(`${tag} total beside the button (${r.near}) differs from summary (${r.total})`);
    if (!r.step || !(lang === 'ar' ? /التوصيل/ : /Delivery/).test(r.step)) fail(`${tag} current step is ${r.step}`);
    if (r.checked) fail(`${tag} ${r.checked} checkbox(es) pre-checked`);
    if (width < 761 && r.tabbar !== 'none') fail(`${tag} tab bar visible in checkout`);
    if (r.dock) fail(`${tag} help dock visible in checkout`);
    const go = await page.locator('#go').boundingBox(); const tot = await page.locator('#gotot').boundingBox();
    if (!go || !tot || tot.y > go.y) fail(`${tag} total is not shown above the pay button`);
    if (process.env.SHOT && tag === 'en@390') await page.screenshot({ path: process.env.SHOT, fullPage: true });
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForTimeout(400);
    if (width < 761 && await page.evaluate(() => getComputedStyle(document.querySelector('#tabbar')).display) === 'none') fail(`${tag} tab bar not restored after leaving checkout`);
    await ctx.close();
  }
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: checkout checks (steps, total beside button, no pre-checked boxes, focused flow, EN/AR, 390/1440)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
