// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 4): open every shop route against a throwaway local server,
// fail on console errors, page errors or any 4xx/5xx for /assets JS/CSS. Uses no production keys.
// Usage: node scripts/shop-routes-check.js   (needs Playwright + Chromium installed locally)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-routes-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');

const ROUTES = ['#/', '#/search?q=bag', '#/photo', '#/c/home', '#/x/christmas', '#/deals', '#/shops', '#/s/unknown', '#/p/unknown',
  '#/cart', '#/checkout', '#/orders', '#/track', '#/account', '#/signin', '#/wallet', '#/points', '#/giftcards', '#/saved', '#/request'];

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = [];
  for (const lang of ['en', 'ar']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript((l) => { try { localStorage.setItem('kinan_lang', l); } catch (e) { /* ignore */ } }, lang);
    const page = await ctx.newPage();
    let route = '';
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${lang} ${route} console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`${lang} ${route} pageerror: ${e.message}`));
    page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === base && /^\/assets\/.*\.(js|css)$/.test(u.pathname) && r.status() >= 400) problems.push(`${lang} ${route} ${r.status()} ${u.pathname}`); });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); // offline from the internet
    await page.goto(base + '/shop', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    for (route of ROUTES) {
      await page.evaluate((h) => { location.hash = h; }, route);
      await page.waitForTimeout(400);
      const text = (await page.textContent('#view')) || '';
      if (!text.trim()) problems.push(`${lang} ${route} rendered an empty view`);
    }
    await ctx.close();
  }
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`ok: ${ROUTES.length} routes x 2 languages, no console errors, no missing assets`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
