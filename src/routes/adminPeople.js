// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Admin: customers, sellers, staff and their access, the team page, app control, and the activity and audit trails. */
const db = require('../db');
const auth = require('../auth');
const appControl = require('../services/appControl');
const admin = require('../services/admin');
const shopSvc = require('../services/shop');
const { httpError } = auth;
const adminMail = require('../services/adminMail');
const staffAccess = require('../services/staffAccess');
const { r, ADMIN, requireOwner, PEOPLE, STAFF } = require('../http/router');
const { readJson } = require('../http/respond');
const { resetUrl } = require('../http/request');

r('GET', '/api/admin/customer-warehouses', ADMIN, async () => require('../services/customerWarehouses').adminList());
r('POST', '/api/admin/customer-warehouses', ADMIN, async ({ req }) => require('../services/customerWarehouses').add(await readJson(req)));
r('PATCH', '/api/admin/customer-warehouses', ADMIN, async ({ req }) => { const b = await readJson(req); return require('../services/customerWarehouses').setEnabled(String(b.key || ''), b.enabled); });
r('POST', '/api/admin/customer-warehouses/import', ADMIN, async ({ req }) => require('../services/customerWarehouses').addMany((await readJson(req)).warehouses));
r('PUT', '/api/admin/customer-warehouses/:key', ADMIN, async ({ req, params }) => require('../services/customerWarehouses').edit(params.key, await readJson(req)));
r('DELETE', '/api/admin/customer-warehouses/:key', ADMIN, async ({ params }) => require('../services/customerWarehouses').remove(params.key));
r('GET', '/api/admin/sellers', ADMIN, async () => admin.sellers());
r('GET', '/api/admin/sellers/:id/verification', ADMIN, async ({ params }) => { const sl = db.sellers.get(params.id); if (!sl) throw httpError(404, 'Seller not found'); return require('../services/kyc').adminView(sl); });
r('GET', '/api/admin/sellers/:id/verification/:kind', ADMIN, async ({ params, res }) => {
  const sl = db.sellers.get(params.id); if (!sl || !['id_front', 'id_back', 'selfie'].includes(params.kind)) throw httpError(404, 'Not found');
  const img = require('../services/kyc').photo(sl, params.kind); if (!img) throw httpError(404, 'Photo not found');
  res.writeHead(200, { 'Content-Type': img.type, 'Content-Length': img.body.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(img.body);
});
r('POST', '/api/admin/sellers/:id/verification', ADMIN, async ({ req, params, user }) => require('../services/kyc').decide(params.id, await readJson(req), user.id));
r('PATCH', '/api/admin/sellers/:id', ADMIN, async ({ req, params }) => admin.updateSeller(params.id, await readJson(req)));
r('GET', '/api/admin/staff-roles', ADMIN, async () => auth.STAFF_ROLES);
r('GET', '/api/admin/staff-access', ADMIN, async ({ user }) => { requireOwner(user); return staffAccess.catalogue(); });
r('GET', '/api/admin/users', PEOPLE, async () => admin.users().map((u) => (u.role === 'buyer' ? { ...u, wallet: shopSvc.walletOf(u.id).balance } : u)));
/** Admin → Customer cards: search, sort and the card of one customer. Read only; the wallet is changed through /api/admin/wallet. */
r('GET', '/api/admin/customers', PEOPLE, async ({ url }) => require('../services/customers').list(Object.fromEntries(url.searchParams)));
r('GET', '/api/admin/customers/:id', PEOPLE, async ({ params }) => require('../services/customers').card(params.id));
r('POST', '/api/admin/users/:id/reset-link', ['admin', 'support'], async ({ params, user }) => {
  const u = db.users.get(params.id); if (!u) throw httpError(404, 'User not found');
  if (user.role !== 'admin' && !['buyer', 'seller'].includes(u.role)) throw httpError(403, 'Only an admin can reset a staff password');
  // Nobody but the owner may set a password on the owner's accounts (that would hand over the whole platform)
  if ((auth.isOwner(u) || auth.ownerEmail(u.email)) && !user.owner) throw httpError(403, 'The owner account can only be reset by the owner');
  return { url: resetUrl(auth.createResetToken(u), u.role), expires_in_minutes: 60 };
});
// Control centre (owner switches): maintenance for the shop / Seller Center, pause checkout or sign-ups
r('GET', '/api/admin/control', ADMIN, async () => appControl.get());
r('POST', '/api/admin/control', ADMIN, async ({ req, user }) => appControl.set(await readJson(req), user));
/** Admin → Activity log: customer and seller actions plus the staff audit trail, newest first, filtered. */
r('GET', '/api/admin/activity', ADMIN, async ({ url, user }) => {
  const g = (k) => url.searchParams.get(k) || '';
  // staff entries (the audit trail) stay owner-only, as in /api/admin/audit
  return require('../activity').list({ who: g('who'), category: g('category'), q: g('q'), days: g('days'), failed: g('failed') === '1', before: g('before'), limit: g('limit'), staff: auth.isOwner(user) });
});
r('GET', '/api/admin/audit', ADMIN, async ({ user, url }) => {
  requireOwner(user);
  return require('../audit').list({ limit: url.searchParams.get('limit'), actor: url.searchParams.get('actor') || '', path: url.searchParams.get('path') || '' });
});
function teamMailboxes(mailboxes = []) {
  if (!Array.isArray(mailboxes) || !mailboxes.every((address) => adminMail.addresses.includes(address))) {
    throw httpError(400, 'Choose KINAN business addresses');
  }
  return [...new Set(mailboxes)];
}
r('POST', '/api/admin/staff', ADMIN, async ({ user, req }) => {
  requireOwner(user);
  const body = await readJson(req);
  const mailboxes = teamMailboxes(body?.mailboxes);
  if (['operator', 'ly_staff', 'kinan_store'].includes(body?.role) && (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100 || auth.ownerEmail(body.email))) {
    throw httpError(400, 'Enter an employee name and a separate login email');
  }
  return auth.createStaff({ ...body, mailboxes });
});

const teamPresence = new Map();
const onlineFor = 90_000;
r('POST', '/api/admin/team/presence', [...STAFF, 'operator'], async ({ user }) => {
  if (!user.owner) teamPresence.set(user.id, Date.now());
  return { ok: true };
});
r('GET', '/api/admin/team', ADMIN, async ({ user }) => {
  requireOwner(user);
  const now = Date.now();
  return db.users.all((record) => STAFF.concat('operator').includes(record.role) && !auth.isOwner(record)).map((record) => {
    const lastSeen = teamPresence.get(record.id);
    return {
      ...auth.publicUser(record), mailboxes: record.mailboxes || [],
      online: record.status === 'active' && lastSeen != null && now - lastSeen <= onlineFor,
      last_seen: lastSeen ?? null
    };
  });
});
function requireOperator(id) {
  const record = db.users.get(id);
  if (!record || record.role !== 'operator' || auth.isOwner(record)) throw httpError(404, 'Employee not found');
  return record;
}
r('PATCH', '/api/admin/team/:id', ADMIN, async ({ user, params, req }) => {
  requireOwner(user);
  const record = requireOperator(params.id);
  const body = await readJson(req);
  if (!['active', 'suspended'].includes(body.status)) throw httpError(400, 'Choose a valid employee status');
  const mailboxes = teamMailboxes(body.mailboxes ?? record.mailboxes);
  const access = body.access === undefined ? staffAccess.sanitize(record.access) : staffAccess.sanitize(body.access);
  const updated = db.users.update(record.id, { status: body.status, mailboxes, access });
  if (body.status === 'suspended') {
    for (const session of db.sessions.all((item) => item.user_id === record.id)) db.sessions.remove(session.id);
    teamPresence.delete(record.id);
  }
  return auth.publicUser(updated);
});
// Delete an employee account: sessions, sign-in and pending send keys go with it. The audit trail is kept
// (each entry carries the employee's email), so past activity stays visible in the owner's audit log.
r('DELETE', '/api/admin/team/:id', ADMIN, async ({ user, params }) => {
  requireOwner(user);
  const record = requireOperator(params.id);
  for (const session of db.sessions.all((item) => item.user_id === record.id)) db.sessions.remove(session.id);
  for (const token of db.tokens.all((item) => item.user_id === record.id)) db.tokens.remove(token.id);
  teamPresence.delete(record.id);
  db.users.remove(record.id);
  if (db.user_photos.get(record.id)) db.user_photos.remove(record.id);
  return { deleted: true, id: record.id, email: record.email };
});
r('GET', '/api/admin/team/:id/activity', ADMIN, async ({ user, params }) => {
  requireOwner(user);
  const record = db.users.get(params.id);
  if (!record || !STAFF.concat('operator').includes(record.role) || auth.isOwner(record)) throw httpError(404, 'Employee not found');
  return require('../audit').list({ actor: params.id, limit: 100 });
});
