// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 8): cart UI. Prints the subtotal/total the cart shows for a fixed cart
// (to compare with the version before the change: prices must be identical), then checks quantity, remove + undo,
// save for later, the sticky checkout bar and the empty state. Throwaway local server, internet blocked, no keys.
// Usage: node scripts/shop-cart-check.js [--totals-only]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-cart-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
process.env.CHARM_PRICES = '0';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const db = require('../src/db');
const auth = require('../src/auth');
const seller = require('../src/services/orders/buyforme').systemSeller();
const mk = (i, cost) => db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(90 + i), title: `Cart check item ${i}`, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/icon-192.png'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: cost, stock: 50 }] });
const a = mk(1, 6); const b = mk(2, 11);
const buyer = auth.register({ email: 'cart-check@kinan.test', password: 'cart-check-only-1', name: 'Cart Check', role: 'buyer' });
const session = auth.createSession(db.users.get(buyer.user ? buyer.user.id : buyer.id) || buyer.user || buyer);
const totalsOnly = process.argv.includes('--totals-only');

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const view = (l) => require('../src/services/catalog/catalog').buyerListing(l.id, 'DE');
  const line = (l, qty) => { const v = view(l); return { listing_id: v.id, mp_sku_id: v.skus[0].mp_sku_id, qty, title: v.title, shop_id: v.shop && v.shop.id, direct: true, props: '', price: v.skus[0].price, currency: v.currency, image: v.images[0] || null }; };
  const cartItems = JSON.stringify([line(a, 2), line(b, 1)]);
  const browser = await chromium.launch();
  const problems = [];
  const fail = (m) => problems.push(m);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await ctx.addInitScript((c) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('kinan_cart', c); } localStorage.setItem('kinan_lang', 'en'); localStorage.setItem('kinan_consent', 'no'); localStorage.setItem('kinan_country', JSON.stringify({ code: 'DE', at: Date.now(), v: 1 })); }, cartItems);
  await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fail(`pageerror: ${e.message}`));
  await page.goto(`${base}/shop#/cart`, { waitUntil: 'load' });
  await page.waitForSelector('aside.sum', { timeout: 8000 });
  await page.waitForFunction(() => !/…/.test(document.querySelector('#cship')?.textContent || '…'), null, { timeout: 8000 }).catch(() => fail('shipping quote did not load'));
  const totals = await page.evaluate(() => ({ subtotal: document.querySelector('aside.sum > div span:last-child').textContent.trim(), shipping: document.querySelector('#cship').textContent.trim(), total: document.querySelector('#ctot').textContent.trim(), lines: document.querySelectorAll('.line').length }));
  console.log('TOTALS ' + JSON.stringify(totals));
  if (totalsOnly) { await browser.close(); server.close(); process.exit(0); }
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  // sticky bar shows the same total as the summary
  if (!(await page.locator('#cartbar').isVisible())) fail('sticky checkout bar missing');
  else if ((await page.locator('#cbartot').textContent()).trim() !== totals.total.replace(/\s+/g, ' ').split(/(?<=\d)(?=[^\d.,])/)[0].trim() && !(totals.total.includes((await page.locator('#cbartot').textContent()).trim()))) fail('sticky bar total differs from summary');
  if (!/before you pay/.test(await page.textContent('aside.sum'))) fail('pre-payment note missing');
  // 44px quantity buttons and 72px thumbnails
  const qb = await page.locator('.line .qty button').first().boundingBox();
  if (!qb || qb.width < 44 || qb.height < 44) fail(`quantity button ${qb && qb.width}x${qb && qb.height}`);
  const th = await page.locator('.line > img, .line > .thumb').first().boundingBox();
  if (!th || Math.round(th.width) !== 72) fail(`thumbnail width ${th && th.width}`);
  // sticky bar clears the tab bar and the dock
  const bar = await page.locator('#cartbar').boundingBox(); const tab = await page.locator('#tabbar').boundingBox();
  if (bar && tab && bar.y + bar.height > tab.y + 1) fail('cart bar overlaps tab bar');
  // remove + undo
  await page.locator('[data-rm="1"]').click();
  await page.waitForTimeout(600);
  if ((await page.locator('.line').count()) !== 1) fail('remove did not remove');
  await page.locator('.kn-toast__act').click();
  await page.waitForTimeout(1000);
  if ((await page.locator('.line').count()) !== 2) fail('undo did not restore the line');
  // save for later (signed in) moves the line out of the cart
  if (!(await page.locator('[data-later]').count())) fail('save for later missing for a signed-in buyer');
  else {
    await page.locator('[data-later="0"]').click();
    await page.waitForTimeout(1000);
    if ((await page.locator('.line').count()) !== 1) fail('save for later did not move the line');
  }
  // empty state
  await page.evaluate(() => { localStorage.setItem('kinan_cart', '[]'); location.hash = '#/'; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = '#/cart'; });
  await page.waitForTimeout(800);
  for (const href of ['#/deals', '#/saved', '#/request']) if (!(await page.locator(`.kn-empty a[href="${href}"]`).count())) fail(`empty cart missing ${href}`);
  if (await page.locator('#cartbar').count()) fail('empty cart still shows the checkout bar');
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: cart checks (totals, sticky bar, 44px controls, remove/undo, save for later, empty state)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
