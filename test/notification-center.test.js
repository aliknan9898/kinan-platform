// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Notification centre: each app's bell, a notification per operation, and messages written in Admin (now, scheduled, withdrawn). */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'notc-'));
Object.assign(process.env, { PUBLIC_BASE_URL: 'https://kinan.example' });
for (const k of ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'STRIPE_SECRET_KEY', 'FCM_SERVICE_ACCOUNT_JSON']) delete process.env[k];
const sent = []; const realFetch = global.fetch;
global.fetch = async (url, opts) => { if (new URL(url).hostname === 'fcm.googleapis.com') { sent.push(String(url).split('/').pop()); return { ok: true, status: 201 }; } return realFetch(url, opts); };

const db = require('../src/db');
const auth = require('../src/auth');
const push = require('../src/push');
const N = require('../src/services/notificationCenter');
const notices = require('../src/services/activityNotices');
const activity = require('../src/activity');
const { server } = require('../src/server');
let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const before = Date.now() - 86400e3;
const user = (email, role, extra = {}) => db.users.insert({ email, role, name: email.split('@')[0], status: 'active', created_at: before, ...extra });
const admin = user('boss@k.test', 'admin'); const sara = user('sara@k.test', 'buyer', { lang: 'ar' }); const tom = user('tom@k.test', 'buyer', { lang: 'en' });
const packer = user('wh@k.test', 'warehouse'); const shopkeeper = user('shop@k.test', 'seller');
const seller = db.sellers.insert({ user_id: shopkeeper.id, shop_name: 'S', status: 'active' }); db.users.update(shopkeeper.id, { seller_id: seller.id });
const call = async (who, method, p, body) => {
  const r = await realFetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(who ? { Authorization: 'Bearer ' + auth.createSession(db.users.get(who.id)).token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const browser = (u, name, app) => { const k = crypto.createECDH('prime256v1'); k.generateKeys(); return push.subscribe(db.users.get(u.id), { endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, keys: { p256dh: k.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') }, app }); };
const settle = () => new Promise((r) => setTimeout(r, 60));

test('a personal message is kept in the bell of the app it belongs to, for its owner only', async () => {
  push.toUser(sara.id, { title: 'Order confirmed', body: 'A1', url: '/#/orders/ord_1', ar: { title: 'تم تأكيد طلبك' } });
  push.toUser(shopkeeper.id, { title: 'New order', url: '/seller#/orders' });
  const shop = (await call(sara, 'GET', '/api/notifications?app=shop')).body;
  assert.deepStrictEqual([shop.unread, shop.items[0].title, shop.items[0].title_ar, shop.items[0].url], [1, 'Order confirmed', 'تم تأكيد طلبك', '/#/orders/ord_1']);
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=reels')).body.unread, 1, 'Reels shows the purchases of the same account');
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=ship')).body.unread, 0);
  assert.strictEqual((await call(shopkeeper, 'GET', '/api/notifications?app=seller')).body.unread, 1);
  assert.strictEqual((await call(tom, 'POST', '/api/notifications/read', { app: 'shop', id: shop.items[0].id })).body.unread, 0);
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=shop')).body.unread, 1, 'nobody can mark another person’s notification');
  assert.strictEqual((await call(sara, 'POST', '/api/notifications/read', { app: 'shop' })).body.unread, 0);
  assert.strictEqual((await call(null, 'GET', '/api/notifications')).status, 401);
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=constructor')).status, 400);
});

test('Admin writes to chosen apps: only their people see it, and only their devices get the push, once each', async () => {
  browser(sara, 'sara', 'shop'); browser(tom, 'tom', 'shop'); browser(tom, 'tom2', 'reels'); browser(packer, 'wh', 'warehouse'); sent.length = 0;
  assert.strictEqual((await call(sara, 'POST', '/api/admin/broadcasts', { apps: ['shop'], title: 'x', body: 'y' })).status, 403);
  const req = { request_id: 'bc-test-0001', apps: ['shop', 'reels'], title_ar: 'عرض اليوم', body_ar: 'خصومات جديدة', url: '/shop#/deals' };
  const out = await call(admin, 'POST', '/api/admin/broadcasts', req);
  assert.strictEqual(out.status, 200); await settle();
  assert.deepStrictEqual(sent.sort(), ['sara', 'tom', 'tom2']);
  await call(admin, 'POST', '/api/admin/broadcasts', req); await settle();
  assert.strictEqual(sent.length, 3, 'a double click does not send twice');
  const mine = (await call(tom, 'GET', '/api/notifications?app=shop')).body;
  assert.deepStrictEqual([mine.unread, mine.items[0].title, mine.items[0].announcement, mine.items[0].url], [1, 'عرض اليوم', true, '/shop#/deals'], 'one language is enough');
  assert.strictEqual((await call(packer, 'GET', '/api/notifications?app=warehouse')).body.items.length, 0);
  assert.strictEqual((await call(shopkeeper, 'GET', '/api/notifications?app=shop')).body.items.length, 0);
  assert.strictEqual((await call(user('late@k.test', 'buyer', { created_at: Date.now() + 5000 }), 'GET', '/api/notifications?app=shop')).body.items.length, 0, 'old news is not shown to new accounts');
  assert.strictEqual((await call(tom, 'POST', '/api/notifications/read', { app: 'shop', id: mine.items[0].id })).body.unread, 0);
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=shop')).body.unread, 1);
  const list = (await call(admin, 'GET', '/api/admin/broadcasts')).body;
  assert.deepStrictEqual([list.items[0].status, list.items[0].pushed, list.items[0].push_targets], ['sent', 3, 3]);
  await call(admin, 'DELETE', `/api/admin/broadcasts/${list.items[0].id}`);
  assert.strictEqual((await call(sara, 'GET', '/api/notifications?app=shop')).body.unread, 0, 'withdrawn');
});

test('one person or one language; a scheduled one waits, can be cancelled, and is never repeated after a restart', async () => {
  sent.length = 0;
  N.create({ apps: ['shop'], title: 'Hi', body: 'You', email: 'SARA@k.test' }, admin); await settle();
  N.create({ apps: ['shop'], title: 'EN', body: 'only', lang: 'en' }, admin); await settle();
  assert.deepStrictEqual(sent, ['sara', 'tom']);
  const at = '2030-01-02T10:00'; const now = Date.parse('2030-01-01T09:00:00Z');
  const a = N.create({ apps: ['warehouse'], title: 'Later', body: 'b', send_at: at }, admin, now); const c = N.create({ apps: ['warehouse'], title: 'Never', body: 'b', send_at: at }, admin, now);
  N.remove(c.id); sent.length = 0;
  assert.strictEqual(await N.tick(now), 0);
  assert.strictEqual(await N.tick(Date.parse('2030-01-02T09:00:00Z')), 1, '10:00 in Malta');
  assert.deepStrictEqual(sent, ['wh']);
  db.broadcasts.update(a.id, { status: 'sending', sent_at: now });
  assert.strictEqual(await N.tick(now + 3600e3), 0);
  assert.strictEqual(db.broadcasts.get(a.id).status, 'interrupted'); assert.strictEqual(sent.length, 1);
});

test('what cannot be sent: outside links, no text, no app, past times, unknown people', () => {
  const ok = { apps: ['shop'], title: 't', body: 'b' };
  for (const bad of [{ apps: [] }, { apps: ['toString'] }, { title: ' ' }, { body: '' }, { url: 'https://evil.example' }, { url: '//evil.example' }, { url: 'javascript:alert(1)' }, { send_at: '2001-01-01T00:00' }, { email: 'no@k.test' }, { email: 'wh@k.test' }]) {
    assert.throws(() => N.create({ ...ok, ...bad }, admin), (e) => e.status >= 400 && e.status < 500, JSON.stringify(bad));
  }
});

test('every completed operation reaches Admin; routine ones share a line, failures raise nothing', () => {
  for (const n of db.admin_notifications.all()) db.admin_notifications.remove(n.id);
  const act = (key, u, status = 200, params = {}) => { const [method, pattern] = key.split(' '); return activity.record({ req: { headers: {} }, method, pattern, path: pattern, user: db.users.get(u.id), status, params }); };
  act('PUT /api/buyer/cart', sara); act('PUT /api/buyer/cart', tom);
  const cart = db.admin_notifications.all(); assert.deepStrictEqual([cart.length, cart[0].count], [1, 2]);
  act('POST /api/buyer/orders/:id/returns', sara, 200, { id: 'ord_aaaabbbb' }); act('POST /api/buyer/orders/:id/returns', tom, 200, { id: 'ord_ccccdddd' });
  act('POST /api/buyer/orders/:id/returns', tom, 409, { id: 'ord_ccccdddd' });
  assert.strictEqual(db.admin_notifications.all((n) => n.title === 'Asked for a return').length, 2);
  assert.ok(!db.admin_notifications.all().some((n) => n.message.includes('@')), 'no e-mail addresses in the feed');
  assert.strictEqual(N.inbox(db.users.get(sara.id), 'shop').items[0].title, 'We received your return request');
  const labels = new Set(Object.values(activity.ACTIONS).map((x) => x[1]));
  for (const k of [...Object.keys(notices.IMPORTANT), ...Object.keys(notices.CONFIRM), ...notices.ADMIN_SKIP]) assert.ok(labels.has(k), `unknown operation: ${k}`);
});

test('a new admin alert goes to phones where Admin notifications are on, and a repeat does not buzz', async () => {
  const feed = require('../src/services/adminNotifications');
  browser(admin, 'boss', 'admin'); sent.length = 0;
  feed.notify({ title: 'Sync failed', key: 'k1' }); feed.notify({ title: 'Sync failed', key: 'k1' }); await settle();
  assert.deepStrictEqual(sent, ['boss']);
});

test('one browser used for two apps keeps both; deleting an account removes its notifications', () => {
  browser(tom, 'same', 'shop'); browser(tom, 'same', 'ship');
  assert.deepStrictEqual(db.push_subs.find((s) => s.endpoint.endsWith('/same')).apps, ['ship', 'shop']);
  browser(sara, 'same', 'shop');
  assert.deepStrictEqual(db.push_subs.all((s) => s.endpoint.endsWith('/same')).map((s) => [s.user_id, s.apps]), [[sara.id, ['shop']]], 'another person on the same browser starts clean');
  N.forgetUser(sara.id);
  assert.strictEqual(db.user_notifications.all((n) => n.user_id === sara.id).length, 0);
});
