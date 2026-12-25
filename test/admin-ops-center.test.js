// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Admin operations centre: notification feed (dedupe, tabs, read), task queue (manual + system), daily Telegram report. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'opsc-'));
Object.assign(process.env, { CAMPAIGNS_JSON: '[]', PUBLIC_BASE_URL: 'https://kinan.example' });
for (const k of ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'TELEGRAM_REPORT_TIME', 'TELEGRAM_REPORT_TZ', 'TELEGRAM_REPORT_HOUR', 'CJ_API_KEY', 'STRIPE_SECRET_KEY']) delete process.env[k];

const db = require('../src/db');
const N = require('../src/services/admin/adminNotifications');
const T = require('../src/services/admin/adminTasks');
const tg = require('../src/services/system/telegram');
const push = require('../src/push');
const auth = require('../src/auth');
const { server } = require('../src/server');

let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const admin = db.users.insert({ email: 'boss@kinan.test', role: 'admin', name: 'Boss', status: 'active' });
const support = db.users.insert({ email: 'help@kinan.test', role: 'support', name: 'Help', status: 'active' });
const call = async (user, method, p, body) => {
  const r = await fetch(base + p, { method, headers: { Authorization: 'Bearer ' + auth.createSession(user).token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const clear = () => { for (const c of [db.admin_notifications, db.admin_tasks]) for (const d of c.all()) c.remove(d.id); };

test('notifications: structured, one line per cause while unread, raised when it gets worse', () => {
  clear();
  const a = N.notify({ type: 'catalog', priority: 'warning', title: 'CJ sync failed', message: 'timeout', key: 'sync:cj', action_url: '/admin#section/exceptions' }, 1000);
  assert.deepStrictEqual([a.type, a.priority, a.title, a.is_read, a.action_url], ['catalog', 'warning', 'CJ sync failed', false, '/admin#section/exceptions']);
  const b = N.notify({ type: 'catalog', priority: 'critical', title: 'CJ sync failed', message: 'timeout again', key: 'sync:cj' }, 2000);
  assert.strictEqual(b.id, a.id, 'same unread alert updated, not duplicated');
  assert.strictEqual(b.count, 2);
  assert.strictEqual(b.priority, 'critical');
  assert.strictEqual(db.admin_notifications.all().length, 1);
  N.markRead(a.id);
  const c = N.notify({ type: 'catalog', priority: 'warning', title: 'CJ sync failed', key: 'sync:cj' }, 3000);
  assert.notStrictEqual(c.id, a.id, 'after it was read, a new occurrence is a new line');
  assert.throws(() => N.notify({ type: 'nope', title: 'x' }), /type/);
  assert.throws(() => N.notify({ priority: 'loud', title: 'x' }), /priority/);
  assert.strictEqual(N.notify({ title: 'Link test', action_url: 'https://evil.example' }).action_url, null, 'only links inside Kinan');
});

test('notifications: tabs, counts, summary for the bell, mark read and mark all read', () => {
  clear();
  N.notify({ type: 'order', priority: 'info', title: 'New paid order A' }, 1);
  N.notify({ type: 'order', priority: 'critical', title: 'Order B stuck' }, 2);
  N.notify({ type: 'system', priority: 'critical', title: 'Server error' }, 3);
  N.notify({ type: 'catalog', priority: 'warning', title: 'Sync failed' }, 4);
  const all = N.list({ tab: 'all' });
  assert.strictEqual(all.total, 4);
  assert.deepStrictEqual(all.items.map((n) => n.priority), ['critical', 'critical', 'warning', 'info'], 'most urgent first');
  assert.strictEqual(N.list({ tab: 'critical' }).total, 2);
  assert.strictEqual(N.list({ tab: 'orders' }).total, 2);
  assert.strictEqual(N.list({ tab: 'system' }).total, 2, 'system tab = system + catalog + task');
  assert.deepStrictEqual(N.list({ tab: 'all' }).counts, { all: 4, unread: 4, critical: 2, orders: 2, system: 2 });
  const s = N.summary(2);
  assert.deepStrictEqual([s.unread, s.critical, s.latest.length], [4, 2, 2]);
  N.markRead(all.items[0].id);
  assert.strictEqual(N.list({ tab: 'unread' }).total, 3);
  assert.strictEqual(all.items[0].type, 'system', 'the newest critical one was read');
  assert.strictEqual(N.markAllRead({ tab: 'orders' }).marked, 2, 'only the orders tab');
  assert.strictEqual(N.markAllRead().marked, 1, 'the catalog warning was left');
  assert.strictEqual(N.summary().unread, 0);
  assert.throws(() => N.list({ tab: 'bogus' }), /Unknown tab/);
  assert.throws(() => N.markRead('ntf_missing'), /not found/);
});

const exc = (over) => ({ key: 'order:o1', area: 'order', result: 'stuck', severity: 'high', title: 'Order ABC needs attention', detail: 'no tracking', order_ref: 'ABC', order_id: 'o1', ...over });

test('notifications follow the exceptions queue: added once, closed when fixed, low severity stays out', () => {
  clear();
  const items = [exc(), exc({ key: 'sync:cj', area: 'catalog', result: 'failed', severity: 'low', title: '3 cj products failed', order_id: null })];
  assert.deepStrictEqual(N.syncFromExceptions(items, 10), { added: 1, resolved: 0 });
  assert.deepStrictEqual(N.syncFromExceptions(items, 20), { added: 0, resolved: 0 }, 'no repeat every 5 minutes');
  const n = db.admin_notifications.all()[0];
  assert.deepStrictEqual([n.type, n.priority], ['order', 'critical']);
  N.markRead(n.id);
  assert.deepStrictEqual(N.syncFromExceptions(items, 30), { added: 0, resolved: 0 }, 'read but still open: not added again');
  assert.deepStrictEqual(N.syncFromExceptions([], 40), { added: 0, resolved: 1 });
  assert.ok(db.admin_notifications.get(n.id).resolved_at);
});

test('tasks: manual tasks are validated, sorted and toggled; completed time kept', () => {
  clear();
  assert.throws(() => T.create({ title: ' ' }, admin), /title/);
  assert.throws(() => T.create({ title: 'x', status: 'done' }, admin), /status/);
  assert.throws(() => T.create({ title: 'x', priority: 'urgent' }, admin), /priority/);
  assert.throws(() => T.create({ title: 'x', due_at: 'soon' }, admin), /due date/);
  assert.throws(() => T.create({ title: 'x', ref: { kind: 'planet', id: '1' } }, admin), /Linked item/);
  const now = Date.UTC(2026, 11, 16, 12);
  const a = T.create({ title: 'Call the supplier', priority: 'low', ref: { kind: 'supplier', id: 'cj' } }, admin, now);
  const b = T.create({ title: 'Check order ABC', priority: 'high', due_at: '2026-12-15T09:00:00Z', ref: { kind: 'order', id: 'ABC' } }, admin, now);
  assert.deepStrictEqual([a.source, a.status, a.by, b.overdue], ['manual', 'pending', 'Boss', true]);
  assert.deepStrictEqual(T.list({}, now).items.map((t) => t.id), [b.id, a.id], 'overdue high first');
  const started = T.update(b.id, { status: 'in_progress' }, admin, now);
  assert.strictEqual(started.status, 'in_progress');
  const done = T.update(b.id, { status: 'completed' }, admin, now + 1000);
  assert.strictEqual(done.completed_at, now + 1000);
  assert.strictEqual(done.overdue, false);
  assert.strictEqual(T.list({ status: 'open' }, now).total, 1);
  assert.strictEqual(T.counts(now).completed, 1);
  assert.deepStrictEqual(T.remove(a.id), { deleted: true });
  assert.throws(() => T.update('tsk_missing', { status: 'blocked' }, admin), /not found/);
});

test('tasks opened by the system: one per cause, closed when fixed, a person closing it is respected', () => {
  clear();
  const items = [exc(), exc({ key: 'payouts', area: 'finance', result: 'action', severity: 'medium', title: '2 seller withdrawal(s) to pay', order_id: null, order_ref: null }),
    exc({ key: 'margin', area: 'catalog', result: 'review', severity: 'medium', title: 'prices below cost', order_id: null })];
  assert.deepStrictEqual(T.syncFromExceptions(items, 100), { opened: 2, closed: 0 }, 'the order and the payouts, not the price review');
  const order = db.admin_tasks.find((t) => t.key === 'exc:order:o1');
  assert.deepStrictEqual([order.source, order.priority, order.ref], ['system', 'high', { kind: 'order', id: 'ABC' }]);
  assert.throws(() => T.remove(order.id), /close themselves/);
  assert.deepStrictEqual(T.syncFromExceptions(items, 200), { opened: 0, closed: 0 });
  T.update(order.id, { status: 'completed' }, admin, 250);
  assert.deepStrictEqual(T.syncFromExceptions(items, 300), { opened: 0, closed: 0 }, 'closed by a person: not reopened while the cause stays');
  assert.deepStrictEqual(T.syncFromExceptions([items[0]], 400), { opened: 0, closed: 1 }, 'payouts paid: its task closes');
  const auto = db.admin_tasks.find((t) => t.key === 'exc:payouts');
  assert.match(auto.notes, /Closed automatically/);
  assert.deepStrictEqual(T.syncFromExceptions(items, 500), { opened: 1, closed: 0 }, 'it comes back: a new task');
});

test('routes: admin only; bell summary, read-all, tasks create / patch / delete', async () => {
  clear();
  N.notify({ type: 'system', priority: 'critical', title: 'Disk almost full' });
  assert.strictEqual((await call(support, 'GET', '/api/admin/notifications/summary')).status, 403);
  assert.strictEqual((await call(support, 'GET', '/api/admin/tasks')).status, 403);
  const s = await call(admin, 'GET', '/api/admin/notifications/summary');
  assert.deepStrictEqual([s.status, s.body.unread, s.body.latest[0].title], [200, 1, 'Disk almost full']);
  const id = s.body.latest[0].id;
  assert.strictEqual((await call(admin, 'POST', `/api/admin/notifications/${id}/read`)).body.is_read, true);
  N.notify({ type: 'order', priority: 'info', title: 'New paid order' });
  assert.strictEqual((await call(admin, 'POST', '/api/admin/notifications/read-all', {})).body.marked, 1);
  assert.strictEqual((await call(admin, 'GET', '/api/admin/notifications?tab=bad')).status, 400);
  const created = await call(admin, 'POST', '/api/admin/tasks', { title: 'Reply to supplier', priority: 'high', due_at: '2030-01-01' });
  assert.strictEqual(created.status, 200);
  assert.strictEqual((await call(admin, 'POST', '/api/admin/tasks', { title: '' })).status, 400);
  const patched = await call(admin, 'PATCH', `/api/admin/tasks/${created.body.id}`, { status: 'blocked' });
  assert.strictEqual(patched.body.status, 'blocked');
  const listed = await call(admin, 'GET', '/api/admin/tasks?status=open');
  assert.strictEqual(listed.body.counts.blocked, 1);
  assert.strictEqual((await call(admin, 'DELETE', `/api/admin/tasks/${created.body.id}`)).body.deleted, true);
});

test('daily report: sections, escaped HTML, no raw data, "No critical issues" when clean', () => {
  clear();
  const now = Date.UTC(2026, 11, 16, 8);
  db.orders.insert({ buyer_id: 'u1', status: 'paid', paid_at: now - 3600e3, total: 25.5, channel: 'ebay', lines: [] });
  db.orders.insert({ buyer_id: 'u2', status: 'refunded', paid_at: now - 5 * 86400e3, refunded_at: now - 7200e3, total: 10, lines: [] });
  db.listings.insert({ title: 'Lamp', status: 'pending_review', created_at: now - 1000, skus: [] });
  let r = tg.report(now);
  for (const s of ['<b>☀️ Kinan — 2026-12-16</b>', '<b>🛒 Orders &amp; sales</b>', '<b>🧺 Catalog &amp; sync</b>', '<b>✅ Tasks</b>', '<b>🚨 Critical alerts</b>', 'No critical issues'])
    assert.ok(r.includes(s), s);
  assert.match(r, /Paid orders: <b>1<\/b> \(1 from eBay\)/);
  assert.match(r, /Gross revenue: <b>25\.50 [A-Z]{3}<\/b>/);
  assert.match(r, /Cancelled: 0 · Refunded: 1/);
  assert.match(r, /Waiting for review: <b>1<\/b>/);
  assert.match(r, /Nothing overdue/);
  assert.doesNotMatch(r.replace(/<a href="[^"]+">/, ''), /[{}[\]"]|undefined|NaN|null/, 'no raw JSON or empty values');
  N.notify({ type: 'system', priority: 'critical', title: 'Payout <script> failed & stuck' });
  T.create({ title: 'Ship order <ABC>', priority: 'high', due_at: now - 86400e3 }, admin, now);
  r = tg.report(now);
  assert.match(r, /• Payout &lt;script&gt; failed &amp; stuck/);
  assert.match(r, /Ship order &lt;ABC&gt; \(overdue since 15 Dec\)/);
  assert.match(r, /⚠️ System: /);
  assert.doesNotMatch(r, /No critical issues/);
  // Only b, i and a tags, all closed
  const tags = [...r.matchAll(/<\/?([a-z]+)[^>]*>/g)].map((m) => m[1]);
  assert.deepStrictEqual([...new Set(tags)].sort(), ['a', 'b', 'i']);
  for (const t of ['a', 'b', 'i']) assert.strictEqual((r.match(new RegExp(`<${t}[ >]`, 'g')) || []).length, (r.match(new RegExp(`</${t}>`, 'g')) || []).length, t);
  assert.ok(r.length < 3500);
});

test('report time and zone come from the environment; a bad value falls back safely', () => {
  assert.deepStrictEqual(tg.sendAt(), { hour: 9, minute: 0 });
  process.env.TELEGRAM_REPORT_TIME = '07:45';
  assert.deepStrictEqual(tg.sendAt(), { hour: 7, minute: 45 });
  process.env.TELEGRAM_REPORT_TIME = '25:99'; process.env.TELEGRAM_REPORT_HOUR = '20';
  assert.deepStrictEqual(tg.sendAt(), { hour: 20, minute: 0 });
  process.env.TELEGRAM_REPORT_TZ = 'Asia/Dubai';
  assert.strictEqual(tg.malta(Date.UTC(2026, 11, 16, 20, 30)).hour, 0, 'Dubai is UTC+4');
  process.env.TELEGRAM_REPORT_TZ = 'Not/AZone';
  assert.strictEqual(tg.malta(Date.UTC(2026, 11, 16, 20, 30)).hour, 21, 'unknown zone: Malta');
  for (const k of ['TELEGRAM_REPORT_TIME', 'TELEGRAM_REPORT_HOUR', 'TELEGRAM_REPORT_TZ']) delete process.env[k];
});

test('a too-long HTML message is sent as plain text instead of a broken tag', () => {
  assert.strictEqual(push.tgPlain('<b>A &amp; B</b> &lt;x&gt;'), 'A & B <x>');
});
