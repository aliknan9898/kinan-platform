// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* "Report" in the apps: a review, product, reel or assistant answer becomes one task for the team, never a flood. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rep-'));
const db = require('../src/db');
const reports = require('../src/services/admin/contentReports');
const tasks = require('../src/services/admin/adminTasks');
const { reportLimit } = require('../src/http/request');

const l = db.listings.insert({ seller_id: 's1', status: 'active', title: 'Lamp', skus: [] });
const review = db.reviews.insert({ listing_id: l.id, name: 'Sara', rating: 1, text: 'Bad words', status: 'published' });
const hidden = db.reviews.insert({ listing_id: l.id, name: 'Omar', rating: 1, text: 'Old', status: 'hidden' });
const byKey = (key) => db.admin_tasks.all((t) => t.key === key);

test('a reported review opens one high-priority task due in 24 hours; repeats join it', () => {
  const now = Date.now();
  assert.deepStrictEqual(reports.add({ kind: 'review', id: review.id, reason: 'offensive', note: 'insults\nme' }, now), { ok: true });
  reports.add({ kind: 'review', id: review.id, reason: 'spam' }, now);
  const [t, ...rest] = byKey(`report:review:${review.id}`);
  assert.strictEqual(rest.length, 0);
  assert.deepStrictEqual([t.priority, t.status, t.due_at - now, t.reports, t.ref], ['high', 'pending', 24 * 3600e3, 2, { kind: 'product', id: l.id }]);
  assert.match(t.title, /^Reported review \(2 reports\): Bad words$/);
  assert.match(t.notes, /Bad words\n.* — Offensive or hateful: insults me\n.* — Spam$/);
  assert.strictEqual(db.reviews.get(review.id).status, 'published', 'a report hides nothing by itself');
});

test('the automatic clean-up of system tasks leaves reports open; staff can complete and delete them', () => {
  tasks.syncFromExceptions([]);
  const [t] = byKey(`report:review:${review.id}`);
  assert.strictEqual(t.status, 'pending');
  tasks.update(t.id, { status: 'completed' }, { id: 'a1' });
  reports.add({ kind: 'review', id: review.id, reason: 'other' });
  assert.strictEqual(byKey(`report:review:${review.id}`).length, 2, 'reported again after it was closed');
  assert.deepStrictEqual(tasks.remove(t.id), { deleted: true });
});

test('products and reels are reported by product id', () => {
  reports.add({ kind: 'product', id: l.id, reason: 'illegal' });
  reports.add({ kind: 'reel', id: l.id, reason: 'misleading' });
  assert.match(byKey(`report:product:${l.id}`)[0].title, /^Reported product: Lamp$/);
  assert.match(byKey(`report:reel:${l.id}`)[0].title, /^Reported reel: Lamp$/);
});

test('assistant answers keep their text; the number of open tasks is limited', () => {
  assert.throws(() => reports.add({ kind: 'assistant', reason: 'other' }), /Nothing to report/);
  for (let i = 0; i < 53; i++) reports.add({ kind: 'assistant', reason: 'misleading', text: `Answer ${i} ${'x'.repeat(900)}` }, 1e12 + i);
  const open = byKey('report:assistant');
  assert.strictEqual(open.length, 50);
  const last = open.sort((a, b) => b.created_at - a.created_at)[0];
  assert.strictEqual(last.reports, 4);
  assert.ok(open.every((t) => t.notes.length <= 2000 && t.title.length <= 160));
});

test('unknown kinds, reasons and things that are not public are refused', () => {
  assert.throws(() => reports.add({ kind: 'user', id: 'x', reason: 'spam' }), /Unknown kind/);
  assert.throws(() => reports.add(null), /Unknown kind/);
  assert.throws(() => reports.add({ kind: 'product', id: l.id, reason: 'toString' }), /Choose a reason/);
  assert.throws(() => reports.add({ kind: 'product', id: 'nope', reason: 'spam' }), { status: 404 });
  assert.throws(() => reports.add({ kind: 'review', id: hidden.id, reason: 'spam' }), { status: 404 });
});

test('ten reports per visitor every ten minutes', () => {
  const req = { headers: {}, socket: { remoteAddress: '203.0.113.9' } };
  for (let i = 0; i < 10; i++) reportLimit(req);
  assert.throws(() => reportLimit(req), { status: 429 });
  reportLimit({ headers: {}, socket: { remoteAddress: '203.0.113.10' } });
});
