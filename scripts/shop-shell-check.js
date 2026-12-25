// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 5): header, tab bar, help dock, skip link and footer at 390px and 1440px,
// EN/AR, light/dark, against a throwaway local server with the internet blocked. No production keys.
// Usage: node scripts/shop-shell-check.js [screenshot-dir]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-shell-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
process.env.WHATSAPP_NUMBER = '440000000000'; // placeholder, never dialled
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const shots = process.argv[2];
const db = require('../src/db');
const auth = require('../src/auth');
const seller = require('../src/services/orders/buyforme').systemSeller();
const listing = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '7', title: 'Shell check cap', currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/icon-192.png'],
  skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 6, stock: 50 }] });
const buyer = auth.register({ email: 'shell-check@kinan.test', password: 'shell-check-only-1', name: 'Shell Check', role: 'buyer' });
const session = auth.createSession(db.users.get(buyer.user ? buyer.user.id : buyer.id) || buyer.user || buyer);

const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const v = require('../src/services/catalog/catalog').buyerListing(listing.id, 'DE');
  const cart = JSON.stringify([{ listing_id: v.id, mp_sku_id: v.skus[0].mp_sku_id, qty: 1, title: v.title, shop_id: v.shop && v.shop.id, direct: true, props: '', price: v.skus[0].price, currency: v.currency, image: v.images[0] || null }]);
  const problems = [];
  const fail = (m) => problems.push(m);
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    for (const lang of ['en', 'ar']) {
      for (const theme of ['light', 'dark']) {
        const tag = `${w}/${lang}/${theme}`;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
        // Show the assistant entry too (the AI service itself is not called)
        await ctx.route('**/api/config/public', async (r) => { const res = await r.fetch(); const j = await res.json(); j.ai = true; r.fulfill({ response: res, json: j }); });
        await ctx.addInitScript(([l, t, c]) => { try { localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_theme', t); localStorage.setItem('kinan_consent', 'no'); localStorage.setItem('kinan_cart', c); } catch (e) { /* ignore */ } }, [lang, theme, cart]);
        await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
        const page = await ctx.newPage();
        page.on('pageerror', (e) => fail(`${tag} pageerror: ${e.message}`));
        await page.goto(base + '/shop#/', { waitUntil: 'load' });
        await page.waitForSelector('.kn-fab-dock', { timeout: 5000 }).catch(() => fail(`${tag} no help dock`));
        const dir = await page.getAttribute('html', 'dir');
        if (dir !== (lang === 'ar' ? 'rtl' : 'ltr')) fail(`${tag} dir=${dir}`);
        if (await page.locator('.asbtn, .wafab').count()) fail(`${tag} old floating buttons still present`);
        const skip = page.locator('.kn-skip');
        if ((await skip.count()) !== 1) fail(`${tag} skip link missing`);
        // skip link: first Tab stop, moves focus to <main> without changing the route
        await page.keyboard.press('Tab');
        if (!(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('kn-skip')))) fail(`${tag} skip link is not the first Tab stop`);
        await page.keyboard.press('Enter');
        if (await page.evaluate(() => document.activeElement && document.activeElement.id) !== 'view') fail(`${tag} skip link does not focus main`);
        if (await page.evaluate(() => location.hash) !== '#/') fail(`${tag} skip link changed the route`);
        const dock = await page.locator('.kn-fab-dock__toggle').boundingBox();
        const tab = w < 761 ? await page.locator('#tabbar').boundingBox() : null;
        if (w < 761 && overlap(dock, tab)) fail(`${tag} dock overlaps tab bar`);
        if (dock && (dock.x < 0 || dock.x + dock.width > w)) fail(`${tag} dock off screen`);
        if (dock) { // dock sits at the inline end: right in LTR, left in RTL
          const atEnd = lang === 'ar' ? dock.x < w / 2 : dock.x > w / 2;
          if (!atEnd) fail(`${tag} dock not at inline end`);
        }
        // footer at the bottom of the page is not hidden under the dock
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(200);
        const lastLink = await page.locator('.sitefoot nav:not(.social) a').last().boundingBox();
        const dockNow = await page.locator('.kn-fab-dock__toggle').boundingBox();
        if (overlap(lastLink, dockNow)) fail(`${tag} dock covers footer links`);
        for (const href of ['/shipping', '/refunds', '/privacy', '/shop#/track']) if (!(await page.locator(`.sitefoot a[href="${href}"]`).count())) fail(`${tag} footer missing ${href}`);
        // dock opens a menu with assistant + WhatsApp, Escape closes it
        await page.click('.kn-fab-dock__toggle');
        const items = await page.locator('.kn-fab-dock__menu:not([hidden]) .kn-fab-item').count();
        if (items !== 2) fail(`${tag} dock menu has ${items} items`);
        if (shots) await page.screenshot({ path: path.join(shots, `shell-${w}-${lang}-${theme}.png`) });
        await page.keyboard.press('Escape');
        if (await page.locator('.kn-fab-dock__menu').isVisible()) fail(`${tag} Escape did not close the dock`);
        await page.click('.kn-fab-dock__toggle');
        await page.click('[data-open-assistant]');
        if (!(await page.locator('#aspanel').isVisible())) fail(`${tag} assistant did not open from the dock`);
        // checkout and payment: dock and assistant hidden
        await page.evaluate(() => { location.hash = '#/checkout'; });
        await page.waitForTimeout(400);
        const at = await page.evaluate(() => location.hash);
        if (!at.startsWith('#/checkout')) fail(`${tag} checkout redirected to ${at} (seed a buyer)`);
        if (await page.locator('.kn-fab-dock').isVisible()) fail(`${tag} dock visible on checkout`);
        if (await page.locator('#aspanel').isVisible()) fail(`${tag} assistant visible on checkout`);
        await page.evaluate(() => { location.hash = '#/cart'; });
        await page.waitForTimeout(400);
        if (!(await page.locator('.kn-fab-dock').isVisible())) fail(`${tag} dock not back after leaving checkout`);
        // tab bar: 4 tabs, Cart active on #/cart, 44px+ targets
        if (w < 761) {
          const tabs = await page.locator('#tabbar a').evaluateAll((as) => as.map((a) => ({ h: a.getBoundingClientRect().height, on: a.classList.contains('on'), href: a.getAttribute('href') })));
          if (tabs.length !== 4) fail(`${tag} ${tabs.length} tabs`);
          if (!tabs.find((t) => t.href === '#/cart' && t.on)) fail(`${tag} cart tab not active`);
          if (tabs.some((t) => t.h < 44)) fail(`${tag} tab shorter than 44px`);
        }
        // offline notice
        await ctx.setOffline(true);
        await page.waitForTimeout(200);
        if (!(await page.locator('#offline').isVisible())) fail(`${tag} offline notice not shown`);
        await ctx.setOffline(false);
        await page.waitForTimeout(200);
        if (await page.locator('#offline').isVisible()) fail(`${tag} offline notice stays after reconnect`);
        await ctx.close();
      }
    }
  }
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: shell checks at 390px and 1440px, EN/AR, light/dark');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
