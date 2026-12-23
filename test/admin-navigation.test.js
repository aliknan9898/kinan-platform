'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../public/admin.html'), 'utf8');
const navigation = html.slice(html.indexOf('const ALL_TABS ='), html.indexOf('function boot(user)'));

function fixture(user, hash) {
  return vm.runInNewContext(navigation + `
    me = user;
    TABS = ALL_TABS.filter(([, , roles]) => can(roles));
    tab = hashSection() || TABS[0][0];
    ({ quick: quickSections().join(','), nav: adminNav(), keys: TABS.map(([id]) => id).join(','), tab, hash: hashSection(),
       matchesArabic: navText('تَسْعِير', NAV_KEYWORDS.pricing).includes('تسعير') });
  `, { user, location: { hash }, esc: (text) => text.replaceAll('&', '&amp;') });
}

test('owner navigation includes each allowed section once and opens the deep-linked group', () => {
  const result = fixture({ role: 'admin', owner: true }, '#section/pricing');
  assert.equal(result.tab, 'pricing');
  assert.match(result.nav, /data-group="Sales &amp; Finance" open/);
  assert.deepEqual([...result.nav.matchAll(/data-t="([^"]+)"/g)].map((m) => m[1]).sort(), result.keys.split(',').sort());
  assert.equal(result.matchesArabic, true);
});

test('direct links, sidebar and defaults respect staff roles', () => {
  const result = fixture({ role: 'operator' }, '#section/pricing');
  assert.equal(result.hash, null);
  assert.equal(result.tab, 'team-orders');
  assert.doesNotMatch(result.nav, /data-t="(?:pricing|activity|payouts)"/);
  assert.match(result.nav, /data-t="mail"/);
  assert.equal(fixture({ role: 'ly_staff' }, '#orders').tab, 'libya');
  assert.equal(fixture({ role: 'admin' }, '#ebay').tab, 'ebay');
});

test('supplier panel links resolve to the supplier view only for admins', () => {
  const hash = '#section/smart-import-cj/usage';
  assert.equal(fixture({ role: 'admin' }, hash).tab, 'smart-import-cj');
  assert.equal(fixture({ role: 'operator' }, hash).hash, null);
});


test('maintenance and delivery tools follow the existing role boundaries and use labeled icons', () => {
  const owner = fixture({ role: 'admin', owner: true }, '#section/system-health');
  assert.equal(owner.tab, 'system-health');
  assert.match(owner.nav, /data-t="system-health"[^>]*><svg[^>]*aria-hidden="true"[^]*?<span>System health<\/span>/);
  assert.equal(fixture({ role: 'admin' }, '#section/system-health').hash, null);
  assert.equal(fixture({ role: 'admin' }, '#section/delivery-audit').tab, 'delivery-audit');
  assert.equal(fixture({ role: 'procurement' }, '#section/delivery-audit').hash, null);
});

test('the admin home page fits a phone: long section names wrap and the Apps menu opens inwards', () => {
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  assert.match(css, /button\.btn, a\.btn, summary\.btn \{[^}]*white-space:nowrap/, 'the rule that has to be beaten');
  assert.match(css, /\.admin-links \.admin-link \{ white-space:normal; \}/);
  assert.match(css, /@media \(max-width:760px\) \{[^\n]*\.appsmenu \{ inset-inline:0 auto; \}/);
});

test('the sidebar is grouped by operational domain; tasks and notifications are admin-only', () => {
  const nav = fixture({ role: 'admin', owner: true }, '#section/notifications');
  assert.equal(nav.tab, 'notifications');
  const groups = [...nav.nav.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(groups, ['Overview', 'Orders &amp; Fulfillment', 'Products &amp; Catalog', 'Sales &amp; Finance', 'Customers &amp; Sellers', 'Settings &amp; System']);
  assert.match(nav.nav, /data-t="tasks"/);
  assert.doesNotMatch(fixture({ role: 'support' }, '').nav, /data-t="(?:tasks|notifications)"/);
});

test('the header has no theme or language switch; both live in Settings', () => {
  const header = html.slice(html.indexOf('function boot(user)'), html.indexOf('<div class="admin-shell">'));
  assert.doesNotMatch(header, /KinanTheme\.button|data-theme-toggle|KinanSettings\.(button|picker)|data-lang/);
  const settings = html.slice(html.indexOf('  settings: (view) => {'), html.indexOf("  'kinan-ship': (view)"));
  assert.match(settings, /KinanSettings\.picker\(\)/);
  assert.match(settings, /data-app-theme="light"[^]*data-app-theme="dark"/);
  assert.match(settings, /tgcard/);
  assert.match(html, /id="tgrep">Send test Telegram report</);
});

test('overview shortcuts follow the role and stay within the visible navigation', () => {
  for (const role of ['admin', 'finance', 'procurement', 'support', 'ly_staff', 'operator']) {
    const { quick, keys } = fixture({ role }, '');
    const ids = quick.split(',').filter(Boolean);
    assert.ok(ids.length <= 4);
    assert.equal(new Set(ids).size, ids.length);
    for (const key of ids) assert.ok(keys.split(',').includes(key));
  }
  assert.equal(fixture({ role: 'admin', owner: true }, '').quick, 'shipping,platforms,mail,reports');
  assert.match(fixture({ role: 'finance' }, '').quick, /^payouts,reports/);
  assert.match(fixture({ role: 'support' }, '').quick, /users/);
});

test('exception links belong to fulfillment and retain their existing address', () => {
  const { nav, tab } = fixture({ role: 'admin' }, '#section/exceptions');
  assert.equal(tab, 'exceptions');
  assert.match(nav, /data-group="Orders &amp; Fulfillment" open/);
});
