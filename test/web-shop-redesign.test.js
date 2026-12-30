'use strict';
/*
 * Web shop redesign (phase 7, E1/E2): the four marketplace stages match the design tokens and the Shop app's rules,
 * and the page-level brief rules hold (no language switch in headers, footer payment marks, web-only extras).
 * Static checks and a VM run of public/assets/common.js; no network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function common(lang = 'en') {
  const head = { children: [], appendChild(n) { this.children.push(n); } };
  const document = { addEventListener() {}, getElementById: (id) => head.children.find((n) => n.id === id) || null, head, createElement: () => ({}) };
  const window = { KinanLang: { lang, t: (x) => x }, addEventListener() {} };
  return vm.runInNewContext(`${read('public/assets/common.js')}\nK`, {
    window, document, KinanLang: window.KinanLang, URLSearchParams, location: { pathname: '/shop' },
    localStorage: { getItem() {}, setItem() {}, removeItem() {} }, sessionStorage: { getItem() {}, setItem() {} }
  });
}

test('the four stages are the token stages, in order, in English and Arabic', () => {
  const tokens = JSON.parse(read('design/tokens/kinan-design-tokens.json')).tracking.marketplaceStages;
  assert.equal(tokens.length, 4);
  const states = common().stageStates('paid', []);
  assert.deepEqual(JSON.parse(JSON.stringify(states.map((s) => [s.key, s.en, s.ar]))), tokens.map((s) => [s.key, s.en, s.ar]));
});

test('stages follow the order status and the timeline, like the Shop app', () => {
  const K = common();
  const reached = (status, timeline = []) => JSON.parse(JSON.stringify(K.stageStates(status, timeline).filter((s) => s.reached).map((s) => s.key)));
  assert.deepEqual(reached('pending_payment'), []);
  assert.deepEqual(reached('cancelled', [{ event: 'paid', at: 1 }]), []);
  assert.deepEqual(reached('paid'), ['paid']);
  assert.deepEqual(reached('ready_to_ship'), ['paid', 'preparing']);
  // A carrier event can arrive before the status moves: the timeline moves the stage forward, never back.
  assert.deepEqual(reached('shipped', [{ event: 'out_for_delivery', at: 5 }]), ['paid', 'preparing', 'shipped']);
  assert.deepEqual(reached('ready_to_ship', [{ event: 'out_for_delivery', at: 5 }]), ['paid', 'preparing', 'shipped']);
  assert.equal(K.stageStates('shipped', []).find((s) => s.current).key, 'shipped');
  assert.equal(K.stages('pending_payment', []), '');
});

test('the timeline is labelled in the page language and marks the current step with text, not colour only', () => {
  const ar = common('ar').stages('procuring', [{ event: 'paid', at: Date.UTC(2026, 11, 1) }]);
  assert.match(ar, /قيد التجهيز/);
  assert.match(ar, /aria-current="step"/);
  assert.match(ar, /\(تم\)/);
  assert.match(ar, /data-no-tr/, 'the page translator must not replace the token labels');
  const en = common().stages('delivered', []);
  assert.equal((en.match(/class="on/g) || []).length, 4);
});

test('phones show no stages (owner, 25 Dec 2026), in the browser and in the apps', () => {
  assert.match(read('public/assets/common.js'), /@media\(max-width:720px\)\{\.stg\{display:none\}\}/);
  for (const f of ['mobile/lib/features/orders_tracking/presentation/order_sections.dart', 'ship/lib/features/bookings/presentation/booking_status_screen.dart']) assert.doesNotMatch(read(f), /Timeline\(/, f);
});

test('order detail and public tracking show the four stages', () => {
  const orders = read('public/assets/route-orders.js');
  assert.match(orders, /K\.stages\(o\.status, o\.timeline, KinanUI\.renderArt\)/);
  assert.match(orders, /K\.stages\(t\.status, t\.timeline, KinanUI\.renderArt\)/);
});

test('footer shows the payment logos and one short legal line, without Stripe and the cart empty state uses the brief copy', () => {
  const common = read('public/assets/common.js');
  const foot = common.slice(common.indexOf('function footer(op)'), common.indexOf('function registerSW'));
  assert.match(foot, /PAY_ICONS\.map/);
  for (const [f, alt] of [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['amex', 'American Express'], ['apple', 'Apple Pay'], ['google', 'Google Pay']]) {
    assert.ok(common.includes(`['${f}', '${alt}']`), alt);
    assert.match(read(`public/assets/pay-${f}.svg`), /^<svg /);
  }
  assert.ok(!/Stripe|All rights reserved|trading name/.test(foot));
  for (const part of ['o.name', 'o.registered_in', 'o.company_number', 'Registered office: ', 'o.address']) assert.ok(foot.includes(part), part); // UK company details stay
  assert.ok(read('public/assets/i18n.js').includes('\\u2066$3\\u2069'), 'the address keeps its left-to-right order in Arabic');
  for (const f of ['about.html', 'about-en.html']) { // the main site shows the same logos and short company line
    const main = read(`public/${f}`).match(/<footer>[\s\S]*<\/footer>/)[0];
    for (const i of ['visa', 'mastercard', 'amex', 'apple', 'google']) assert.ok(main.includes(`/assets/pay-${i}.svg`), `${f} ${i}`);
    assert.match(main, /KINAN COMMERCE LTD[\s\S]*17613327[\s\S]*71-75 Shelton Street, London, WC2H 9JQ/);
  }
  const cart = read('public/assets/route-cart.js');
  assert.match(cart, /Browse products now/);
  const i18n = read('public/assets/i18n.js');
  assert.match(i18n, /'Your cart is empty': 'السلة فارغة'/);
  assert.match(i18n, /'Browse products now': 'تصفّح المنتجات الآن'/);
});

test('the DDP badge is shown only when the server says duties are included', () => {
  for (const f of ['public/assets/core.js', 'public/assets/route-pdp.js']) {
    const src = read(f);
    assert.match(src, /class="ddp/, f);
    assert.match(src, /taxes_included/, f);
  }
  // Cart and checkout share one badge (core.js importNote): every item covered and the server's flag
  assert.match(read('public/assets/core.js'), /import_cover === 'all'\) return !q\.taxes_included \? '' : `<span class="ddp"/);
  for (const f of ['public/assets/route-cart.js', 'public/assets/route-checkout.js']) {
    assert.match(read(f), /importNote\(q, items\)/, f);
    assert.doesNotMatch(read(f), /class="ddp/, f);
  }
});

test('download.html carries the four exact app logos, one per app page, and the admin page exists', () => {
  const dl = read('public/download.html');
  for (const logo of ['logo-main.png', 'logo-seller.png', 'logo-ship.png', 'logo-admin.png']) {
    assert.match(dl, new RegExp(logo.replace('.', '\\.')), logo);
    assert.ok(fs.existsSync(path.join(ROOT, 'public/assets', logo)), `${logo} exists`);
  }
  assert.match(read('src/server.js'), /\/download\/admin/);
});

test('about pages list the four marketplace stages', () => {
  for (const f of ['public/about.html', 'public/about-en.html']) {
    const m = read(f).match(/<ol class="stages"[\s\S]*?<\/ol>/);
    assert.ok(m, f);
    assert.equal((m[0].match(/<li/g) || []).length, 4, f);
  }
});

test('each app has its own page in its own colours, with its download at the top', () => {
  const pages = [['about.html', null, '#064534', '/download'], ['about-seller.html', 'seller-theme', '#48278C', '/download/seller'],
    ['about-ship.html', 'ship-theme', '#10264D', '/download/ship'],
    ['about-reels.html', 'reels-theme', '#07131F', '/download/reels']];
  for (const [f, theme, color, dl] of pages) {
    for (const file of [f, f.replace('.html', '-en.html')]) {
      const html = read(`public/${file}`);
      if (theme) assert.match(html, new RegExp(`<body class="${theme}">`), file);
      assert.match(html, new RegExp(`name="theme-color" content="${color}"`), file);
      const header = html.match(/<header[\s\S]*?<\/header>/)[0];
      assert.ok(header.includes(`class="locale header-download" href="https://kinan.shop${dl}"`), `${file}: Download at the top`);
    }
  }
  for (const f of ['guide.html', 'guide-en.html']) assert.match(read(`public/admin/${f}`), /<meta name="robots" content="noindex">/, 'the team page stays out of search');
  const ship = read('public/about-ship.html');
  const shipStages = ship.match(/<ol class="stages">([\s\S]*?)<\/ol>/)[1];
  assert.deepEqual([...shipStages.matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]), ['تم الحجز والدفع', 'تم التسليم للناقل', 'في الطريق', 'تم التسليم']);
  assert.doesNotMatch(ship, /class="app-visual"/, 'the stages are written once, in their own section');
  assert.doesNotMatch(ship, /£|€|\$\d/, 'no invented Ship prices');
  const admin = read('public/admin/guide.html');
  assert.match(admin, /class="level none">لا وصول</, '"No access" uses the neutral grey level');
  assert.match(read('public/assets/about-kinan.css'), /\.level\.none\{background:#e4e9e6;color:#46544f\}/);
  const css = read('public/assets/kinan.css');
  assert.match(css, /@media \(display-mode:standalone\)\{\.dlbtn\{display:none!important\}\}/, 'no Download inside the installed app');
  // The introduction opens inside the app too (shop footer link): the website keeps Download, the app hides it
  const about = read('public/assets/about-kinan.css');
  const button = '.header-download[href="https://kinan.shop/download"]{display:none}';
  assert.ok(about.includes(`@media(display-mode:standalone){${button}}`), 'installed app');
  assert.ok(about.includes(`html.in-app ${button}`), 'native and iPhone home-screen app');
  for (const f of ['about-kinan-language.js', 'common.js']) assert.match(read(`public/assets/${f}`), /navigator\.standalone === true\)+ document\.documentElement\??\.classList\?\.add\('in-app'\)/, f);
  assert.match(read('src/seo.js'), /\['\/about\/ship\/', 'monthly'/);
});
