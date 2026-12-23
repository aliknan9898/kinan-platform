// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The shop page is split into shop.html (shell), assets/shop.css and assets/core.js (+ lazy route files).
// Source-level tests read them together so they keep checking the same code.
'use strict';
const fs = require('fs');
const path = require('path');
const pub = path.join(__dirname, '..', 'public');
const read = (f) => fs.readFileSync(path.join(pub, f), 'utf8');
module.exports = function shopSource() {
  const routes = fs.readdirSync(path.join(pub, 'assets')).filter((f) => /^route-[\w-]+\.js$/.test(f)).sort();
  return [read('shop.html'), read('assets/shop.css'), read('assets/core.js'), ...routes.map((f) => read('assets/' + f))].join('\n');
};
