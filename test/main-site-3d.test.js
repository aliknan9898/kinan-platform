// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');

test('every main-site page loads the 3D layer after the base styles, with the brand fonts', () => {
  for (const n of ['about', 'about-seller', 'about-ship', 'about-reels']) for (const s of ['', '-en']) {
    assert.match(read(`${n}${s}.html`), /fonts\.css">.*about-kinan\.css">.*about-3d\.css">/, n + s);
  }
});

test('the main page introduces the four platforms, and every picture exists', () => {
  for (const [f, p] of [['about.html', '/about/'], ['about-en.html', '/about/en/']]) {
    const html = read(f);
    const apps = html.match(/<div class="a3-apps">([\s\S]*?)<\/div>/)[1];
    assert.deepStrictEqual([...apps.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), ['/shop', `${p}seller/`, `${p}ship/`, `${p}reels/`]);
    for (const [, src] of html.matchAll(/<img[^>]* src="\/(assets\/[^"]+)"/g)) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', src)), src);
  }
});

test('the shop home makes no all-in price promise and does not flash the plain page', () => {
  assert.doesNotMatch(read('assets/route-home3d.js') + read('assets/i18n.js'), /price you see is the price you pay/i);
  assert.match(read('assets/core.js'), /classList\.add\('h3-wait'\)[\s\S]{0,200}setTimeout\(show, 1500\)[\s\S]{0,120}\.finally\(show\)/);
  assert.match(read('assets/kinan-3d.css'), /\.h3-wait > \* \{ visibility: hidden; \}/);
});
