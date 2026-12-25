// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Shop update spec v1, PR 3: shared UI components (public/assets/ui.js).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const UI = require('../public/assets/ui.js');

const XSS = '<img src=x onerror=alert(1)>"\'`&';

test('esc() neutralises HTML, quotes and backticks', () => {
  assert.strictEqual(UI.esc(XSS), '&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&#96;&amp;');
  assert.strictEqual(UI.esc(null), '');
  assert.strictEqual(UI.esc(0), '0');
});

test('renderPrice() in EN and AR keeps Latin digits inside <bdi dir="ltr">', () => {
  const en = UI.renderPrice({ price: 12.9, currency: 'EUR' }, { lang: 'en' });
  assert.match(en, /<bdi dir="ltr" class="kn-price__now kn-num">€12\.90<\/bdi>/);
  const ar = UI.renderPrice({ price: 12.9, currency: 'EUR' }, { lang: 'ar' });
  assert.match(ar, /<bdi dir="ltr" class="kn-price__now kn-num">[^<]*12\.90[^<]*<\/bdi>/);
  assert.doesNotMatch(ar, /[٠-٩]/, 'no Arabic-Indic digits');
  const gbp = UI.renderPrice({ price: 5, currency: 'GBP', from: true }, { lang: 'ar' });
  assert.match(gbp, /kn-price__from">من</);
  assert.match(gbp, /£5\.00|5\.00/);
});

test('renderPrice() shows the old price and saving only for a real discount', () => {
  const none = UI.renderPrice({ price: 20, compareAt: 20, currency: 'EUR' });
  assert.doesNotMatch(none, /kn-price__was|kn-badge/);
  const fake = UI.renderPrice({ price: 20, compareAt: 15, currency: 'EUR' });
  assert.doesNotMatch(fake, /kn-price__was/);
  const sale = UI.renderPrice({ price: 15, compareAt: 20, currency: 'EUR' });
  assert.match(sale, /kn-price--sale/);
  assert.match(sale, /<s>€20\.00<\/s>/);
  assert.match(sale, /-25%/);
});

test('templates escape every untrusted field', () => {
  const html = [
    UI.renderCard({ id: XSS, title: XSS, image: XSS, badge: XSS, price: 1, rating: XSS, reviewCount: 3, etaShort: XSS }),
    UI.renderButton({ label: XSS, action: XSS }),
    UI.renderBadge(XSS, XSS),
    UI.renderChip({ label: XSS, key: XSS, count: XSS }),
    UI.renderField({ id: 'f', label: XSS, value: XSS, hint: XSS, error: XSS }),
    UI.renderTrustCluster({ heading: XSS, rows: [{ kind: 'delivery', text: XSS }] }),
    UI.renderDrawer({ id: 'd', title: XSS }),
    UI.renderJourney({ ariaLabel: XSS, steps: [{ state: XSS, label: XSS, date: XSS }] }),
    UI.renderEmpty({ title: XSS, desc: XSS, icon: XSS }),
    UI.renderFabDock({ whatsappUrl: 'javascript:alert(1)' }),
  ].join('');
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /javascript:/);
  assert.doesNotMatch(html, /is-<|kn-badge--</);
});

test('card: no rating without reviews, sold-out state, wishlist pressed state', () => {
  const c = UI.renderCard({ id: 'a1', title: 'T', image: '/i.jpg', price: 3, reviewCount: 0, rating: 5, available: false }, { lang: 'ar', saved: true });
  assert.doesNotMatch(c, /kn-rating/);
  assert.match(c, /is-out/);
  assert.match(c, /نفدت الكمية/);
  assert.match(c, /aria-pressed="true"/);
  assert.match(c, /width="400" height="500" loading="lazy"/);
});

test('field: LTR types get dir="ltr" and errors are linked with aria-describedby', () => {
  const f = UI.renderField({ id: 'em', label: 'Email', type: 'email', error: 'Required' });
  assert.match(f, /dir="ltr"/);
  assert.match(f, /aria-invalid="true"/);
  assert.match(f, /aria-describedby="em-err"/);
  assert.match(f, /id="em-err" role="alert"/);
});

test('journey: dates only on reached steps, aria-current on the current one', () => {
  const j = UI.renderJourney({ steps: [{ state: 'done', label: 'A', date: '1 Dec' }, { state: 'current', label: 'B', date: '2 Dec' }, { state: 'todo', label: 'C', date: '9 Dec' }] });
  assert.strictEqual((j.match(/<time/g) || []).length, 2);
  assert.match(j, /is-current" aria-current="step"/);
});

test('FAB dock hides on checkout/pay and rises on PDP/cart', () => {
  assert.ok(UI.fabHiddenFor('#/checkout'));
  assert.ok(UI.fabHiddenFor('#/pay/ord_1'));
  assert.ok(!UI.fabHiddenFor('#/cart'));
  assert.ok(!UI.fabHiddenFor('#/payments-info'));
  assert.ok(UI.fabRaisedFor('#/p/123'));
  assert.ok(UI.fabRaisedFor('#/cart'));
  assert.ok(!UI.fabRaisedFor('#/'));
});

// Minimal DOM stand-ins for the drawer focus/keyboard behaviour.
function fakeEl(name) {
  const l = {};
  return { name, hidden: true, focus() { doc.activeElement = this; }, querySelectorAll: () => [], querySelector: () => null,
    addEventListener: (t, f) => { l[t] = f; }, removeEventListener: (t) => { delete l[t]; }, fire: (t, e) => l[t] && l[t](e), l };
}
let doc;
test('kn-drawer opens, traps Tab, closes on Escape and restores focus', () => {
  const keyL = {};
  doc = { activeElement: null, body: { classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); } } },
    addEventListener: (t, f) => { keyL[t] = f; }, removeEventListener: (t) => { delete keyL[t]; } };
  const opener = fakeEl('opener');
  const a = fakeEl('first'); const z = fakeEl('last');
  const drawer = fakeEl('drawer');
  drawer.querySelectorAll = () => [a, z];
  UI.openDrawer(drawer, opener, doc);
  assert.strictEqual(drawer.hidden, false);
  assert.strictEqual(doc.activeElement, a);
  assert.ok(doc.body.classList.set.has('kn-lock'));
  let prevented = false;
  doc.activeElement = z;
  keyL.keydown({ key: 'Tab', shiftKey: false, preventDefault() { prevented = true; } });
  assert.ok(prevented); assert.strictEqual(doc.activeElement, a);
  keyL.keydown({ key: 'Escape', preventDefault() {} });
  assert.strictEqual(drawer.hidden, true);
  assert.strictEqual(doc.activeElement, opener);
  assert.ok(!doc.body.classList.set.has('kn-lock'));
  assert.strictEqual(keyL.keydown, undefined, 'key listener removed');
});

test('kn-drawer closes on scrim / [data-close] click', () => {
  doc = { activeElement: null, body: null, addEventListener() {}, removeEventListener() {} };
  const drawer = fakeEl('drawer');
  UI.openDrawer(drawer, null, doc);
  drawer.fire('click', { target: { closest: (s) => (s === '[data-close]' ? {} : null) } });
  assert.strictEqual(drawer.hidden, true);
  let closed = 0;
  const d2 = fakeEl('drawer2');
  const close = UI.openDrawer(d2, null, doc, () => { closed++; });
  close(); close();
  assert.strictEqual(closed, 1, 'onClose runs once');
});

test('ui.js has no raw innerHTML except the escaped toast, and CSS uses logical properties', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'ui.js'), 'utf8');
  const uses = js.match(/innerHTML\s*=[^;]+;/g) || [];
  assert.strictEqual(uses.length, 1);
  assert.match(uses[0], /esc\(message\)/);
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', 'kinan.css'), 'utf8');
  const kn = css.slice(css.indexOf('Shared components (shop update spec v1'));
  assert.doesNotMatch(kn, /(?:margin|padding)-(?:left|right)\s*:|[^-](?:left|right)\s*:\s*\d|text-align:\s*(?:left|right)/);
  for (const sel of ['.kn-btn {', '.kn-chip {', '.kn-card__wish {', '.kn-fab-item {', '.kn-btn--icon {']) {
    const rule = kn.slice(kn.indexOf(sel), kn.indexOf('}', kn.indexOf(sel)));
    assert.match(rule, /var\(--touch-min\)/, sel + ' must be a 44px touch target');
  }
});

test('service worker precaches ui.js under a new cache version', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'public', 'sw.js'), 'utf8');
  assert.match(sw, /'\/assets\/ui\.js'/);
  assert.doesNotMatch(sw, /kinan-v5'/);
  assert.match(sw, /'\/assets\/core\.js'/);
  assert.match(sw, /r\.ok && r\.type === 'basic'/);
  assert.doesNotMatch(sw, /startsWith\('\/api/, 'API responses are never cached');
});

test('an empty page shows one shared 3D object, local, sized and decorative', () => {
  const pub = path.join(__dirname, '..', 'public');
  const drawn = fs.readdirSync(path.join(pub, 'assets')).filter((f) => /^obj-.*\.webp$/.test(f)).map((f) => f.slice(4, -5));
  const own = drawn.filter((n) => n.includes('-')); const shared = drawn.filter((n) => !n.includes('-'));
  assert.equal(shared.length, 48);
  // The other platforms show the same objects in the colour of their own logo.
  for (const file of own) {
    const [name, app] = file.split('-');
    assert.equal(UI.renderArt(name, app).match(/src="([^"]+)"/)[1], `/assets/obj-${file}.webp`, `${file} is used`);
    const bytes = fs.readFileSync(path.join(pub, 'assets', `obj-${file}.webp`));
    assert.ok(bytes.length <= 15.4 * 1024 && bytes.toString('latin1', 12, 16) === 'VP8X', `${file}: ${bytes.length}`);
    const size = (b) => [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1]; const base = size(fs.readFileSync(path.join(pub, 'assets', `obj-${name}.webp`)));
    size(bytes).forEach((v, i) => assert.ok(Math.abs(v - base[i]) <= 1, `${file} keeps the room of the shared one`));
  }
  for (const app of ['seller', 'ship', 'warehouse', 'admin', 'reels']) for (const name of shared) {
    const src = UI.renderArt(name, app).match(/src="\/assets\/([^"]+)"/)[1]; assert.ok(fs.existsSync(path.join(pub, 'assets', src)), src);
  }
  for (const name of ['cart', ...shared]) {
    const html = UI.renderEmpty({ art: name, title: 'T' });
    const [, src, w, h] = html.match(/<img class="kn-art" src="([^"]+)" width="(\d+)" height="(\d+)" alt=""/);
    const file = fs.readFileSync(path.join(pub, src));
    if (src.includes('/obj-')) {
      assert.ok(file.length <= 15 * 1024, `${name}: ${file.length} bytes`);
      assert.equal(file.toString('latin1', 12, 16), 'VP8X', 'transparent');
      assert.deepEqual([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1], [Number(w), Number(h)], `${name}: the page keeps its room before it loads`);
    }
  }
  assert.doesNotMatch(UI.renderEmpty({ art: 'constructor', title: 'T' }), /<img/, 'an unknown name draws nothing');
  assert.doesNotMatch(UI.renderEmpty({ title: 'T' }), /kn-empty__ico/);
});

test('the page header escapes its text and links back', () => {
  const html = UI.renderPageHead({ title: '<b>x</b>', desc: '<i>', backHref: '#/account', backLabel: '<u>' });
  assert.match(html, /<h1>&lt;b&gt;x&lt;\/b&gt;<\/h1><p>&lt;i&gt;<\/p>/);
  assert.match(html, /class="kn-head__back" href="#\/account"/);
  assert.doesNotMatch(html, /<u>|kn-head__acts/);
});

test('the staff and seller sites turn their tables into cards on phones', () => {
  for (const f of ['admin', 'warehouse', 'seller']) {
    const html = fs.readFileSync(path.join(__dirname, '..', 'public', `${f}.html`), 'utf8');
    assert.ok(html.indexOf('/assets/ui.js') < html.indexOf('KinanUI.watchTables('), f);
  }
});
