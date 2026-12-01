// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-social-'));
const social = require('../src/services/social');

test('social health checks validate provider identities and never return credentials', async (t) => {
  Object.assign(process.env, {
    FACEBOOK_PAGE_ID: '123', FACEBOOK_PAGE_ACCESS_TOKEN: 'mock-facebook-token',
    WHATSAPP_BUSINESS_PHONE_NUMBER_ID: '456', WHATSAPP_BUSINESS_ACCESS_TOKEN: 'mock-whatsapp-token',
    INSTAGRAM_ACCESS_TOKEN: 'mock-instagram-token', INSTAGRAM_ACCOUNT_ID: '',
    TIKTOK_PROFILE_ACCESS_TOKEN: 'mock-tiktok-token',
    META_CATALOG_FEED_ENABLED: '0',
  });
  delete process.env.TELEGRAM_BOT_TOKEN;
  t.mock.method(global, 'fetch', async (input, options) => {
    const url = new URL(input);
    assert.ok(options.headers.Authorization.startsWith('Bearer mock-'));
    assert.equal(options.redirect, 'error');
    assert.doesNotMatch(url.href, /mock-/);
    if (url.hostname === 'graph.instagram.com') return Response.json({ username: 'kinanshop4u' });
    if (url.hostname === 'open.tiktokapis.com') {
      assert.equal(url.pathname, '/v2/user/info/');
      return Response.json({ error: { code: 'ok' }, data: { user: { username: 'different.account' } } });
    }
    assert.equal(url.hostname, 'graph.facebook.com');
    if (url.pathname.endsWith('/123')) return Response.json({ id: '123', name: 'KINAN' });
    assert.ok(url.pathname.endsWith('/456'));
    return Response.json({ error: { message: 'mock-whatsapp-token' } }, { status: 403 });
  });

  assert.deepEqual(await social.connections(), {
    facebook: { status: 'connected', account: 'KINAN' },
    instagram: { status: 'connected', account: '@kinanshop4u' },
    tiktok: { status: 'wrong_account', account: '@different.account' },
    whatsapp: { status: 'provider_error' },
    telegram: { status: 'not_configured' },
    catalogEnabled: false,
  });
  process.env.FACEBOOK_PAGE_ID = '../../me';
  assert.deepEqual((await social.connections()).facebook, { status: 'invalid_account_id' });
  assert.equal(fetch.mock.callCount(), 7);
});
