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

// Throwaway data so the lazily loaded route modules really run: one product, one signed-in buyer, one order.
const db = require('../src/db');
const auth = require('../src/auth');
const seller = require('../src/services/orders/buyforme').systemSeller();
const listing = db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: '7', title: 'Route check cap', currency: 'usd',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/icon-192.png'],
  skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 6, stock: 50 }] });

const ROUTES = ['#/', '#/search?q=bag', '#/photo', '#/c/home', '#/x/christmas', '#/deals', '#/shops', '#/s/unknown', '#/p/unknown',
  '#/cart', '#/checkout', '#/orders', '#/track', '#/account', '#/signin', '#/wallet', '#/points', '#/giftcards', '#/saved', '#/request'];

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const view = require('../src/services/catalog/catalog').buyerListing(listing.id, 'DE');
  const sku = view.skus[0].mp_sku_id;
  const buyer = auth.register({ email: 'route-check@kinan.test', password: 'route-check-only-1', name: 'Route Check', role: 'buyer' });
  const buyerUser = db.users.get(buyer.user ? buyer.user.id : buyer.id) || buyer.user || buyer;
  const session = auth.createSession(buyerUser);
  const addr = { name: 'Route Check', phone: '+4930123456', line1: 'Teststr 1', city: 'Berlin', country_code: 'DE', postal_code: '10115' };
  const items = [{ listing_id: listing.id, mp_sku_id: sku, qty: 1 }];
  const quote = await (await fetch(`${base}/api/shipping/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, country_code: 'DE' }) })).json();
  const total = Math.round((view.skus[0].price + (quote.fee || 0) - (quote.consolidation_saving || 0)) * 100) / 100;
  const order = await require('../src/services/orders/orders').checkout({ id: buyerUser.id }, { items, shipping_address: addr, expected_total: total, currency: 'USD' });
  ROUTES.push(`#/p/${listing.id}`, `#/orders/${order.id}`, `#/track/${order.ref || order.id}`, `#/pay/${order.id}`);
  const browser = await chromium.launch();
  const problems = [];
  const loadedChunks = new Set();
  for (const lang of ['en', 'ar']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([l, cart]) => { try { localStorage.setItem('kinan_lang', l); if (!localStorage.getItem('kinan_cart')) localStorage.setItem('kinan_cart', cart); } catch (e) { /* ignore */ } }, [lang, JSON.stringify(items.map((i) => ({ ...i, title: view.title, shop_id: view.shop && view.shop.id, direct: true, props: '', price: view.skus[0].price, currency: view.currency, image: view.images[0] || null })))]);
    await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
    const page = await ctx.newPage();
    let route = '';
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${lang} ${route} console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`${lang} ${route} pageerror: ${e.message}`));
    page.on('response', (r) => { const u = new URL(r.url()); const m = u.pathname.match(/^\/assets\/route-([\w-]+)\.js$/); if (m && r.ok()) loadedChunks.add(m[1]); if (u.origin === base && /^\/assets\/.*\.(js|css)$/.test(u.pathname) && r.status() >= 400) problems.push(`${lang} ${route} ${r.status()} ${u.pathname}`); });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); // offline from the internet
    await page.goto(base + '/shop', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    for (route of ROUTES) {
      await page.evaluate((h) => { location.hash = h; }, route);
      await page.waitForTimeout(400);
      const text = (await page.textContent('#view')) || '';
      if (!text.trim()) problems.push(`${lang} ${route} rendered an empty view`);
      if (!/unknown/.test(route) && /Something went wrong|حدث خطأ ما/.test(text)) problems.push(`${lang} ${route} shows the route error page: ${text.trim().slice(0, 160)}`);
      if (/^#\/(signin|account|orders|wallet|points|saved|giftcards|checkout)/.test(route) && /^#\/signin/.test(await page.evaluate(() => location.hash)) && !route.startsWith('#/signin')) problems.push(`${lang} ${route} bounced to sign-in (seeded buyer not recognised)`);
    }
    await ctx.close();
  }
  await browser.close();
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'shop.html'), 'utf8');
  const listed = Object.keys(JSON.parse((html.match(/id="kn-chunks">([^<]+)</) || [0, '{}'])[1]));
  for (const c of listed) if (!loadedChunks.has(c)) problems.push(`route module ${c} was never loaded`);
  server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`ok: ${ROUTES.length} routes x 2 languages, ${loadedChunks.size} route modules loaded, no console errors, no missing assets`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
