'use strict';
// Local performance probe: LCP, CLS and a tap-to-paint INP proxy on home and a product page,
// 390px phone, Lighthouse-like slow 4G (150 ms RTT, 1.6 Mbps down, 750 kbps up) and 4x CPU slowdown.
// Local server, temp data, external hosts blocked: compare branches, not absolute production numbers.
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-perf-'));
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1';
for (const k of ['TAOBAO_APP_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'DATABASE_URL', 'OPENAI_API_KEY']) process.env[k] = '';
const { chromium } = require('playwright');
const { server } = require('../src/server');
const db = require('../src/db');
const seller = require('../src/services/orders/buyforme').systemSeller();
const ids = [];
for (let i = 0; i < 24; i++) ids.push(db.listings.insert({ seller_id: seller.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(500 + i), title: `Perf item ${i}`, currency: 'usd', category: 'home',
  ae_from: 'CN', last_synced_at: Date.now(), sourcing: { gb_fee: 2, eu_fee: 2, from: 'CN' }, images: ['/assets/icon-512.png'], skus: [{ mp_sku_id: 'S1', props: 'Standard', price: 1, cost_sale: 5 + i, stock: 50 }] }).id);
const RUNS = Number(process.env.RUNS || 3);

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const out = {};
  for (const [name, url, cc] of [['home', '/shop#/'], ['product', `/p/${ids[0]}`], ['product_known_country', `/p/${ids[0]}`, 'DE']]) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
      await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
      if (cc) await ctx.addCookies([{ name: 'kn_cc', value: cc, url: base }]); // returning visitor: the shop already set it
      await ctx.addInitScript(() => {
        localStorage.setItem('kinan_lang', 'en'); localStorage.setItem('kinan_consent', 'no'); localStorage.setItem('kinan_country', JSON.stringify({ code: 'DE', at: Date.now(), v: 1 }));
        window.__m = { lcp: 0, cls: 0, render: 0 };
        // render: when the route has put its main content in place (product photo element or first card), image bytes aside
        new MutationObserver((_, o) => { if (document.querySelector('#mainimg img, #grid .card, .kn-card')) { window.__m.render = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.goto(base + url, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(2500);
      // INP proxy: time from a tap on the first focusable control to the next paint
      const inp = await page.evaluate(() => new Promise((res) => {
        const el = document.querySelector('#tabbar a, .kn-chip, button'); if (!el) return res(null);
        const t0 = performance.now(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        requestAnimationFrame(() => setTimeout(() => res(performance.now() - t0), 0));
      }));
      const m = await page.evaluate(() => window.__m);
      runs.push({ render: m.render ? Math.round(m.render) : null, lcp: Math.round(m.lcp), cls: Math.round(m.cls * 1000) / 1000, inp: inp == null ? null : Math.round(inp) });
      await ctx.close();
    }
    const med = (k) => { const v = runs.map((r) => r[k]).filter((x) => x != null).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    out[name] = { render_ms: med('render'), lcp_ms: med('lcp'), cls: med('cls'), inp_proxy_ms: med('inp'), runs: runs.length };
  }
  await browser.close(); server.close();
  console.log(JSON.stringify(out));
  const over = Object.entries(out).filter(([, v]) => v.lcp_ms > 2500 || v.cls > 0.1 || (v.inp_proxy_ms || 0) > 200).map(([k]) => k);
  if (process.argv.includes('--budget') && over.length) { console.error(`over budget: ${over.join(', ')}`); process.exit(1); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
