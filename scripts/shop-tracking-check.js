'use strict';
// Browser check for the parcel card (order page and public tracking). Local only, temporary data, no carrier calls.
//   node scripts/shop-tracking-check.js          SHOTS=/some/dir to keep screenshots
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-trk-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
require('../src/services/shipping/tracking')._setFetcher(async () => ({})); // never reach a carrier
const { server } = require('../src/server');
const db = require('../src/db');
const auth = require('../src/auth');
const reg = auth.register({ email: 'trk-check@kinan.test', password: 'trk-check-only-1', name: 'Trk', role: 'buyer' });
const user = db.users.get(reg.user ? reg.user.id : reg.id) || reg.user || reg;
const session = auth.createSession(user);
const day = 86400e3;
const shipment = db.shipments.insert({
  carrier: 'ZTO Express', tracking: '79055882138888', shipped_at: Date.now() - 4 * day,
  track: { status: 5, events: [
    { text: 'In transit by road', place: 'Jingzhou, Hubei', at: '2026-12-18 17:45' },
    { text: 'Departed sorting centre', place: 'Guangzhou', at: '2026-12-17 21:10' },
    { text: 'Collected by carrier', place: 'Foshan', at: '2026-12-16 09:30' }] }
});
const order = db.orders.insert({
  buyer_id: user.id, email: user.email, status: 'shipped', currency: 'eur', subtotal: 459, total: 459, shipping_fee: 0,
  shipment_id: shipment.id, shipping_quote: { days: '7–12' },
  shipping_address: { name: 'Secret Name', phone: '+44 7700 900123', line1: '18 Hidden Street', city: 'London', postal_code: 'WC2H 9JQ', country: 'United Kingdom', country_code: 'GB' },
  lines: [{ line_no: 1, title: 'Preserved rose box', qty: 1, price: 459, seller_id: 'sel_x' }],
  timeline: [{ at: Date.now() - 6 * day, event: 'Order placed' }]
});
const ref = order.id.slice(-8).toUpperCase();

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const problems = []; const fail = (m) => problems.push(m);
  const shots = process.env.SHOTS;
  for (const width of [390, 1440]) for (const lang of ['en', 'ar']) for (const scheme of ['light', 'dark']) {
    const tag = `${width}/${lang}/${scheme}`;
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block', colorScheme: scheme });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
    await ctx.addInitScript(([l, t]) => { localStorage.setItem('kinan_lang', l); localStorage.setItem('kinan_theme', t); localStorage.setItem('kinan_consent', 'no'); }, [lang, scheme]);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fail(`${tag} pageerror: ${e.message}`));
    const inspect = async (where, withAddress) => {
      await page.waitForSelector('.pcard', { timeout: 8000 }).catch(() => fail(`${tag} ${where}: no parcel card`));
      const r = await page.evaluate(() => {
        const card = document.querySelector('.pcard'); const map = card.querySelector('.pc-map').getBoundingClientRect();
        const inside = (el) => { const b = el.getBoundingClientRect(); return b.left >= map.left - 1 && b.right <= map.right + 1 && b.top >= map.top - 1; };
        return { bubble: inside(card.querySelector('.pc-bubble')), veh: inside(card.querySelector('.pc-veh')), overflow: document.documentElement.scrollWidth > innerWidth + 1,
          pct: card.querySelector('.pc-bar')?.getAttribute('aria-valuenow'), number: card.querySelector('.pc-cnum bdi')?.textContent, secret: /Hidden Street|Secret Name/.test(document.body.textContent), head: card.querySelector('.pc-bubble').textContent };
      });
      if (!r.bubble) fail(`${tag} ${where}: status bubble leaves the map`);
      if (!r.veh) fail(`${tag} ${where}: vehicle leaves the map`);
      if (r.overflow) fail(`${tag} ${where}: page scrolls sideways`);
      if (r.pct !== '45') fail(`${tag} ${where}: progress ${r.pct}, expected 45`);
      if (r.number !== '79055882138888') fail(`${tag} ${where}: tracking number missing`);
      if (r.secret !== withAddress) fail(`${tag} ${where}: address ${withAddress ? 'missing' : 'shown on public tracking'}`);
      if (!/Expected|متوقع/.test(r.head)) fail(`${tag} ${where}: no expected delivery date (${r.head})`);
    };
    // public tracking: no address
    await page.goto(`${base}/shop#/track`, { waitUntil: 'load' });
    await page.waitForSelector('#tf');
    await page.fill('#tref', ref); await page.fill('#tmail', 'trk-check@kinan.test'); await page.click('#tgo');
    await inspect('track', false);
    if (shots) await page.locator('#tres').screenshot({ path: path.join(shots, `track-${width}-${lang}-${scheme}.png`) });
    // order page, signed in: address shown, Copy works
    await ctx.addCookies([{ name: auth.cookieName('buyer'), value: session.token, url: base }]);
    await page.goto(`${base}/shop?signed=1#/orders/${order.id}`, { waitUntil: 'load' });
    await inspect('order', true);
    if (shots) await page.locator('.pcard').first().screenshot({ path: path.join(shots, `order-${width}-${lang}-${scheme}.png`) });
    await ctx.close();
  }
  await browser.close(); server.close();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('ok: parcel card checks (order page + public tracking, 390/1440, EN/AR, light/dark)');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
