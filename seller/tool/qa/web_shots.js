#!/usr/bin/env node
// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Visual QA (opt-in): screenshots of the Seller Center website (public/seller.html) at 390 px against a LOCAL backend
 * seeded by seed_seller_backend.js, to compare with seller/tool/qa/native_shots_test.dart.
 *   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/seller-shots node seller/tool/qa/web_shots.js
 * Only http://127.0.0.1 / localhost is accepted: this never talks to production.
 */
const { chromium } = require('playwright');
const fs = require('fs');

const backend = process.env.KINAN_QA_BACKEND || '';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(backend)) { console.error('Refusing: KINAN_QA_BACKEND must be a local http://127.0.0.1:<port> backend'); process.exit(1); }
const out = process.env.KINAN_QA_OUT || '/tmp/kinan-seller-shots';
fs.mkdirSync(out, { recursive: true });

const shots = [
  ['web_dashboard', '#/', 'en', 'light'],
  ['web_dashboard_ar', '#/', 'ar', 'light'],
  ['web_dashboard_dark', '#/', 'en', 'dark'],
  ['web_products', '#/products', 'en', 'light'],
  ['web_products_ar', '#/products', 'ar', 'light'],
  ['web_orders', '#/orders', 'en', 'light'],
  ['web_earnings', '#/earnings', 'en', 'light'],
  ['web_catalog', '#/catalog', 'en', 'light'],
  ['web_settings', '#/settings', 'en', 'light'],
  ['web_edit', '#/manual/lst_s1', 'en', 'light'],
];

(async () => {
  const browser = await chromium.launch();
  for (const [name, hash, lang, theme] of shots) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx.addInitScript(([l, t]) => {
      localStorage.setItem('kinan_lang', l);
      localStorage.setItem('kinan_theme', t);
      localStorage.setItem('kinan_consent', 'no');
    }, [lang, theme]);
    const r = await ctx.request.post(`${backend}/api/auth/login`, { data: { email: 'seller@kinan.test', password: 'demo-seller-1', app: 'seller' } });
    if (!r.ok()) throw new Error(`login failed: ${r.status()}`);
    const page = await ctx.newPage();
    // Outside hosts (web fonts, analytics) are not needed for the comparison and may not answer here.
    await page.route((url) => !url.href.startsWith(backend), (route) => route.abort());
    await page.goto(`${backend}/seller${hash}`, { waitUntil: 'load' });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    console.log('saved', name);
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
