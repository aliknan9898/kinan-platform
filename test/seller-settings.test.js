'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../public/seller.html'), 'utf8');
const settingsScript = html.split('// ---------- settings ----------')[1].split('// ---------- auth ----------')[0];

test('seller account puts language under display preferences and keeps shop saving available', async () => {
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', style: {} });
    return elements.get(id);
  };
  const writes = [];
  let notifications;
  let routed = false;
  const shop = { id: 's1', shop_name: 'Atlas', status: 'active' };
  const context = {
    shop,
    $: element,
    $$: () => [element('signout')],
    taobaoCard: () => '',
    esc: String,
    KinanLang: { picker: () => '<div data-test-language-picker></div>' },
    KinanTheme: { button: () => '<button data-test-theme></button>' },
    K: { pushPanel: (...args) => { notifications = args; } },
    wireConnect() {},
    wireInstall() {},
    signOut() {},
    toast() {},
    route() { routed = true; },
    async api(...args) { writes.push(args); return shop; }
  };
  vm.runInNewContext(settingsScript + '\nsettings();', context);
  const markup = element('#view').innerHTML;
  assert.match(markup, /<summary><b>Display preferences<\/b><\/summary>(?:(?!<\/details>)[\s\S])*data-test-language-picker/);
  assert.match(markup, /<summary><b>Shop settings<\/b><\/summary>\s*<div[^>]*>\s*<form[^>]*id="stf"/);
  assert.match(markup, /href="\/shop#\/s\/s1"/);
  assert.doesNotMatch(markup, /<summary><b>Supplier account/);
  assert.equal(notifications[0], element('#seller-notification-settings'));
  assert.equal(notifications[2].showTitle, false);
  assert.equal(element('signout').onclick, context.signOut);
  const value = (text) => ({ value: text });
  await element('#stf').onsubmit({ preventDefault() {}, target: {
    shop_name: value('  Atlas updated  '), description: value('Tools'), return_policy: value('Returns'), default_markup_pct: value('15')
  } });
  assert.equal(writes[0][0], '/api/seller/me');
  assert.equal(writes[0][1], 'PATCH');
  assert.equal(writes[0][2].shop_name, 'Atlas updated');
  assert.equal(writes[0][2].default_markup_pct, 15);
  assert.equal(routed, true);
});
