'use strict';
// Browser check for PR 10: public tracking (valid/invalid), legal page measure, Buy for me steps, offline page. Local only.
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-pr10-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
require('../src/services/shipping/tracking')._setFetcher(async () => ({})); // never reach a carrier
const { server } = require('../src/server');
const db = require('../src/db');
const auth = require('../src/auth');
const buyer = db.users.insert({ email: 'buyer@example.com', role: 'buyer', name: 'B' });
const order = db.orders.insert({
  buyer_id: buyer.id, status: 'procuring', currency: 'eur', subtotal: 20, total: 25, shipping_fee: 5,
  shipping_address: { name: 'Secret Name', phone: '+356 0000', line1: '1 Hidden Street', city: 'Valletta', country_code: 'MT' },
  lines: [{ line_no: 1, title: 'Lamp', qty: 2, price: 10, cost_cny: 30, seller_id: 'sel_x', direct: true }],
  sub_orders: [{ direct: true, source: 'aliexpress', seller_id: 'sel_x', status: 'AE_SHIPPED', line_nos: [1], outer_purchase_id: 'PO1', supplier_order_id: 'AE-999', logistics: [{ carrier: 'Cainiao', tracking: 'LP123' }], track: { status: 6, events: [{ text: 'Arrived at destination country', place: 'MT', at: '2026-11-20 10:00' }] } }],
  timeline: [{ at: 1, event: 'Order placed' }]
});
const ref = order.id.slice(-8).toUpperCase();
const reg = auth.register({ email: 'pr10-check@kinan.test', password: 'pr10-check-only-1', name: 'PR10', role: 'buyer' });
const session = auth.createSession(db.users.get(reg.user ? reg.user.id : reg.id) || reg.user || reg);

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = [];
  const fail = (m) => problems.push(m);
  const shots = process.env.SHOTS;
  for (const lang of ['en', 'ar']) {
    for (const scheme of ['light', 'dark']) {
      const tag = `${lang}/${scheme}`;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      await ctx.addInitScript(([l, t]) => { localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_theme', t); localStorage.setItem('kinan_consent', 'no'); }, [lang, scheme]);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => fail(`${tag} pageerror: ${e.message}`));
      // invalid details: one generic message, no result
      await page.goto(`${base}/shop#/track`, { waitUntil: 'load' });
      await page.waitForSelector('#tf');
      await page.fill('#tref', 'ZZZZZZZZ'); await page.fill('#tmail', 'buyer@example.com'); await page.click('#tgo');
      await page.waitForSelector('#terr:not([hidden])', { timeout: 8000 }).catch(() => fail(`${tag} no error for a wrong reference`));
      if (await page.locator('#tres .trk').count()) fail(`${tag} result shown for a wrong reference`);
      // valid details: journey with the current step marked
      await page.fill('#tref', ref); await page.click('#tgo');
      // the parcel card replaced the step bar here (scripts/shop-tracking-check.js covers it in depth)
      await page.waitForSelector('#tres .pcard', { timeout: 8000 }).catch(() => fail(`${tag} no parcel card for a valid reference`));
      const j = await page.evaluate(() => { const bar = document.querySelector('.pcard .pc-bar'); const card = document.querySelector('.pcard'); return { now: bar && bar.getAttribute('aria-valuenow'), role: bar && bar.getAttribute('role'), cardBg: card && getComputedStyle(card).backgroundColor, secret: /Hidden Street|Secret Name/.test(document.body.textContent) }; });
      if (!j.now) fail(`${tag} parcel card has no progress value`);
      if (j.role !== 'progressbar') fail(`${tag} parcel progress is not a progressbar`);
      if (j.secret) fail(`${tag} address shown on public tracking`);
      if (scheme === 'dark' && j.cardBg === 'rgb(255, 255, 255)') fail(`${tag} parcel card stays white in dark mode`);
      if (shots) await page.screenshot({ path: path.join(shots, `track-${lang}-${scheme}.png`), fullPage: true });
      // Buy for me: three steps (signed in)
      await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
      await page.goto(`${base}/shop?signed=1#/request`, { waitUntil: 'load' });
      await page.waitForSelector('.bfm-steps', { timeout: 8000 }).catch(() => fail(`${tag} Buy for me steps missing`));
      if ((await page.locator('.bfm-steps li').count()) !== 3) fail(`${tag} Buy for me should show 3 steps: ${page.url()} ${(await page.textContent('#view')).slice(0, 160)}`);
      if (lang === 'ar' && !/نشتري ونفحص ونشحن/.test(await page.locator('.bfm-steps').textContent({ timeout: 1000 }).catch(() => ''))) fail(`${tag} Buy for me steps not translated`);
      await ctx.close();
    }
  }
  // Legal page: readable measure on desktop
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${base}/terms`, { waitUntil: 'load' });
  const m = await page.evaluate(() => { const p = document.querySelector('.doc p'); const ch = parseFloat(getComputedStyle(p).fontSize) * 0.5; return p.getBoundingClientRect().width / ch; });
  if (m > 140) fail(`legal paragraph too wide (${Math.round(m)} half-em)`);
  if (shots) await page.screenshot({ path: path.join(shots, 'terms-1440.png') });
  // Offline page from the service worker
  const sw = fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8');
  const OFFLINE = new Function(`${sw.match(/const OFFLINE = [\s\S]*?;\n/)[0]} return OFFLINE;`)();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(OFFLINE);
  if (!(await page.locator('button').isVisible())) fail('offline page has no retry button');
  if (!/لا يوجد اتصال/.test(await page.textContent('body'))) fail('offline page lacks Arabic');
  if (shots) await page.screenshot({ path: path.join(shots, 'offline.png') });
  await browser.close();
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: PR 10 checks (public tracking valid/invalid EN/AR light/dark, Buy for me steps, legal measure, offline page)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
