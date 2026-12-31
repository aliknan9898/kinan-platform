// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Scheduled jobs can be switched on again one group at a time (JOB_GROUPS, src/jobOwner.js and src/jobs.js). */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'job-groups-'));
delete process.env.STRIPE_SECRET_KEY;
const { plan, mode } = require('../src/jobOwner');
const webhooks = require('../src/webhooks');
const ops = require('../src/services/ops');
const jobs = require('../src/jobs');
const db = require('../src/db');

test('which groups run: nothing changes until JOB_GROUPS is set', () => {
  assert.deepEqual(plan({ RUN_JOBS: '0' }), { groups: [], unknown: [] });
  assert.deepEqual(plan({ RUN_JOBS: '0', IMPORT_JOBS: '1' }).groups, ['imports']);
  assert.deepEqual(plan({ RUN_JOBS: '1', JOB_GROUPS: 'backups' }).groups, ['all']);
  assert.deepEqual(plan({ RENDER_SERVICE_NAME: 'other', JOB_GROUPS: 'payments' }).groups, [], 'a second service never runs them');
});

test('groups are added to the catalogue jobs, each once; unknown names are reported', () => {
  assert.deepEqual(plan({ RUN_JOBS: '0', IMPORT_JOBS: '1', JOB_GROUPS: ' Payments, backups,imports,payouts,payouts' }), { groups: ['imports', 'payments', 'backups'], unknown: ['payouts'] });
  assert.equal(mode({ RUN_JOBS: '0', JOB_GROUPS: 'cleanup' }), 'cleanup');
  assert.equal(mode({ RUN_JOBS: '0', JOB_GROUPS: 'nonsense' }), 'off');
});

/** Start jobs with a fake clock and return the timers they created. */
function timersOf(t, start) {
  const made = [];
  t.mock.method(globalThis, 'setInterval', (fn, ms) => { made.push({ fn, ms }); return { unref() {} }; });
  t.mock.method(globalThis, 'setTimeout', () => { throw new Error('these groups start nothing by a delayed run'); });
  try { start(); } finally { t.mock.restoreAll(); }
  return made;
}

test('payments: Stripe events every 30 seconds and unpaid cards every hour, never Taobao messages', async (t) => {
  const made = timersOf(t, () => jobs.startGroups(['payments']));
  assert.deepEqual(made.map((x) => x.ms), [30e3, 3600e3]);
  db.inbox.insert({ id: 'msg_tb_1', source: 'taobao', msg: { message_type: 99 }, processed: false });
  db.inbox.insert({ id: 'msg_st_1', source: 'stripe', msg: { type: 'charge.refunded', object: { id: 'ch_1', payment_intent: 'pi_none' } }, processed: false });
  made[0].fn();
  for (let i = 0; i < 50 && !db.inbox.get('msg_st_1').processed; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(db.inbox.get('msg_st_1').processed, true);
  assert.equal(db.inbox.get('msg_tb_1').processed, false);
  await webhooks.processInbox(); // the full job owner still handles both
  assert.equal(db.inbox.get('msg_tb_1').processed, true);
});

test('backups and cleanup start only their own work', (t) => {
  assert.deepEqual(timersOf(t, () => jobs.startGroups(['backups'])).map((x) => x.ms), [3600e3, 3600e3]);
  assert.deepEqual(timersOf(t, () => jobs.startGroups(['cleanup'])).map((x) => x.ms), [3600e3]);
  assert.equal(typeof ops.dailyBackup, 'function');
});

test('the full job owner still runs every group, once', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/jobs.js'), 'utf8');
  const all = src.slice(src.indexOf('function startJobs()'), src.indexOf('function startPaymentJobs('));
  for (const call of ['startCatalogueJobs();', 'startPaymentJobs({ taobao: true });', 'startBackupJobs();', 'startCleanupJobs();']) assert.equal(all.split(call).length - 1, 1, call);
  for (const job of ['webhooks.checkUnpaidCards()', 'webhooks.processInbox(', 'ops.dailyBackup()', "require('./services/backup').tick()"]) assert.equal(src.split(job).length - 1, 1, job);
});
