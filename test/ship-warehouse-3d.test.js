// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Kinan Ship, the warehouse and Reels in the 3D design: objects, booking steps, saved bookings and large controls.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const UI = require('../public/assets/ui.js');
const ship = read('assets/ship.js'); const wh = read('warehouse.html');
const cut = (src, from, to) => { const i = src.indexOf(from); assert.ok(i >= 0, from); return src.slice(i, src.indexOf(to, i)); };

test('every object these pages name exists', () => {
  const status = Object.values(vm.runInNewContext(`(${ship.match(/const STATUS_ART = (\{[^}]+\})/)[1]})`));
  const names = [...(ship + wh).matchAll(/(?:art: (?:offline \? 'offline' : )?|renderArt\()'(\w+)'/g)].map((m) => m[1]).concat(status);
  assert.ok(names.length >= 12, String(names.length));
  for (const name of names) assert.match(UI.renderArt(name), /^<img /, name);
  for (const name of ['offline', 'search']) assert.ok(fs.existsSync(path.join(__dirname, `../public/assets/obj-${name}.webp`)));
});

/** Draws one booking with the page's own code. */
function booking(status, extra = {}) {
  const body = { innerHTML: '' };
  const src = `let stored = null; ${cut(ship, '/** Shipping terms, written by the server', '  function draw() {')}${cut(ship, 'const STEPS =', '/** Everything about the booking')}${cut(ship, '/** The object beside the title', "    const dp = $('#demoPay');")}}; drawStatus`;
  const draw = vm.runInNewContext(src, { $: () => body, KinanUI: UI, KinanLang: { lang: 'en' }, esc: UI.esc, days: () => '2 working days', money: (n) => `€${n / 100}`, details: () => '', rememberTrip() {}, encodeURIComponent, Date });
  draw({ ref: 'KS1', status, status_label: status, carrier: 'A', service: 'B', from: { city: 'London' }, to: { city: 'Valletta' }, currency: 'EUR', shipping_minor: 100, duties_taxes_minor: 50, price_minor: 150, terms: require('../src/ship/terms').publicView({ status: 'confirmed', incoterm: 'DDP', duties_payer: 'kinan', included: ['shipping'], excluded: [] }), ...extra }, 'KS1', 'tok');
  return body.innerHTML;
}

test('a booking ticks the finished steps and marks the one under way', () => {
  for (const [status, done, current] of [['pending_payment', 0, 1], ['paid', 1, 1], ['booked', 2, 1], ['delivered', 3, 0]]) {
    const html = booking(status);
    assert.deepStrictEqual([(html.match(/class="done"/g) || []).length, (html.match(/aria-current="step"/g) || []).length], [done, current], status);
    assert.match(html, /class="kn-art"/, status);
  }
  assert.doesNotMatch(booking('cancelled'), /class="steps"/);
});

test('what the customer must do comes before the details, and text from the booking is escaped', () => {
  const pay = booking('pending_payment', { pay_url: 'https://pay.test/x' });
  assert.ok(pay.indexOf('https://pay.test/x') < pay.indexOf('class="booksum"'));
  const label = booking('booked', { label_available: true });
  assert.ok(label.indexOf('/label?t=tok') > 0 && label.indexOf('/label?t=tok') < label.indexOf('class="booksum"'));
  assert.doesNotMatch(booking('paid', { from: { city: '<img src=x>' }, carrier: '<b>x' }), /<img src=x|<b>x/);
});

test('"My bookings" keeps no names, addresses or contents on the device', () => {
  const store = {};
  const localStorage = { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  const remember = vm.runInNewContext(`${cut(ship, "const TRIPS =", 'function drawMine')}; rememberTrip`, { localStorage });
  remember({ ref: 'KS1', from: { city: 'London' }, to: { city: 'Valletta' }, carrier: 'DHL', sender: { name: 'Sam' }, goods: { description: 'Ring' } });
  assert.deepStrictEqual(JSON.parse(store.kinan_ship_trips), { KS1: { from: 'London', to: 'Valletta', carrier: 'DHL' } });
});

test('the texts written by ship.js have Arabic', () => {
  const dict = read('assets/i18n-ship.js');
  for (const s of ['Prices appear here', 'No offers for this shipment', 'Carrier booking', 'Delivery', 'Your booking', 'Open', 'Try again', 'My bookings']) assert.ok(dict.includes(`'${s}': '`), s);
});

test('warehouse: pass or fail is one tap, and "passed" stays the starting choice', () => {
  const box = cut(wh, '<fieldset class="qcpick">', '</fieldset>');
  assert.deepStrictEqual([...box.matchAll(/type="radio" name="qc" value="(\w+)"( checked)?/g)].map((m) => [m[1], !!m[2]]), [['pass', true], ['fail', false]]);
  assert.match(wh, /\.scan \.qcpick label \{[^}]*min-height:64px/);
  assert.match(read('assets/i18n-staff.js'), /'Link to order': 'ربط بالطلب'/);
});

test('warehouse: every queue has its own empty message, and a failed first load can be tried again', () => {
  const empty = vm.runInNewContext(`(${cut(wh, 'const EMPTY = ', '};').slice(14)}})`);
  const queues = vm.runInNewContext(`(${cut(wh, 'const queueNames = ', '};').slice(19)}})`);
  assert.deepStrictEqual(Object.keys(empty).sort(), Object.keys(queues).sort());
  assert.match(wh, /if \(!data\) \{ \$\('#list'\)\.innerHTML = KinanUI\.renderEmpty\(\{ art: 'offline'/);
});

test('the warehouse sign-in page follows the dark theme behind the card too', () => {
  assert.match(read('assets/experience.css'), /html\[data-kn-app="warehouse"\] body:has\(form\.login\) \{[^}]*var\(--bg, /);
});
