// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Every platform wears the colour of its own logo; the van carries the logo; banners stay small; every button has an icon.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const { readTable, dartTable, TARGET } = require('../scripts/build-button-icons.js');

const luminance = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('each platform uses the colour of its logo and white words stay readable on it', () => {
  const css = read('public/assets/kinan-3d.css');
  for (const [app, colour] of [['shop', '#016744'], ['seller', '#48278c'], ['ship', '#10264d'], ['admin', '#172923'], ['warehouse', '#1d4ed8'], ['reels', '#0279b7']]) {
    const own = app === 'shop' ? read('public/assets/kinan.css') : css.slice(css.indexOf(`.k3-${app}`));
    assert.ok(own.toLowerCase().includes(colour), app);
    assert.ok(contrast('#ffffff', colour) >= 4.5, `${app} ${contrast('#ffffff', colour).toFixed(2)}`);
  }
  assert.match(read('public/admin.html'), /--accent:#172923/, 'the admin site is graphite, not shop green');
  assert.match(read('admin/lib/core/admin_theme.dart'), /jade: KinanAdminAccent\.primary/, 'and so is the admin app');
  for (const f of ['public/assets/kinan.css', 'public/shop.html', 'design/tokens/kinan-design-tokens.json']) assert.doesNotMatch(read(f), /#036747/i, `${f}: the earlier green is gone`);
});

test('every platform opens on its own world, and the logo on the pictures is always the original file', () => {
  const seen = new Set();
  for (const app of ['shop', 'seller', 'ship', 'warehouse', 'admin', 'reels']) {
    for (const part of ['set', 'signin']) {
      const file = fs.readFileSync(path.join(root, `public/assets/launch-${app}-${part}.webp`));
      seen.add(file.toString('base64')); assert.ok(file.length < 110 * 1024, `${app} ${part} stays light`);
    }
  }
  assert.equal(seen.size, 12, 'no two platforms share a picture');
  assert.match(read('scripts/launch-scenes/art.py'), /launch-\{app\}-logo\.webp/);
});

test('the truck is a van with the KINAN logo everywhere', () => {
  assert.ok(!fs.existsSync(path.join(root, 'public/assets/obj-truck.webp')));
  assert.ok(!fs.existsSync(path.join(root, 'packages/kinan_core/assets/objects/truck.webp')));
  for (const app of ['', '-seller', '-ship', '-warehouse', '-admin', '-reels']) assert.ok(fs.existsSync(path.join(root, `public/assets/obj-van${app}.webp`)), app);
  assert.ok(fs.readFileSync(path.join(root, 'public/assets/obj-van.webp')).equals(fs.readFileSync(path.join(root, 'packages/kinan_core/assets/objects/van.webp'))));
  for (const f of ['core.js', 'common.js', 'route-orders.js', 'ui.js', 'experience.js', 'about-site.js']) assert.doesNotMatch(read(`public/assets/${f}`), /\btruck:|art: 'truck'|obj-truck/, f);
});

test('the banners stay small', () => {
  const home = read('public/assets/home3d.css'); const k3 = read('public/assets/kinan-3d.css');
  assert.ok(Number(/\.h3-hero img \{ width: auto; height: (\d+)px/.exec(home)[1]) <= 160);
  assert.ok(Number(/@media \(max-width: 760px\)[\s\S]*?\.h3-hero img \{ height: (\d+)px/.exec(home)[1]) <= 110);
  assert.match(k3, /max-width: 640px[^}]*\.kn-band|\.kn-band \{ padding: 10px 14px/);
  assert.match(read('packages/kinan_core/lib/core/ui/kinan_3d.dart'), /box\.maxWidth >= 300 \? 72 : 60/);
});

test('one table of button icons: the same action looks the same in both languages, on the site and in the apps', () => {
  const table = readTable();
  const look = (label) => { const r = table.rules.find((x) => new RegExp(x.words, 'i').test(label.trim())); return r ? `${r.icon} ${r.tone}` : 'next blue'; };
  for (const [en, ar, want] of [['Save', 'حفظ', 'save green'], ['Delete', 'حذف', 'trash red'], ['Cancel', 'إلغاء', 'stop red'], ['Sign out', 'تسجيل الخروج', 'logout red'], ['Pay', 'ادفع', 'card yellow'],
    ['Check out', 'إتمام الشراء', 'card yellow'], ['Buy now', 'اشترِ الآن', 'cart green'], ['Edit', 'تعديل', 'edit yellow'], ['Search', 'بحث', 'search blue'], ['Try again', 'حاول مجددًا', 'refresh green'],
    ['Privacy', 'الخصوصية', 'doc blue'], ['Back', 'رجوع', 'back plain'], ['Track order', 'تتبع الطلب', 'van green'], ['Something new entirely', 'شيء آخر تمامًا', null]]) {
    if (want) { assert.equal(look(en), want, en); assert.equal(look(ar), want, ar); }
  }
  for (const r of table.rules) { assert.ok(table.paths[r.icon], `${r.icon} is drawn`); assert.match(r.tone, /^(green|yellow|blue|red|plain)$/); }
  assert.equal(fs.readFileSync(TARGET, 'utf8'), dartTable(table), 'run node scripts/build-button-icons.js');
  for (const [tile, glyph] of [['#c0261d', '#ffffff'], ['#ffbd00', '#172923'], ['#1f7a4d', '#ffffff'], ['#1d5fd1', '#ffffff'], ['#5b6b64', '#ffffff']]) assert.ok(contrast(tile, glyph) >= 4.5, tile);
});

test('pages with buttons load the icons; a page that is not an app plays no opening', () => {
  for (const f of ['partners', 'partner-guide', 'download', 'carriers', 'catalogue', 'delete-account', 'reset', 'ly', 'about', 'about-en', 'about-seller', 'about-ship', 'about-reels']) {
    const html = read(`public/${f}.html`);
    assert.match(html, /experience\.js" data-app="site"/, f); assert.match(html, /experience\.css/, f);
  }
  assert.match(read('public/assets/experience.js'), /if \(!\(app in APPS\)\) return;/);
});

test('language choices carry no icon: it covered the first letters of the names on phones', () => {
  const js = read('public/assets/experience.js');
  assert.match(js, /const PLAIN = '\.langpick, \.applang:not\(\.apptheme\),/);
  assert.match(js, /b\.closest\(PLAIN\)/);
  assert.match(read('public/assets/i18n.js'), /class="langpick"/);
  assert.match(read('public/assets/app-settings.js'), /class="applang" data-no-tr/);
});
