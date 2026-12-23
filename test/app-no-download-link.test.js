// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// Inside the installed Shop app there is no link to download the Shop app, in the footer of the about page.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'public/assets/about-kinan.css'), 'utf8');

test('the about page hides the footer Shop download link inside the installed app', () => {
  const sel = '.footer-links a[href="https://kinan.shop/download"]{display:none}';
  assert.ok(css.includes(`@media(display-mode:standalone){${sel}}`), 'home-screen app');
  assert.ok(css.includes(`html.in-app ${sel}`), 'native app');
});
