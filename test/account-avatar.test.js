// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
// The account button on the main site, and the Google / Facebook picture on the customer's account.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-'));
const db = require('../src/db');
const auth = require('../src/auth');
const google = require('../src/googleAuth');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const PIC = 'https://lh3.googleusercontent.com/a/one=s96-c';

test('Google sign-in saves the picture, follows changes, and adds it to an older account', () => {
  const who = { sub: 'g-pic', email: 'pic@example.test', name: 'Pic' };
  const u = google._upsertUser({ ...who, picture: PIC }, 'shop');
  assert.strictEqual(auth.publicUser(u).avatar, PIC.replace('s96', 's192'));
  assert.strictEqual(google._upsertUser(who, 'shop').avatar, u.avatar, 'no picture in the token: the saved one stays');
  assert.match(google._upsertUser({ ...who, picture: PIC.replace('one', 'two') }, 'shop').avatar, /\/two=/);

  auth.register({ email: 'old@example.test', password: 'long-enough-1', name: 'Old', role: 'buyer' });
  const old = google._upsertUser({ sub: 'g-old', email: 'old@example.test', picture: PIC }, 'shop');
  assert.strictEqual(old.name, 'Old');
  assert.ok(db.users.get(old.id).avatar);
});

test('only https pictures on Google and Facebook image hosts are used', () => {
  for (const bad of [null, '', 'x', 'javascript:alert(1)', 'http://lh3.googleusercontent.com/a', 'https://evil.test/a.png', 'https://googleusercontent.com.evil.test/a', 'https://evilgoogleusercontent.com/a', 'https://a@lh3.googleusercontent.com/a']) assert.strictEqual(auth.avatarUrl(bad), null, String(bad));
  assert.ok(auth.avatarUrl('https://platform-lookaside.fbsbx.com/platform/profilepic/?asid=1'));
  assert.ok(!('avatar' in auth.publicUser({ id: 'u', avatar: 'https://evil.test/a.png' })));
});

test('the main site has a round account button with sign in and create account', () => {
  for (const [f, signIn] of [['about.html', 'تسجيل الدخول'], ['about-en.html', 'Sign in']]) {
    const header = read(f).match(/<header[\s\S]*?<\/header>/)[0];
    assert.match(header, /<details class="account-menu" id="account-menu"><summary aria-label="/, f);
    assert.ok(header.includes(`href="/shop#/signin">${signIn}</a>`), f);
    assert.ok(header.includes('href="/shop#/signup"'), f);
    assert.match(header, /<div data-member hidden>/, 'customers only after /api/me answers');
    assert.ok(read(f).includes('/assets/about-kinan-account.js'), f);
  }
  assert.doesNotMatch(read('assets/about-kinan-account.js'), /innerHTML = (?!icon;)/, 'names are written as text');
  assert.match(read('assets/core.js'), /#\\\/signup[^\n]*signin\(next, 'up'\)/);
});

test('the Seller, Ship and Reels pages have the same button, with their own sign-in', () => {
  for (const suffix of ['', '-en']) {
    const header = (app) => read(`about-${app}${suffix}.html`).match(/<header[\s\S]*?<\/header>/)[0];
    for (const app of ['seller', 'ship', 'reels']) {
      assert.match(header(app), /<details class="account-menu" id="account-menu"/, app + suffix);
      assert.ok(read(`about-${app}${suffix}.html`).includes('/assets/about-kinan-account.js'), app);
    }
    assert.match(header('seller'), /data-app="seller"[\s\S]*href="\/seller"[\s\S]*href="\/seller#\/signup"/);
    assert.match(header('ship'), /href="\/shop#\/signin"/);
    assert.match(header('reels'), /href="\/shop#\/signin\/%2Freels"/, 'back to Reels after signing in');
  }
  assert.match(read('assets/about-kinan-account.js'), /'X-Kinan-App': 'seller'/, "the Seller Center's own session");
  assert.match(read('seller.html'), /authScreen\(signup \? 'up' : 'in'/);
});

test('the picture shows in every web app', () => {
  for (const f of ['seller.html', 'assets/core.js', 'assets/route-account.js']) assert.match(read(f), /K\.avatar\(/, f);
  assert.match(read('admin.html'), /photo \|\| user\.avatar/, 'their own photo first');
  assert.match(read('warehouse.html'), /user\.avatar/);
  assert.match(read('assets/reels.js'), /me\.avatar/);
});

test('Kinan Ship has no settings button in the header: Settings is in the account menu, for guests and members', () => {
  for (const f of ['ship.html', 'ship-soon.html']) {
    assert.match(read(f), /ship-account\.js"><\/script>\s*<script src="\/assets\/about-kinan-account\.js"/, f);
    assert.doesNotMatch(read(f), /KinanSettings\.button/, f);
  }
  assert.doesNotMatch(read('assets/ship.js'), /KinanSettings\.button/);
  assert.equal(read('assets/ship-account.js').match(/\$\{settings\}/g).length, 2);
});
