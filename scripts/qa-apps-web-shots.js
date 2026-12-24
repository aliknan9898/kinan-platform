// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Screenshots of the Reels and Warehouse web apps at 390 px against scripts/qa-apps-server.js, to compare with the phone
// apps (reels/tool/qa, warehouse/tool/qa). Only a local http://127.0.0.1 server is accepted.
//   KINAN_QA_BACKEND=http://127.0.0.1:3999 KINAN_QA_OUT=/tmp/kinan-shots node scripts/qa-apps-web-shots.js
'use strict';
const fs = require('fs'); const { chromium } = require('playwright');
const backend = process.env.KINAN_QA_BACKEND || '';
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(backend)) { console.error('KINAN_QA_BACKEND must be a local http://127.0.0.1:<port>'); process.exit(1); }
const out = process.env.KINAN_QA_OUT || '/tmp/kinan-shots'; fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  for (const lang of ['en', 'ar']) {
    const open = async (path, height, storage = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height }, deviceScaleFactor: 1, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
      await ctx.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, { kinan_lang: lang, kinan_theme: 'light', kinan_consent: 'no', ...storage });
      const page = await ctx.newPage();
      await page.route((url) => !url.href.startsWith(backend) && !url.href.startsWith('data:'), (r) => r.abort());
      page.on('pageerror', (e) => { console.error(`page error on ${path}: ${e.message}`); process.exitCode = 1; });
      page.shot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: `${out}/web_${name}_${lang}.png` }); };
      return page.goto(backend + path, { waitUntil: 'load' }).then(() => page);
    };
    const signIn = (page, email) => page.evaluate((e) => fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'local-test-1' }) }).then((r) => r.status), email);

    let page = await open('/reels', 844);
    await page.waitForSelector('.interest, .int, [data-int], .sheet', { timeout: 8000 }).catch(() => {});
    await page.shot('reels_interests');
    page = await open('/reels?r=lst_qa0', 844, { kinan_reels_onboarded: 'true' });
    await page.waitForSelector('.reel', { timeout: 8000 }); await page.shot('reels_feed');
    await page.locator('.reel .buy').first().click(); await page.shot('reels_buy');

    page = await open('/warehouse', 1500);
    await page.shot('warehouse_signin');
    if (await signIn(page, 'wh@example.test') !== 200) throw new Error('warehouse sign-in failed');
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); await page.shot('warehouse_home');
    await page.context().close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
