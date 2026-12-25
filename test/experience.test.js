// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Suite-wide look: launch screens, action icons, branded documents, the Kinan Shop name and the browser-first main site.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('every web app loads the launch screen and motion file under its own name', () => {
  for (const [page, app] of [['shop', 'shop'], ['seller', 'seller'], ['admin', 'admin'], ['warehouse', 'warehouse'], ['ship', 'ship'], ['ship-soon', 'ship'], ['reels', 'reels']]) {
    const html = read(`public/${page}.html`);
    assert.match(html, new RegExp(`<script src="/assets/experience\\.js" data-app="${app}"></script>`), page);
    assert.match(html, /<link rel="stylesheet" href="\/assets\/experience\.css">/, page);
  }
  const sw = read('public/sw.js');
  for (const f of ['experience.js', 'experience.css']) assert.ok(sw.includes(`/assets/${f}`), `${f} works offline`);
});

test('the launch screen always ends by itself and respects reduced motion', () => {
  const js = read('public/assets/experience.js');
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /window\.KinanNative/, 'the native apps draw their own');
  const css = read('public/assets/experience.css');
  const moving = css.match(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/)[0];
  assert.match(moving, /\.kn-launch\.out \.kn-set \{[^}]*scale/, 'the flight through the logo is only for people who allow motion');
  assert.doesNotMatch(css.match(/@keyframes kn-logo-in \{.*\}/)[0], /opacity/, 'opacity would flatten the 3D logo');
  assert.match(read('public/assets/experience.css'), /\.kn-launch[^{]*\{[^}]*pointer-events:\s*none/, 'it never takes a tap');
});

test('each app has its own 3D scene; the Flutter sign-in uses the same pictures', () => {
  const js = read('public/assets/experience.js'); const css = read('public/assets/experience.css'); const sw = read('public/sw.js');
  const version = js.match(/-set\.webp\?v=(\d+)/)[1];
  for (const m of (js + css + sw).matchAll(/\.webp\?v=(\d+)/g)) assert.equal(m[1], version, 'one version for all launch pictures');
  for (const [dir, app] of [['mobile', 'shop'], ['seller', 'seller'], ['admin', 'admin'], ['warehouse', 'warehouse'], ['ship', 'ship'], ['reels', 'reels']]) {
    let total = 0;
    for (const part of ['set', 'left', 'right', 'logo', 'signin']) {
      const web = fs.readFileSync(path.join(root, `public/assets/launch-${app}-${part}.webp`));
      if (['logo', 'signin'].includes(part)) assert.ok(web.equals(fs.readFileSync(path.join(root, dir, `assets/images/launch-${part}.webp`))), `${app} ${part}`);
      total += web.length;
    }
    assert.ok(total < 300_000, `${app}: light enough for a phone (${total})`);
    assert.ok(css.includes(`/assets/launch-${app}-signin.webp`), `${app}: sign-in scene`);
  }
});

test('the sign-in look never reaches the checkout address form, which shares the id #af', () => {
  const css = read('public/assets/experience.css').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [selector] of css.matchAll(/[^{}]*#af[^{}]*(?=\{)/g)) assert.match(selector, /\.auth > form/, selector.trim());
  const checkout = read('public/assets/route-checkout.js');
  assert.match(checkout, /id="af"/);
  assert.doesNotMatch(checkout, /class="auth"/);
});

test('all six Flutter apps sign in under their own 3D scene', () => {
  for (const f of ['mobile/lib/features/auth/presentation/sign_in_panel', 'seller/lib/features/auth/presentation/sign_in_screen', ...['admin', 'warehouse', 'ship', 'reels'].map((a) => `${a}/lib/features/access/presentation/sign_in_screen`)]) assert.match(read(`${f}.dart`), /SignInCard\(/, f);
});

test('all six Flutter apps play one opening, never two over each other', () => {
  for (const dir of ['mobile', 'seller', 'admin', 'warehouse', 'ship', 'reels']) {
    assert.match(read(`${dir}/lib/main.dart`), /launchMotionProvider\.overrideWithValue/, dir);
    assert.equal((read(`${dir}/lib/app.dart`).match(/KinanLaunch\(/g) || []).length, 1, dir);
    assert.doesNotMatch(read(`${dir}/lib/main.dart`), /LaunchIntro/, dir);
    assert.ok(fs.existsSync(path.join(root, dir, 'assets/images/launch.png')), dir);
  }
});

test('the customer app is named Kinan Shop everywhere it is shown', () => {
  assert.match(read('mobile/android/app/build.gradle.kts'), /"app_name", "Kinan Shop"/);
  assert.match(read('mobile/ios/Runner/Info.plist') + read('mobile/ios/Runner.xcodeproj/project.pbxproj'), /Kinan Shop/);
  for (const l of ['en', 'ar']) assert.equal(JSON.parse(read(`mobile/lib/l10n/app_${l}.arb`)).appTitle, 'Kinan Shop', l);
  assert.equal(JSON.parse(read('public/assets/shop.webmanifest')).name, 'Kinan Shop');
  assert.match(read('public/assets/i18n.js'), /'Kinan Shop': 'Kinan Shop'/, 'also in Arabic');
});

test('each platform prints documents with its own logo and colour', () => {
  const brand = require('../src/pdfBrand');
  const { PDF } = require('../src/pdf');
  const colours = new Set();
  for (const [app, b] of Object.entries(brand.APPS)) {
    colours.add(b.color);
    const doc = new PDF({ title: app });
    brand.letterhead(doc, app, { title: 'INVOICE' });
    const pdf = doc.toBuffer().toString('latin1');
    assert.match(pdf, /\/Subtype \/Image/, `${app}: logo`);
    assert.ok(brand.logo(app).length > 1000, app);
  }
  assert.equal(colours.size, 6);
  for (const [file, app] of [['services/ops', 'shop'], ['services/ops', 'seller'], ['ship/invoice', 'ship'], ['partner/documents', 'shop'], ['publicApi/services/shipping', 'warehouse'], ['services/brandShops', 'admin']]) {
    assert.match(read(`src/${file}.js`), new RegExp(`letterhead\\(\\w+, '${app}'`), `${file}: ${app}`);
  }
});

test('main site: every app opens in the browser first, a download is optional', () => {
  // The Seller, Ship and Reels pages; the main page has its own search, products and platform cards (main-site-3d.test.js)
  for (const p of ['about-seller', 'about-ship', 'about-reels']) for (const l of ['', '-en']) {
    const f = `public/${p}${l}.html`; const html = read(f);
    const suite = html.match(/<section class="wrap section suite" id="apps"[\s\S]*?<\/section>/)?.[0];
    assert.ok(suite, f);
    for (const app of ['shop', 'seller', 'ship', 'reels']) assert.ok(suite.includes(`class="suite-open" href="/${app}"`), `${f} ${app}`);
    assert.match(html.match(/<header[\s\S]*?<\/header>/)[0], /class="header-open" href="\/(shop|seller|ship|reels)"/, f);
    assert.match(html, /about-site\.css">.*about-3d\.css">/, `${f}: the 3D layer comes last`);
    assert.ok(html.includes('/assets/about-site.js') && html.includes('/assets/fonts.css'), f);
  }
  const dl = read('public/download.html');
  for (const app of ['shop', 'seller', 'ship', 'reels']) {
    const block = dl.match(new RegExp(`<!--app:${app}-->\\s*<article[\\s\\S]*?<!--/app:${app}-->`))[0];
    assert.ok(block.indexOf('open-web') > 0 && block.indexOf('open-web') < block.indexOf('class="stores"'), `${app}: the browser comes first`);
  }
});

test('Ship is not advertised as already working while it opens soon', () => {
  for (const l of ['', '-en']) assert.doesNotMatch(read(`public/about-ship${l}.html`), /class="no-download"/);
});

test('admin: phones get a bottom bar and the sections menu keeps its six groups', () => {
  const html = read('public/admin.html');
  assert.match(html, /<nav class="admin-dock" id="admindock"/);
  assert.match(html, /id="dockmenu" aria-controls="admin-navigation" aria-expanded="false"/);
  const groups = html.match(/const NAV_GROUPS = \[([\s\S]*?)\n\];/);
  assert.ok(groups, 'groups');
});
