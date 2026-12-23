// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
// The team page is not part of the public site: it lives in the admin area, for signed-in staff only.
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-guide-'));
process.env.PUBLIC_BASE_URL = 'https://kinan.example';
const { server } = require('../src/server');
const db = require('../src/db');
const auth = require('../src/auth');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const pub = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const get = (p, role) => {
  const headers = {};
  if (role) {
    const user = db.users.insert({ id: `usr_guide_${role}_${Math.random().toString(36).slice(2)}`, email: `${role}${Math.random()}@example.test`, name: role, role, status: 'active' });
    headers.Authorization = 'Bearer ' + auth.createSession(user).token;
  }
  return fetch(base + p, { redirect: 'manual', headers });
};

test('old public team page addresses open the admin sign-in', async () => {
  for (const p of ['/about/admin', '/about/admin/', '/about/en/admin', '/about/en/admin/']) {
    const r = await get(p);
    assert.deepStrictEqual([r.status, r.headers.get('location')], [301, '/admin'], p);
  }
});

test('the team guide opens for staff only', async () => {
  for (const p of ['/admin/guide', '/admin/guide/en']) {
    for (const role of [null, 'buyer', 'seller']) {
      const r = await get(p, role);
      assert.deepStrictEqual([r.status, r.headers.get('location')], [302, '/admin'], `${p} ${role}`);
    }
    for (const role of ['admin', 'operator', 'support']) {
      const r = await get(p, role);
      assert.strictEqual(r.status, 200, `${p} ${role}`);
      assert.match(await r.text(), new RegExp(`<html lang="${p.endsWith('/en') ? 'en' : 'ar'}"`));
    }
  }
});

test('public pages do not mention the team page, and the guide does not link to them', () => {
  for (const f of ['about', 'about-seller', 'about-ship', 'about-reels'].flatMap((n) => [`${n}.html`, `${n}-en.html`])) {
    assert.doesNotMatch(pub(f), /about\/(en\/)?admin|admin\/guide|download\/admin/, f);
  }
  for (const f of ['admin/guide.html', 'admin/guide-en.html']) {
    assert.doesNotMatch(pub(f), /\/about\//, f);
    for (const [, id] of pub(f).matchAll(/class="nav-app" href="#([^"]+)"/g)) assert.ok(pub(f).includes(`id="${id}"`), `${f} #${id}`);
  }
  assert.match(pub('admin.html'), /href="\/admin\/guide"[^>]*>Team guide</);
  assert.match(pub('assets/i18n-staff.js'), /'Team guide': 'دليل الفريق'/);
});
