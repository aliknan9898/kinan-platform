// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: overview, health, backups, notifications, tasks, Telegram, mail and mailboxes. */
const jobMemory = require('../jobMemory');
const { config } = require('../config');
const db = require('../db');
const mobileHome = require('../services/mobileHome');
const appControl = require('../services/appControl');
const admin = require('../services/admin');
const mailer = require('../mailer');
const ops = require('../services/ops');
const { httpError } = require('../auth');
const adminMail = require('../services/adminMail');
const { r, STAFF, OPERATOR, ADMIN, requireOwner, STREAMING } = require('../http/router');
const { readJson } = require('../http/respond');
const { throttleLight } = require('../http/request');

r('GET', '/api/admin/overview', STAFF, async () => admin.overview());
r('GET', '/api/admin/live', STAFF, async () => require('../services/presence').counts());
const assignedMailboxes = (user) => {
  if (user.owner) return adminMail.addresses;
  if (user.role !== 'operator') throw httpError(403, 'Business email access has not been granted');
  return db.users.get(user.id)?.mailboxes || [];
};
async function checkMailbox({ user, req }, address) {
  if (!assignedMailboxes(user).includes(address)) throw httpError(403, 'This mailbox is not assigned to your account');
  if (!user.owner && !await adminMail.staffEnabled()) throw httpError(503, 'Connect the dedicated KINAN business mailbox');
  req.auditMailbox = address;
}
r('GET', '/api/admin/mailbox/status', OPERATOR, async ({ user }) => {
  const addresses = assignedMailboxes(user);
  return { addresses, configured: user.owner ? adminMail.enabled() : addresses.length > 0 && await adminMail.staffEnabled() };
});
r('GET', '/api/admin/mailbox/inbox', OPERATOR, async (ctx) => {
  const address = ctx.url.searchParams.get('address');
  await checkMailbox(ctx, address);
  return adminMail.inbox(address, ctx.url.searchParams.get('page'));
});
r('GET', '/api/admin/mailbox/messages/:id', OPERATOR, async (ctx) => {
  const address = ctx.url.searchParams.get('address');
  await checkMailbox(ctx, address);
  return adminMail.read(address, ctx.params.id);
});
// A send carries client_send_id (one per message written in Admin): a retry or a double click with the same id returns
// the first result instead of sending the email twice. Kept 24 hours.
const mailSendsInFlight = new Map();
r('POST', '/api/admin/mailbox/send', OPERATOR, async (ctx) => {
  throttleLight(ctx.req);
  const body = await readJson(ctx.req);
  await checkMailbox(ctx, body?.from);
  const sendId = String(body?.client_send_id || '');
  if (sendId && !/^[A-Za-z0-9_-]{8,80}$/.test(sendId)) throw httpError(400, 'Invalid send id');
  const keyHash = sendId ? require('crypto').createHash('sha256').update(`${ctx.user.id}|${sendId}`).digest('hex') : null;
  const earlier = () => keyHash && db.tokens.find((t) => t.kind === 'mail-send' && t.token_hash === keyHash && t.expires_at > Date.now());
  if (keyHash && mailSendsInFlight.has(keyHash)) await mailSendsInFlight.get(keyHash).catch(() => null);
  const done = earlier();
  if (done) { ctx.req.auditMailId = done.message_id; return { id: done.message_id, thread_id: done.thread_id, duplicate: true }; }
  const run = adminMail.send(body);
  if (keyHash) mailSendsInFlight.set(keyHash, run);
  try {
    const sent = await run;
    ctx.req.auditMailId = sent.id;
    if (keyHash) db.tokens.insert({ kind: 'mail-send', token_hash: keyHash, user_id: ctx.user.id, message_id: sent.id, thread_id: sent.thread_id || null, expires_at: Date.now() + 86400e3 });
    return sent;
  } finally { if (keyHash) mailSendsInFlight.delete(keyHash); }
});

r('GET', '/api/admin/verify-files', ADMIN, async () => ({ files: Object.keys(db.settings.get('verify_files')?.files || {}) }));
r('POST', '/api/admin/verify-files', ADMIN, async ({ req }) => {
  const b = await readJson(req); const name = String(b.name || '').trim().replace(/^.*[\\/]/, '');
  if (!/^[\w.-]{3,100}\.(html|txt|xml)$/.test(name)) throw httpError(400, 'The file must be .html, .txt or .xml');
  if (['robots.txt', 'llms.txt', 'sitemap.xml'].includes(name)) throw httpError(400, 'This name is used by the site');
  const content = String(b.content ?? ''); if (content.length > 20000) throw httpError(400, 'File too large');
  const cur = db.settings.get('verify_files');
  const files = { ...(cur?.files || {}), [name]: content };
  cur ? db.settings.update('verify_files', { files }) : db.settings.insert({ id: 'verify_files', files });
  return { name, url: `${config.publicBaseUrl}/${name}` };
});
r('DELETE', '/api/admin/verify-files/:name', ADMIN, async ({ params }) => {
  const cur = db.settings.get('verify_files'); if (!cur) return { ok: true };
  const files = { ...cur.files }; delete files[params.name]; db.settings.update('verify_files', { files }); return { ok: true };
});
// Written piece by piece: a complete copy in memory could stop the server
r('GET', '/api/admin/backup', ADMIN, async ({ res }) => {
  res.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Disposition': `attachment; filename="kinan-backup-${new Date().toISOString().slice(0, 10)}.json.gz"`, 'Cache-Control': 'no-store' });
  try { await require('stream/promises').pipeline(require('../services/backup').downloadStream(), res); } catch (e) {
    console.warn('[backup] download stopped:', e.message);
    res.destroy();
    return STREAMING; // the answer has already started: nothing more can be sent
  }
});
r('GET', '/api/admin/backup/offsite', ADMIN, async () => ({ ...require('../services/backup').status(), check: await require('../services/backup').checkBucket() }));
r('POST', '/api/admin/backup/offsite', ADMIN, async () => require('../services/backup').run({ reason: 'manual' })); // e.g. right before a migration
r('POST', '/api/admin/backup/email', ADMIN, async () => { const k = `backup:${new Date().toISOString().slice(0, 10)}`; for (const m of db.mail.all((x) => x.key === k)) db.mail.remove(m.id); return { ...(await ops.dailyBackup()), to: ops.backupRecipient() }; });
r('GET', '/api/admin/telegram', ADMIN, async () => require('../services/telegram').status());
r('POST', '/api/admin/telegram/check', ADMIN, async () => { await require('../services/telegram').poll(); return require('../services/telegram').status(); });
r('POST', '/api/admin/telegram/test', ADMIN, async () => require('../services/telegram').test());
r('POST', '/api/admin/telegram/report', ADMIN, async () => require('../services/telegram').sendReport());
// Admin operations centre: notification feed (bell + Notifications view) and the task queue
r('GET', '/api/admin/notifications', ADMIN, async ({ url }) => require('../services/adminNotifications').list({ tab: url.searchParams.get('tab') || 'all', limit: url.searchParams.get('limit'), before: url.searchParams.get('before') }));
r('GET', '/api/admin/notifications/summary', ADMIN, async () => require('../services/adminNotifications').summary());
r('POST', '/api/admin/notifications/read-all', ADMIN, async ({ req }) => require('../services/adminNotifications').markAllRead(await readJson(req)));
r('POST', '/api/admin/notifications/:id/read', ADMIN, async ({ params }) => require('../services/adminNotifications').markRead(params.id));
r('GET', '/api/admin/tasks', ADMIN, async ({ url }) => require('../services/adminTasks').list({ status: url.searchParams.get('status') || '', priority: url.searchParams.get('priority') || '', source: url.searchParams.get('source') || '' }));
r('POST', '/api/admin/tasks', ADMIN, async ({ req, user }) => require('../services/adminTasks').create(await readJson(req), user));
r('PATCH', '/api/admin/tasks/:id', ADMIN, async ({ req, user, params }) => require('../services/adminTasks').update(params.id, await readJson(req), user));
r('DELETE', '/api/admin/tasks/:id', ADMIN, async ({ params }) => require('../services/adminTasks').remove(params.id));
r('POST', '/api/admin/telegram/unlink', ADMIN, async () => require('../services/telegram').unlink());
r('GET', '/api/admin/system/health', ADMIN, async ({ user }) => {
  requireOwner(user);
  const control = appControl.status();
  return {
    checked_at: Date.now(),
    uptime_seconds: Math.floor(process.uptime()),
    memory: { ...jobMemory.snapshot(), heap_limit_mib: jobMemory.heapLimitMib() },
    database: { mode: db.mode, pending_writes: db.pendingWrites() },
    active_jobs: jobMemory.activeJobs(),
    controls: { shop: control.shop, seller: control.seller, checkout_paused: control.checkout === false || control.payments_paused, signups: control.signups }
  };
});
r('GET', '/api/admin/mail', ADMIN, async () => ({ enabled: mailer.enabled(), sender: mailer.sender().email, reply_to: config.mail.replyTo || null, domain: mailer.domainStatus(), recent: db.mail.all().slice(-50).reverse() }));
// The confirmation code, welcome code, purchase and sale emails with example data, to the admin's own address: as customers receive them
r('POST', '/api/admin/mail/samples', ADMIN, async ({ req, user }) => { throttleLight(req); const b = await readJson(req); return require('../notify').samples(user, b.lang === 'ar' ? 'ar' : 'en'); });
// Send a test email (to the admin, or to one of the site's own addresses) to check sending and forwarding
r('POST', '/api/admin/mail/test', ADMIN, async ({ req, user }) => {
  const { to } = await readJson(req);
  const target = String(to || user.email).trim().toLowerCase();
  const own = target === user.email || (mailer.domainStatus()?.domain && target.endsWith(`@${mailer.domainStatus().domain}`));
  if (!own) throw httpError(400, 'Test emails go to your own address or one of the site addresses');
  const rec = await mailer.send({ to: target, subject: 'Kinan test email', title: 'Email is working', lines: [`This test was sent from ${mailer.sender().email} to ${target}.`, 'If you can read this, sending works.'], kind: 'test' });
  return { status: rec.status, error: rec.error || null, from: mailer.sender().email };
});
r('GET', '/api/admin/mobile-home', ADMIN, async () => mobileHome.get());
r('PUT', '/api/admin/mobile-home', ADMIN, async ({ req }) => mobileHome.save(await readJson(req)));
