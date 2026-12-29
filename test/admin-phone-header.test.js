// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Admin phone header: with the "Checkout paused" chip shown it used to be wider than the screen and push the whole page sideways.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'admin.html'), 'utf8');

test('on phones the pause chip shrinks to its icon and the role label is hidden', () => {
  const at = html.indexOf('@media (max-width:520px) {');
  assert.ok(at > 0, 'phone header rules');
  const css = html.slice(at, html.indexOf('@media (max-width:359px)', at));
  assert.match(css, /#app > header \.brand small \{ display:none; \}/);
  assert.match(css, /\.ctlchip \.ctl-label \{ position:absolute; width:1px; height:1px; overflow:hidden;/);
  assert.match(css, /\.ctlchip \{[^}]*min-width:44px; min-height:44px;/);
});

test('the chip label stays in the page for screen readers', () => {
  assert.match(html, /<span class="ctl-label">\$\{esc\(off\[0\]\)\}<\/span>/);
});
