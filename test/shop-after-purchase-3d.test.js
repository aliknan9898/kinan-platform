// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// After the purchase in the 3D design: orders, tracking, account, wallet, points, gift cards, shops, password page.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const pub = path.join(__dirname, '..', 'public');
const read = (f) => fs.readFileSync(path.join(pub, f), 'utf8');
const UI = require('../public/assets/ui.js');
const account = read('assets/route-account.js');
const orders = read('assets/route-orders.js');
const ar = read('assets/i18n.js');

test('each order stage has its own object, and pages that do not ask for pictures get none', () => {
  const common = read('assets/common.js');
  const map = vm.runInNewContext(`(${common.match(/var STAGE_ART = (\{[^}]+\})/)[1]})`);
  assert.deepStrictEqual(Object.keys(map), ['paid', 'preparing', 'shipped', 'delivered']);
  assert.strictEqual(new Set(Object.values(map)).size, 4);
  for (const name of Object.values(map)) assert.match(UI.renderArt(name), /^<img /, name);
  assert.match(common, /\(art \? art\(STAGE_ART\[s\.key\]\) : ''\)/);
});

test('the status card has an object for every live status; a cancelled order keeps its plain icon', () => {
  const art = vm.runInNewContext(`(${orders.match(/const HERO_ART = (\{[^}]+\})/)[1]})`);
  for (const s of ['pending_payment', 'paid', 'procuring', 'awaiting_parcels', 'ready_to_ship', 'shipped', 'delivered', 'refunded', 'attention']) assert.match(UI.renderArt(art[s]), /^<img /, s);
  assert.strictEqual(UI.renderArt(art.cancelled), '');
});

test('the account opens with six shortcuts to real pages, named in Arabic', () => {
  const src = account.slice(account.indexOf('const accountTiles'), account.indexOf("function account("));
  const html = vm.runInNewContext(`${src}; accountTiles()`, { esc: UI.esc, KinanUI: UI, KinanLang: { t: (x) => x } });
  const links = [...html.matchAll(/<a href="(#\/[a-z]+)"><img [^>]+><b>([^<]+)<\/b>/g)];
  assert.strictEqual(links.length, 6);
  const core = read('assets/core.js');
  for (const [, href, name] of links) {
    assert.ok(core.includes(`[/^#\\${href.slice(1)}`), href);
    assert.ok(ar.includes(`'${name}': '`), name);
  }
});

test('no emoji stand in for icons on the account pages', () => {
  assert.doesNotMatch(account, /[\u{1F300}-\u{1FAFF}\u{2728}\u{23F3}\u{2709}]/u);
});

test('the gift card message escapes the address it was sent to', () => {
  assert.match(account, /const done = \(to\) => \{ v\.innerHTML = KinanUI\.renderEmpty\(/);
  assert.doesNotMatch(UI.renderEmpty({ title: 'x', desc: '<img src=x>' }), /<img/);
});

test('the password page uses the shared design and loads its helpers before its script', () => {
  const html = read('reset.html');
  assert.match(html, /<link rel="stylesheet" href="\/assets\/kinan-3d\.css">/);
  assert.ok(html.indexOf('/assets/ui.js') > 0 && html.indexOf('/assets/ui.js') < html.indexOf('KinanUI.renderArt('));
  for (const [, name] of html.matchAll(/art\('(\w+)'\)/g)) assert.match(UI.renderArt(name), /^<img /, name);
});

test('amounts in the wallet and points history keep their sign in front in Arabic', () => {
  assert.match(account, /<bdi dir="ltr">\$\{e\.amount > 0 \? '\+' : ''\}\$\{money\(e\.amount, e\.currency\)\}<\/bdi>/);
  assert.match(account, /<bdi dir="ltr">\$\{e\.pts > 0 \? '\+' : ''\}/);
});

test('the account opens with the green card: name, Kinan ID, delivery country, bell and cart; no page title or store header', () => {
  const page = account.slice(account.indexOf('function account('), account.indexOf('async function savedPage'));
  const css = read('assets/shop.css');
  assert.match(page, /<section class="k3-band acct-hero"/);
  for (const part of ['id="acctname"', 'id="acctid"', 'id="acct-cart"', 'class="acct-glass cchip"']) assert.ok(page.includes(part), part);
  assert.doesNotMatch(page, /renderPageHead/);
  assert.match(page, /updateBadge\(\); renderCountryChip\(\); paintHeroId\(\);/);
  assert.match(read('assets/notifications.js'), /shop: \['#nav-cart', '#acct-cart'\]/, 'the bell stays reachable without the header');
  assert.match(css, /@media \(max-width: 760px\) \{\s*body:has\(#view \.acct\) \.topbar \{ display: none; \}/);
  assert.match(css, /body:has\(#view \.acct\) \.kn-fab-dock \{ display: none; \}/);
  assert.match(page, /cfg\.whatsapp \? `<a class="acrow" href="https:\/\/wa\.me\//, 'WhatsApp help stays reachable without the help button');
  assert.match(ar, /["']Kinan ID["']: ["']/);
});
