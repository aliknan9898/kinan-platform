// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// Phase 6 of the 3D design: public pages (partners, guide, download, catalogue, carriers, Libya, deletion) and legal texts.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'public-pages-'));
const legal = require('../src/legal');
const PUB = path.join(__dirname, '../public');
const read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8');
const PAGES = ['partners.html', 'partner-guide.html', 'carriers.html', 'catalogue.html', 'download.html', 'delete-account.html', 'ly.html', 'legal/_shell.html'];
const LEGAL = { '/terms': 'terms', '/seller-terms': 'seller-terms', '/privacy': 'privacy', '/privacy/ar': 'privacy-ar', '/contact': 'contact', '/shipping': 'shipping', '/refunds': 'refunds', '/legal': 'notice' };

test('every public page uses the 3D layer last, one main heading and pictures that exist', () => {
  for (const file of PAGES) {
    const html = read(file); const head = html.slice(0, html.indexOf('</head>'));
    assert.match(html, /<body class="k3 k3-(site|\{\{key\}\})">/, file);
    assert.ok(head.lastIndexOf('kinan-3d.css') > Math.max(head.lastIndexOf('</style>'), head.lastIndexOf('site-pages.css'), head.lastIndexOf('kinan.css')), file);
    for (const [, src] of html.matchAll(/src="\/assets\/([\w.-]+\.webp)"/g)) assert.ok(fs.statSync(path.join(PUB, 'assets', src)).size < 20 * 1024, src);
    for (const [tag] of html.matchAll(/<img class="kn-art"[^>]*>/g)) assert.match(tag, /width="\d+" height="\d+" alt=""/, file);
    assert.ok((html.match(/k3-band kn-band/g) || []).length <= 1, `${file}: one band at most`);
  }
});

test('legal texts keep every word: only headings gain an id and long texts a contents list', () => {
  for (const [url, file] of Object.entries(LEGAL)) {
    const html = legal.render(url); const source = read(`legal/${file}.html`);
    const article = html.slice(html.indexOf('<article'), html.indexOf('</article>')).replace(/<h2 id="section-\d+">/g, '<h2>');
    let at = 0;
    for (const piece of source.split(/\{\{\w+\}\}/)) { const i = article.indexOf(piece, at); assert.ok(i >= at, `${url}: ${piece.slice(0, 60)}`); at = i + piece.length; }
    const titles = (source.match(/<h2>/g) || []).length;
    const links = [...html.matchAll(/<li><a href="#(section-\d+)">/g)].map((m) => m[1]);
    assert.strictEqual(links.length, titles >= 4 ? titles : 0, url);
    for (const id of links) assert.ok(html.includes(`<h2 id="${id}">`), `${url} ${id}`);
    assert.doesNotMatch(html, /<script|\{\{/, `${url} runs no scripts`);
    assert.doesNotMatch(article, /<img/, `${url} has no pictures`);
  }
  assert.match(legal.render('/privacy/ar'), /<summary>المحتويات<\/summary>/);
  assert.match(legal.render('/terms'), /<summary>Contents<\/summary>/);
});

test('the partner guide is fully Arabic: every sentence, with the same code words and links', () => {
  const html = read('partner-guide.html');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const blocks = [...main.matchAll(/<(h1|h2|h3|p|li|dt|dd)((?:\s[^>]*)?)>([\s\S]*?)<\/\1>/g)].filter((m) => m[3].trim());
  assert.ok(blocks.length > 40);
  const decode = (v) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  for (const [, , attrs, english] of blocks) {
    const ar = decode((attrs.match(/data-ar="([^"]*)"/) || [])[1] || '');
    assert.match(ar, /[\u0600-\u06ff]/, english.slice(0, 80));
    for (const re of [/<code>[^<]*<\/code>/g, /href="[^"]*"/g]) assert.deepStrictEqual((ar.match(re) || []).sort(), (english.match(re) || []).sort(), english.slice(0, 80));
  }
  assert.doesNotMatch(read('assets/partner-guide.js'), /innerHTML = (?!KinanSettings\.button|el\.dataset\.ar)/, 'only text written by Kinan is set as HTML');
});

test('carriers open with a short list; a search or filter starts it again', () => {
  const html = read('carriers.html');
  assert.match(html, /items\.slice\(0, shown\)/); assert.match(html, /id="more" hidden/);
  assert.strictEqual((html.match(/shown = FIRST;/g) || []).length, 4);
  for (const word of ['regions', 'number', 'search', 'type']) assert.strictEqual((html.match(new RegExp(`${word}: '`, 'g')) || []).length >= 2, true, word);
});

test('the catalogue skips empty departments and still prints white A4 pages', () => {
  const html = read('catalogue.html');
  assert.match(html, /only \? section\.id === only : section\.items\.length/);
  assert.match(html, /@media screen \{ :root\[data-theme="dark"\]/);
  assert.match(html, /@media print[\s\S]*\.head \{ display: none !important; \}[\s\S]*width: 210mm; height: 297mm/);
});

test('account deletion: the red button comes after the confirmation box, and the texts did not change', () => {
  const html = read('delete-account.html');
  assert.ok(html.indexOf('data-label="confirm"') < html.indexOf('class="btn del-go"'));
  assert.match(html, /Deletion is permanent\. Your profile and saved addresses are removed or anonymized\./);
  assert.match(html, /<input type="checkbox" required>/);
});

test('the partner pages and their PDF guide wear the Seller colours and logo, and no other public page does', () => {
  for (const file of PAGES) {
    const html = read(file); const partner = file.startsWith('partner');
    assert.strictEqual(/<html[^>]* data-app="seller"/.test(html), partner, file);
    if (!partner) continue;
    for (const name of ['icon-seller-192.png', 'logo-seller.png', 'obj-partners-seller.webp']) assert.ok(html.includes(`/assets/${name}"`), `${file} ${name}`);
    assert.doesNotMatch(html, /logo-main|\/icon-192|obj-partners\.webp/, file);
    assert.match(html, /site-pages\.css\?v=\d+"/, `${file}: cached copies of the old colours are not reused`);
  }
  const css = read('assets/site-pages.css');
  assert.match(css, /:root\[data-app="seller"\] \.k3-site \{ --k3-brand: #48278c;/);
  assert.match(css, /:root\[data-app="seller"\] \.k3-site pre \{ background: #2b2050;/);
  const guide = fs.readFileSync(path.join(__dirname, '../scripts/partner-guide.js'), 'utf8');
  assert.match(guide, /logo-seller\.png/); assert.doesNotMatch(guide, /logo-main|#0a5c3d|#0a6b46/);
});

test('the carriers page is reached from Kinan Ship and wears its navy colours and logo', () => {
  const html = read('carriers.html');
  assert.match(html, /<html[^>]* data-app="ship"/); assert.match(html, /site-pages\.css\?v=\d+"/);
  for (const name of ['icon-ship-192.png', 'logo-ship.png', 'obj-van-ship.webp']) assert.ok(html.includes(`/assets/${name}"`), name);
  assert.doesNotMatch(html, /logo-main|\/icon-192|obj-van\.webp/);
  assert.match(html, /<a class="brand" href="\/ship">/); assert.match(html, /href="\/shop#\/track"/, 'order tracking stays reachable');
  assert.match(read('assets/site-pages.css'), /:root\[data-app="ship"\] \.k3-site \{ --k3-brand: #10264d;/);
  assert.deepStrictEqual(PAGES.filter((f) => /<html[^>]* data-app="ship"/.test(read(f))), ['carriers.html']);
});

test('every page wears the colours of its own platform', () => {
  const APP = { 'seller.html': 'seller', 'ship.html': 'ship', 'ship-soon.html': 'ship', 'admin-ebay.html': 'admin', 'admin/erp-dashboard.html': 'admin' };
  for (const [file, app] of Object.entries(APP)) assert.match(read(file), new RegExp(`<html[^>]* data-app="${app}"`), file);
  assert.match(read('download.html'), /<html[^>]* data-app="\{\{key\}\}"/);
  assert.doesNotMatch(read('download.html'), /'warehouse' \? 'admin'/, 'the warehouse page shows its own logo');
  for (const file of ['admin-ebay.html', 'admin/erp-dashboard.html', 'warehouse-libya.html', 'api-docs.html']) assert.doesNotMatch(read(file), /#016744/i, `${file}: the shop green`);
  assert.match(read('api-docs.html'), /#48278c[\s\S]*logo-seller\.png/);
  const css = read('assets/kinan.css');
  for (const app of ['seller', 'ship', 'admin', 'reels', 'warehouse']) assert.match(css, new RegExp(`:root\\[data-app="${app}"\\]\\[data-theme="dark"\\] \\{ --jade: `), app);
  for (const app of ['seller', 'ship', 'reels', 'warehouse']) assert.match(css, new RegExp(`:root\\[data-app="${app}"\\]\\[data-theme="dark"\\] \\{ --chip: #\\w+; --bg: `), app);
});

test('only the Seller Terms among the legal texts are purple', () => {
  for (const url of [...Object.keys(LEGAL)]) {
    const html = legal.render(url); const seller = url === '/seller-terms';
    assert.strictEqual(html.includes('data-app="seller"'), seller, url);
    assert.strictEqual(html.includes('/assets/logo-seller.png'), seller, url); assert.strictEqual(html.includes('/assets/logo-main.png'), !seller, url);
    assert.ok(html.includes(`name="theme-color" content="${seller ? '#48278c' : '#016744'}"`), url);
  }
});

test('the password page and its emailed link follow the app of the account', () => {
  const { resetUrl } = require('../src/http/request');
  for (const app of ['seller', 'admin', 'warehouse']) {
    assert.match(resetUrl('abc', app), new RegExp(`/reset\\?app=${app}#t=abc$`));
    for (const f of ['logo', 'favicon']) assert.ok(fs.existsSync(path.join(PUB, 'assets', f === 'logo' ? `logo-${app}.png` : `favicon-${app}-48.png`)), `${f} ${app}`);
  }
  assert.match(resetUrl('abc', 'buyer'), /\/reset#t=abc$/); assert.match(resetUrl('abc'), /\/reset#t=abc$/);
  const html = read('reset.html');
  assert.match(html, /hasOwnProperty\.call\(NAMES, app\) \? app : 'shop'/, 'an unknown ?app= is the shop, never part of the page');
});
