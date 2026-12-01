'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../public/assets/common.js'), 'utf8');
const providers = { ga: 'G-TEST', clarity: 'test', meta: '12345', tiktok: '67890' };

function browser(query, initialCookies = {}, legacy = null) {
  let panel;
  let loads = 0;
  let url = new URL('https://kinan.shop/shop' + query);
  const cookies = new Map(Object.entries(initialCookies));
  const scripts = [];
  const handlers = {};
  const buttons = ['111', '000', 'custom'].map((choice) => ({ dataset: { choice } }));
  const inputs = Array.from({ length: 3 }, () => ({ checked: false }));
  const window = { addEventListener(name, fn) { handlers[name] = fn; } };
  const doc = {
    addEventListener(name, fn) { handlers[name] = fn; },
    get cookie() { return Array.from(cookies, ([key, value]) => `${key}=${value}`).join('; '); },
    set cookie(line) {
      const [pair, attributes] = line.split('; ', 2);
      const [key, value] = pair.split('=');
      if (attributes === 'Max-Age=0') cookies.delete(key);
      else cookies.set(key, value);
    },
    querySelector() { return { content: '© 2026 KINAN COMMERCE LTD.' }; },
    getElementById() { return panel; },
    createElement(tag) {
      if (tag === 'script') return {};
      return { setAttribute() {}, querySelectorAll: (selector) => selector === '[data-choice]' ? buttons : inputs, remove() { panel = null; } };
    },
    head: { append(script) { scripts.push(script.src); } },
    body: { append(element) { panel = element; } }
  };
  const location = {
    get href() { return url.href; }, get search() { return url.search; },
    get pathname() { return url.pathname; }, get hash() { return url.hash; },
    protocol: 'https:', hostname: 'kinan.shop', reload() { loads++; }
  };
  const K = vm.runInNewContext(source + '\nK', {
    document: doc, window, location, URL, URLSearchParams,
    localStorage: { getItem: () => legacy, setItem() {} },
    history: { replaceState(_state, _title, href) { url = new URL(href, url); } }
  });
  return { K, cookies, scripts, handlers, inputs, get panel() { return panel; },
    choose: (choice) => buttons.find((button) => button.dataset.choice === choice).onclick(),
    get reloads() { return loads; } };
}

test('legacy consent does not activate trackers or referral and Reject clears legacy cookies', () => {
  const b = browser('?ref=ABC12', { kinan_ref: 'OLD12', _fbp: 'legacy' }, 'yes');
  b.K.analyticsConsent(providers);
  assert.match(b.panel.innerHTML, /Reject optional cookies/);
  assert.equal(b.scripts.length, 0);
  assert.equal(b.cookies.has('kinan_ref'), false);
  assert.equal(b.cookies.has('_fbp'), false);
  b.choose('000');
  assert.equal(b.cookies.get('kinan_consent_v2'), '000');
  assert.equal(b.panel, null);
  assert.equal(b.scripts.length, 0);
});

test('purpose-specific consent gates vendors and referral separately', () => {
  const b = browser('?ref=ABC12');
  b.K.analyticsConsent(providers);
  b.inputs[0].checked = true;
  b.inputs[2].checked = true;
  b.choose('custom');
  assert.equal(b.cookies.get('kinan_consent_v2'), '101');
  assert.equal(b.cookies.get('kinan_ref'), 'ABC12');
  assert.equal(b.scripts.length, 2);
  assert.ok(b.scripts.every((src) => /googletagmanager|clarity/.test(src)));
  assert.match(b.K.footer(), /Cookie settings/);
});

test('users can reopen settings and withdraw previously granted consent', () => {
  const b = browser('?cookies=1', { kinan_consent_v2: '111', kinan_ref: 'ABC12', _ga: 'ga' });
  b.K.analyticsConsent(providers);
  assert.equal(b.scripts.length, 4);
  assert.match(b.panel.innerHTML, /Choose by purpose/);
  b.choose('000');
  assert.equal(b.cookies.get('kinan_consent_v2'), '000');
  assert.equal(b.cookies.has('kinan_ref'), false);
  assert.equal(b.cookies.has('_ga'), false);
  assert.equal(b.reloads, 1);
});

test('an active tab reloads when another tab withdraws consent', () => {
  const b = browser('', { kinan_consent_v2: '100' });
  b.K.analyticsConsent(providers);
  assert.equal(b.scripts.length, 2);
  b.cookies.set('kinan_consent_v2', '000');
  b.handlers.storage({ key: 'kinan_consent_changed' });
  assert.equal(b.reloads, 1);
});
