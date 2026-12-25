// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

test('every main-site page loads the 3D layer after the base styles, with the brand fonts', () => {
  for (const n of ['about', 'about-seller', 'about-ship', 'about-reels']) for (const s of ['', '-en']) {
    assert.match(read(`${n}${s}.html`), /fonts\.css">.*about-kinan\.css">.*about-3d\.css\?v=\d+">/, n + s);
  }
});

test('the main page introduces the four platforms, and every picture exists', () => {
  for (const f of ['about.html', 'about-en.html']) {
    const html = read(f);
    const apps = html.match(/<div class="a3-apps">([\s\S]*?)<\/div>/)[1];
    assert.deepStrictEqual([...apps.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['/shop', '/seller', '/ship', '/reels'], 'each card opens the service itself');
    for (const [, src] of html.matchAll(/<img[^>]* src="\/(assets\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', src)), src);
  }
});

test('the shop home makes no all-in price promise and does not flash the plain page', () => {
  assert.doesNotMatch(read('assets/route-home3d.js') + read('assets/i18n.js'), /price you see is the price you pay/i);
  assert.match(read('assets/core.js'), /classList\.add\('h3-wait'\)[\s\S]{0,200}setTimeout\(show, 1500\)[\s\S]{0,120}\.finally\(show\)/);
  assert.match(read('assets/kinan-3d.css'), /\.h3-wait > \* \{ visibility: hidden; \}/);
});

test('the main page is usable at once: search, services, live products and the cart', () => {
  for (const f of ['about.html', 'about-en.html']) {
    const html = read(f);
    for (const id of ['home-search', 'home-products', 'home-chips', 'home-grid', 'home-more', 'home-note', 'home-cart-count']) assert.ok(html.includes(`id="${id}"`), `${f} ${id}`);
    const nav = html.match(/<nav class="wrap home-services"[\s\S]*?<\/nav>/)[0];
    assert.deepStrictEqual([...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['/shop#/orders', '/shop#/track', '/shop#/shops', '/catalogue', '/reels', '/seller', '/ship', '/contact']);
    assert.doesNotMatch(html, /href="\/(admin|warehouse)/, 'staff portals stay unlisted');
  }
  const js = read('assets/main-home.js');
  assert.doesNotMatch(js, /innerHTML|insertAdjacentHTML/, 'names and prices are written as text');
  assert.match(js, /shipping excluded/, 'the price note is the same as in the shop');
});

test('every platform opens on its own background picture, with its services right under it', () => {
  const services = {
    seller: ['/seller#/signup', '/seller#/catalog', '/seller#/products', '/seller#/orders', '/seller#/earnings', '/partners?lang=LL', '/assets/kinan-seller-guide-LL.pdf', '/contact'],
    ship: ['/ship', '/carriers', '#how', '#stages', '#faq', '/shop', '/download/ship', '/contact'],
    reels: ['/reels', '/shop', '/shop#/saved', '/shop#/cart', '/shop#/orders', '/shop#/track', '/download/reels', '/contact'],
  };
  const exists = (f) => fs.existsSync(path.join(__dirname, '..', 'public', f));
  const code = { '/seller': read('seller.html'), '/shop': read('assets/core.js') };
  for (const app of ['shop', 'seller', 'ship', 'reels']) for (const lang of ['ar', 'en']) {
    const f = `about${app === 'shop' ? '' : `-${app}`}${lang === 'ar' ? '' : '-en'}.html`; const html = read(f);
    assert.match(html, new RegExp(`site-hero-scene scene-${app}"[\\s\\S]*?<img class="site-scene" src="/assets/site-${app}\\.webp"[\\s\\S]*?</section>\\n<nav class="wrap home-services"`), f);
    for (const [, src] of html.matchAll(/\/(assets\/site-[\w-]+\.webp)/g)) assert.ok(exists(src), src);
    if (app === 'shop') continue;
    const nav = html.match(/<nav class="wrap home-services"[\s\S]*?<\/nav>/)[0];
    const links = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepStrictEqual(links, services[app].map((h) => h.replace('LL', lang)), f);
    for (const h of links) {
      if (h[0] === '#') assert.ok(html.includes(`id="${h.slice(1)}"`), `${f} ${h}`);
      if (h.endsWith('.pdf')) assert.ok(exists(h), h);
      const [page, route] = h.split('#/');
      if (route) assert.ok(code[page].includes(`^#\\/${route}`) || code[page].includes(`'#/${route}'`), `${h} is a real screen`);
    }
  }
});

test('the words of each first screen are easy to read on its background', () => {
  const css = read('assets/about-3d.css');
  const light = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [app, accent] of [['shop', '#ffbd00'], ['seller', '#ffffff'], ['ship', '#ffbd00'], ['reels', '#9adcff']]) {
    const wall = css.match(new RegExp(`\\.scene-${app}\\.hero\\{background:linear-gradient\\((.*)\\)\\}`))[1].match(/#[0-9a-f]{6}/g);
    assert.strictEqual(wall.length, 8, app);
    for (const c of wall) for (const text of ['#f4f8fb', accent]) assert.ok(contrast(c, text) >= 4.5, `${app}: ${text} on ${c}`);
  }
});
