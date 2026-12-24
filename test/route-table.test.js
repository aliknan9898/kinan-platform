// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// The routes live in src/routes/*.js. The first match answers a request, so a file that is not loaded, a route defined
// twice, or a general path registered before a precise one would silently change what the API does.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-routes-'));
require('../src/routes');
const { routes } = require('../src/http/router');
const { serverSource } = require('./support/server-source');

const key = (r) => `${r.method} ${r.pattern}`;

test('every route written in src/routes is registered, once', () => {
  const keys = routes.map(key);
  assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], 'no route is defined twice');
  const written = [...serverSource().matchAll(/^\s*r\('([A-Z]+)', '([^']+)'/gm)].map((m) => `${m[1]} ${m[2].replaceAll('\\\\', '\\')}`);
  assert.ok(written.length > 500, `found ${written.length} routes`);
  assert.deepEqual(written.filter((k) => !keys.includes(k)), [], 'a route file is missing from src/routes/index.js');
});

test('a precise path is registered before a general one that also matches it', () => {
  const hidden = [];
  routes.forEach((r, i) => {
    if (r.pattern.includes(':')) return;
    const first = routes.findIndex((x) => x.method === r.method && x.re.test(r.pattern));
    if (first !== i) hidden.push(`${key(r)} is answered by ${key(routes[first])}`);
  });
  assert.deepEqual(hidden, []);
});

test('every route names known roles; only null is public', () => {
  const known = ['admin', 'seller', 'buyer', 'warehouse', 'procurement', 'finance', 'support', 'operator', 'ly_staff', ...require('../src/auth').ROLES];
  for (const r of routes) {
    if (r.roles === null) continue;
    assert.ok(Array.isArray(r.roles) && r.roles.length && r.roles.every((x) => known.includes(x)), key(r));
  }
});
