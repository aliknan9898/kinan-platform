// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Colour by meaning (owner's request, Dec 2026): red = needs attention or a problem, yellow = rewards, money and
// things waiting, green = done. The same rule ships in every app; these checks keep it from drifting.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const block = (src) => {
  const m = src.match(/\/\* ===== Colour by meaning[\s\S]*?\/\* ===== end colour by meaning ===== \*\//);
  assert.ok(m, 'colour-by-meaning block present');
  return m[0];
};

test('the website and staff apps share one identical colour-by-meaning block', () => {
  assert.equal(block(read('public/assets/kinan.css')), block(read('public/assets/app-settings.css')));
});

test('the tones use the brand colours; yellow is a fill with dark outlines, never yellow text', () => {
  const b = block(read('public/assets/kinan.css'));
  assert.match(b, /--tone-red: #c0261d;/);
  assert.match(b, /--tone-yellow: #ffbd00;/);
  assert.match(b, /svg\[data-tone="yellow"\] \{ color: var\(--tone-yellow-ink\); \}/);
  assert.doesNotMatch(b, /(?<![-\w])color: var\(--tone-yellow\)/);
});

test('admin icons take their tone from their meaning', () => {
  const html = read('public/admin.html');
  const map = html.match(/const ICON_TONE = (\{[^}]+\});/);
  assert.ok(map);
  const tones = Function(`return ${map[1]}`)();
  assert.equal(tones.alert[0], 'red');
  assert.equal(tones.return[0], 'red');
  for (const k of ['bell', 'wallet', 'tag']) assert.equal(tones[k][0], 'yellow', k);
  assert.match(html, /\.tday\.bad \{[^}]*var\(--tone-red\)/);
  assert.match(html, /\.tday\.warn \{[^}]*var\(--tone-yellow\)/);
});

test('warehouse counters turn red, yellow or green only when they have items', () => {
  const html = read('public/warehouse.html');
  assert.match(html, /Number\(b\.textContent\) > 0 \? \{ qc_failed: 'red', unmatched: 'yellow', ready_orders: 'green' \}\[count\] : ''/);
});

test('waiting status labels are yellow on the web and in the apps', () => {
  assert.match(read('public/assets/kinan.css'), /\.pill\.warn::before \{ background: var\(--tone-yellow\);/);
  const dart = read('packages/kinan_core/lib/core/ui/kinan_ui.dart');
  assert.match(dart, /PillTone\.warn => \(k\.marigoldText, k\.marigoldSoft\)/);
  assert.match(dart, /class KToneIcon extends StatelessWidget/);
});
