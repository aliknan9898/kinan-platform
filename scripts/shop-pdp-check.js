// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 7): product page and catalog filters on a phone (390px) in EN and AR.
// PDP: change option -> add to cart -> cart badge; trust cluster under the buy button; GPSR and cancel sections;
// sticky buy bar only after the real button scrolls away, never overlapping the help dock.
// Filters: drawer opens, applies a price, shows a chip, "Clear all" resets. Empty search offers "Request".
// Throwaway local server, internet blocked, no production keys. Usage: node scripts/shop-pdp-check.js [screenshot-dir]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-pdp-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
process.env.WHATSAPP_NUMBER = '440000000000';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const db = require('../src/db');
const seller = require('../src/services/orders/buyforme').systemSeller();
const mk = (i, skus) => db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(70 + i), title: `PDP check item ${i}`, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/kinan-delivery-van.jpg', '/assets/about-kinan-journey.webp'], description: 'A test product. '.repeat(40), skus });
const two = mk(1, [{ mp_sku_id: 'S1', props: 'Color:Red', price: 1, cost_sale: 6, stock: 50 }, { mp_sku_id: 'S2', props: 'Color:Blue', price: 1, cost_sale: 8, stock: 50 }]);
for (let i = 2; i < 6; i++) mk(i, [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 5 + i * 3, stock: 50 }]);
const shots = process.argv[2];
const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = [];
  const fail = (m) => problems.push(m);
  for (const lang of ['en', 'ar']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await ctx.addInitScript((l) => { localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_consent', 'no'); localStorage.setItem('kinan_country', JSON.stringify({ code: 'DE', at: Date.now(), v: 1 })); }, lang);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fail(`${lang} pageerror: ${e.message}`));
    await page.goto(`${base}/shop#/p/${two.id}`, { waitUntil: 'load' });
    await page.waitForSelector('#add', { timeout: 8000 });
    await page.waitForTimeout(1200);
    // trust cluster directly after the buy buttons
    const order = await page.evaluate(() => { const add = document.querySelector('#add'); const t = document.querySelector('#trust .kn-trust-cluster'); return t && (add.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) ? t.querySelectorAll('li').length : 0; });
    if (order !== 4) fail(`${lang} trust cluster missing or not after the buy button (${order} rows)`);
    if (!(await page.locator('details summary', { hasText: lang === 'ar' ? 'سلامة المنتج' : 'Product safety' }).count())) fail(`${lang} GPSR section missing`);
    if (!(await page.locator('details a[href="/terms"]').count())) fail(`${lang} right-to-cancel section missing`);
    if (!(await page.locator('#pcount').count())) fail(`${lang} photo counter missing`);
    // sticky bar hidden while the real button is visible
    if (await page.locator('.kn-sticky-cta').isVisible()) fail(`${lang} sticky bar visible before scrolling`);
    // change option, add to cart
    const opt = page.locator('#variants button, .variants button').nth(1);
    if (await opt.count()) await opt.click(); else fail(`${lang} no option buttons`);
    await page.click('#add');
    await page.waitForTimeout(300);
    const badge = (await page.locator('#tabbar .badge').textContent().catch(() => '')) || '';
    if (!/1/.test(badge)) fail(`${lang} cart badge not updated (${badge})`);
    // scroll the button away: sticky bar appears above the tab bar, clear of the dock
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    if (!(await page.locator('.kn-sticky-cta').isVisible())) fail(`${lang} sticky bar did not appear after scrolling`);
    const bar = await page.locator('.kn-sticky-cta').boundingBox();
    const tab = await page.locator('#tabbar').boundingBox();
    const dock = await page.locator('.kn-fab-dock__toggle').boundingBox().catch(() => null);
    if (overlap(bar, tab)) fail(`${lang} sticky bar overlaps tab bar`);
    if (overlap(bar, dock)) fail(`${lang} sticky bar overlaps help dock`);
    if (!/\d/.test(await page.locator('#stickyprice').textContent())) fail(`${lang} sticky bar has no price`);
    if (shots) await page.screenshot({ path: path.join(shots, `pdp-390-${lang}-sticky.png`) });
    await page.locator('.kn-sticky-cta button').click();
    await page.waitForTimeout(300);
    if (!/2/.test(await page.locator('#tabbar .badge').textContent())) fail(`${lang} sticky add did not add`);
    // leaving the product removes the bar
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForTimeout(800);
    if (await page.locator('.kn-sticky-cta').count()) fail(`${lang} sticky bar left behind after leaving the product`);
    // filters drawer (search and category pages; the home page has no filters)
    await page.evaluate(() => { location.hash = '#/search/PDP'; });
    await page.waitForSelector('.tb-filter', { timeout: 5000 });
    await page.click('.tb-filter');
    if (!(await page.locator('#tbf').isVisible())) fail(`${lang} filter drawer did not open`);
    await page.fill('#tbf input[name="min_price"]', '5');
    await page.waitForTimeout(400);
    if (shots) await page.screenshot({ path: path.join(shots, `filters-390-${lang}.png`) });
    await page.locator('#tbf .kn-drawer__foot button:not(.tb-clear)').click();
    await page.waitForTimeout(800);
    if (await page.locator('#tbf').isVisible()) fail(`${lang} filter drawer did not close on apply`);
    if (!(await page.locator('.tb-active .kn-chip').count())) fail(`${lang} active filter chip missing`);
    if (!/1/.test(await page.locator('.tb-count').textContent())) fail(`${lang} filter count missing`);
    await page.locator('.tb-active [data-clear-f="all"]').click();
    await page.waitForTimeout(800);
    if (await page.locator('.tb-active .kn-chip').count()) fail(`${lang} clear all did not clear`);
    // Escape closes the drawer and returns focus
    await page.click('.tb-filter'); await page.keyboard.press('Escape');
    if (await page.locator('#tbf').isVisible()) fail(`${lang} Escape did not close filter drawer`);
    // empty search offers buy-for-me
    await page.evaluate(() => { location.hash = '#/search/zzqqxxnothing'; });
    await page.waitForTimeout(1500);
    if (!(await page.locator('#results a[href^="#/request"]').count())) fail(`${lang} empty search has no request link`);
    await ctx.close();
  }
  // desktop: filters inline, no Filter button, no sticky bar
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${base}/shop#/search/PDP`, { waitUntil: 'load' });
  await page.waitForSelector('#tb', { timeout: 8000 });
  if (await page.locator('.tb-filter').isVisible()) fail('desktop shows the phone Filter button');
  if (!(await page.locator('#tb input[name="min_price"]').isVisible())) fail('desktop price fields not inline');
  await page.goto(`${base}/shop#/p/${two.id}`); await page.waitForTimeout(1200);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400);
  if (await page.locator('.kn-sticky-cta').isVisible()) fail('desktop shows the sticky bar');
  if (shots) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: path.join(shots, 'pdp-1440-en.png') }); }
  await ctx.close();
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: PDP and filter checks (390px EN/AR, 1440px)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
