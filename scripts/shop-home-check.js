// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Local check (shop update spec v1, PR 6): editorial home. The deals countdown appears only for a real future end
// time; one high-priority hero image; trust strip, "How Kinan works", featured shops and gift card band render.
// Throwaway local server, internet blocked, no production keys. Usage: node scripts/shop-home-check.js [screenshot-dir]
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-home-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const db = require('../src/db');
const seller = require('../src/services/buyforme').systemSeller();
const ids = [];
for (let i = 0; i < 6; i++) ids.push(db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(7 + i), title: `Home check item ${i + 1}`, currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/kinan-delivery-van.jpg'],
  skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 6 + i, stock: 50 }] }).id);
const shots = process.argv[2];

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = [];
  const fail = (m) => problems.push(m);
  const open = async ({ w = 390, lang = 'en', theme = 'light', deals }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await ctx.route('**/api/config/public', async (r) => {
      const res = await r.fetch(); const j = await res.json();
      j.collections = [...(j.collections || []).filter((c) => c.kind !== 'department'), { id: 'home', kind: 'department', en: 'Home', ar: 'المنزل', emoji: '🏠', image: '/assets/kinan-delivery-van.jpg' }];
      if (deals === undefined) delete j.deals; else j.deals = { ids, ...deals };
      r.fulfill({ response: res, json: j });
    });
    await ctx.addInitScript(([l, t]) => { localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_theme', t); localStorage.setItem('kinan_consent', 'no'); }, [lang, theme]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fail(`${w}/${lang}/${theme} pageerror: ${e.message}`));
    await page.goto(base + '/shop#/', { waitUntil: 'load' });
    await page.waitForSelector('.kn-hero', { timeout: 8000 }).catch(() => fail('no hero'));
    await page.waitForTimeout(1500);
    return { ctx, page };
  };
  // countdown: real future end -> shown; past or missing -> not shown
  for (const [label, deals, expect] of [['future', { ends: Date.now() + 3 * 3600e3 }, true], ['past', { ends: Date.now() - 1000 }, false], ['missing', { ends: null }, false]]) {
    const { ctx, page } = await open({ deals });
    const n = await page.locator('#dealsrow .countdown:visible').count();
    if (expect && n !== 1) fail(`countdown ${label}: expected 1 visible, got ${n}`);
    if (!expect && n !== 0) fail(`countdown ${label}: expected none, got ${n}`);
    if (!expect && /00:00:00/.test(await page.textContent('#view'))) fail(`countdown ${label}: shows 00:00:00`);
    await ctx.close();
  }
  for (const [w, lang, theme] of [[390, 'en', 'light'], [390, 'ar', 'dark'], [1440, 'en', 'light'], [1440, 'ar', 'dark']]) {
    const tag = `${w}/${lang}/${theme}`;
    const { ctx, page } = await open({ w, lang, theme, deals: { ends: Date.now() + 3600e3 } });
    if ((await page.locator('img[fetchpriority="high"]').count()) !== 1) fail(`${tag} expected exactly one fetchpriority=high image`);
    for (const sel of ['.kn-hero h1', '.kn-trust-strip li', '.kn-how__steps li', '.kn-buyforme', '.kn-giftband', '.kn-shopcard']) if (!(await page.locator(sel).count())) fail(`${tag} missing ${sel}`);
    if (await page.locator('.gc-band').count()) fail(`${tag} old seasonal gift band still shown`);
    const hero = await page.locator('.kn-hero').boundingBox();
    if (hero && hero.width > w) fail(`${tag} hero wider than viewport`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 1) fail(`${tag} horizontal page overflow ${overflow}px`);
    if (lang === 'ar' && !/تسوّق من العالم/.test(await page.textContent('.kn-hero h1'))) fail(`${tag} hero not translated`);
    if (shots) await page.screenshot({ path: path.join(shots, `home-${w}-${lang}-${theme}.png`), fullPage: w === 390 });
    await ctx.close();
  }
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: home checks (countdown future/past/missing, hero, sections) at 390px and 1440px, EN/AR');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
